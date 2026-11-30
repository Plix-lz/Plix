import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAnalytics, isSupported as analyticsSupported } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  setPersistence,
  browserLocalPersistence,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  query,
  limit,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

/** Misma convención que PLIX2 Android (FirestoreSyncConfig). */
const PLIX_AUTH = {
  EMAIL_DOMAIN: "@plix2.app",
  PASSWORD_PREFIX: "plix:",
  ACCOUNTS_COLLECTION: "accounts",
  USERS_COLLECTION: "users",
  PIN_MIN: 4,
  PIN_MAX: 8,
  USERNAME_KEY: "plix_username",
};

const firebaseConfig = {
  apiKey: "AIzaSyA1ehyA6C2YNR0Vk4qlyczQkBWOrgSE1Dc",
  authDomain: "plix2-68d77.firebaseapp.com",
  projectId: "plix2-68d77",
  storageBucket: "plix2-68d77.firebasestorage.app",
  messagingSenderId: "524923743416",
  appId: "1:524923743416:web:c5add839c1b3cf500d984d",
  measurementId: "G-6PFC1GCNE5",
};

/**
 * Ajusta estos nombres a los de tu app Android si son distintos.
 * Se prueban en orden hasta encontrar documentos legibles.
 */
const CATALOG_COLLECTIONS = [
  "movies",
  "Movies",
  "peliculas",
  "Peliculas",
  "series",
  "Series",
  "animes",
  "Animes",
  "anime",
  "contents",
  "content",
  "posts",
  "videos",
  "catalogo",
  "catalog",
  "media",
  "items",
];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const persistenceReady = setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn("[Firebase] Persistencia local:", err?.code || err);
});

let analytics = null;
analyticsSupported()
  .then((ok) => {
    if (ok) analytics = getAnalytics(app);
  })
  .catch(() => {});

function pick(obj, keys, fallback = "") {
  for (const key of keys) {
    if (obj?.[key] !== undefined && obj?.[key] !== null && obj?.[key] !== "") {
      return obj[key];
    }
  }
  return fallback;
}

function asArray(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === "string" && value.trim()) {
    return value.split(/[,|/]/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

function asNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function detectType(raw) {
  const explicit = String(
    pick(raw, ["type", "tipo", "category", "categoria", "mediaType", "media_type"], "")
  ).toLowerCase();
  if (/anime/.test(explicit)) return "anime";
  if (/serie|tv|show/.test(explicit)) return "serie";
  if (/movie|pel[ií]cula|film/.test(explicit)) return "movie";

  const genres = asArray(pick(raw, ["genres", "genero", "generos", "genre"], [])).join(" ");
  if (/anime/i.test(genres) || raw.isAnime === true) return "anime";
  return "movie";
}

function normalizeFirebaseItem(id, raw = {}) {
  const type = detectType(raw);
  const title = String(
    pick(raw, ["title", "titulo", "name", "nombre", "original_title"], "Sin título")
  );
  const poster = String(
    pick(raw, ["poster", "posterUrl", "posterURL", "image", "imagen", "thumbnail", "cover"], "")
  );
  const backdrop = String(
    pick(
      raw,
      ["backdrop", "backdropUrl", "backdropURL", "banner", "bannerUrl", "background", "fondo"],
      poster
    )
  );
  const genres = asArray(
    pick(raw, ["genres", "genero", "generos", "genre", "categories", "categorias"], [])
  );
  const rating = asNumber(
    pick(raw, ["rating", "vote_average", "score", "puntuacion", "calificacion", "imdb"], 0),
    0
  );
  const year = asNumber(
    pick(raw, ["year", "anio", "año", "releaseYear", "fecha"], ""),
    ""
  );

  return {
    id: String(pick(raw, ["id", "tmdbId", "tmdb_id"], id)),
    firebaseId: String(id),
    tmdbId: asNumber(pick(raw, ["tmdbId", "tmdb_id", "movieId"], 0), 0) || undefined,
    media: type === "movie" ? "movie" : "tv",
    title,
    type,
    year: year || "—",
    rating: Number(rating.toFixed ? rating.toFixed(1) : rating) || 0,
    genres,
    platform: String(
      pick(raw, ["platform", "plataforma", "provider", "network", "servicio"], "Firebase")
    ),
    poster,
    backdrop,
    synopsis: String(
      pick(
        raw,
        ["synopsis", "sinopsis", "overview", "description", "descripcion", "plot"],
        "Sin descripción."
      )
    ),
    duration: String(pick(raw, ["duration", "duracion", "runtime"], "")),
    seasons: asNumber(pick(raw, ["seasons", "temporadas", "number_of_seasons"], 0), 0) || undefined,
    trailerKey: String(pick(raw, ["trailerKey", "trailer", "youtube", "videoId"], "")),
    source: "firebase",
  };
}

function withTimeout(promise, ms, label = "timeout") {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error(label);
        err.code = "firebase/timeout";
        reject(err);
      }, ms);
    }),
  ]);
}

function sanitizeUsername(username) {
  let cleaned = String(username || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-{2,}/g, "-");
  while (cleaned.startsWith("-") || cleaned.startsWith("_")) cleaned = cleaned.slice(1);
  while (cleaned.endsWith("-") || cleaned.endsWith("_")) cleaned = cleaned.slice(0, -1);
  if (cleaned.length > 60) cleaned = cleaned.slice(0, 60);
  return cleaned;
}

function emailForUsername(username) {
  return `${sanitizeUsername(username)}${PLIX_AUTH.EMAIL_DOMAIN}`;
}

function passwordForPin(pin) {
  return `${PLIX_AUTH.PASSWORD_PREFIX}${pin}`;
}

function validateCredentials(username, pin) {
  if (!String(username || "").trim()) {
    throw Object.assign(new Error("Escribe tu usuario de Plix."), { code: "plix/validation" });
  }
  if (!sanitizeUsername(username)) {
    throw Object.assign(new Error("Usuario no válido."), { code: "plix/validation" });
  }
  const pinValue = String(pin || "");
  if (!/^\d+$/.test(pinValue)) {
    throw Object.assign(new Error("El PIN solo puede tener números."), {
      code: "plix/validation",
    });
  }
  if (pinValue.length < PLIX_AUTH.PIN_MIN || pinValue.length > PLIX_AUTH.PIN_MAX) {
    throw Object.assign(
      new Error(`El PIN debe tener entre ${PLIX_AUTH.PIN_MIN} y ${PLIX_AUTH.PIN_MAX} dígitos.`),
      { code: "plix/validation" }
    );
  }
}

function rememberUsername(username) {
  try {
    localStorage.setItem(PLIX_AUTH.USERNAME_KEY, String(username || "").trim());
  } catch (_) {
    /* ignore */
  }
}

function getRememberedUsername() {
  try {
    return localStorage.getItem(PLIX_AUTH.USERNAME_KEY) || "";
  } catch (_) {
    return "";
  }
}

function clearRememberedUsername() {
  try {
    localStorage.removeItem(PLIX_AUTH.USERNAME_KEY);
  } catch (_) {
    /* ignore */
  }
}

async function registerAccountIndex(username, uid) {
  const sanitized = sanitizeUsername(username);
  await setDoc(
    doc(db, PLIX_AUTH.ACCOUNTS_COLLECTION, sanitized),
    {
      username: String(username || "").trim(),
      sanitizedUsername: sanitized,
      uid,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      webLoginAt: Date.now(),
    },
    { merge: true }
  );
}

async function ensureUserProfile(uid, username) {
  await setDoc(
    doc(db, PLIX_AUTH.USERS_COLLECTION, uid),
    {
      username: String(username || "").trim(),
      sanitizedUsername: sanitizeUsername(username),
      updatedAt: Date.now(),
      lastWebLoginAt: Date.now(),
    },
    { merge: true }
  );
}

function mapAuthError(err) {
  const code = err?.code || "";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found" ||
    code === "auth/invalid-email"
  ) {
    return Object.assign(new Error("Usuario o PIN incorrectos."), {
      code: "plix/bad-pin",
      cause: err,
    });
  }
  if (code === "auth/too-many-requests") {
    return Object.assign(new Error("Demasiados intentos. Espera un momento."), {
      code: "plix/rate-limit",
      cause: err,
    });
  }
  if (code === "auth/unauthorized-domain") {
    return Object.assign(
      new Error(
        "Este dominio no está autorizado en Firebase. Usa localhost o agrégalo en Authentication → Settings → Authorized domains."
      ),
      { code, cause: err }
    );
  }
  if (code === "auth/network-request-failed") {
    return Object.assign(
      new Error(
        "No hay conexión con Firebase. Abre la web con un servidor local (no como archivo file://)."
      ),
      { code, cause: err }
    );
  }
  if (code === "auth/email-already-in-use") {
    return Object.assign(
      new Error("Este usuario ya está registrado. Inicia sesión con tu PIN."),
      { code: "plix/user-exists", cause: err }
    );
  }
  return Object.assign(
    new Error(err?.message || "No se pudo iniciar sesión."),
    { code: code || "plix/unknown", cause: err }
  );
}

async function signInPlix(username, pin) {
  await persistenceReady;
  validateCredentials(username, pin);
  const trimmed = String(username).trim();
  const email = emailForUsername(trimmed);
  const password = passwordForPin(String(pin).trim());
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    rememberUsername(trimmed);
    // No bloquear el login si Firestore niega escritura del índice
    Promise.allSettled([
      registerAccountIndex(trimmed, cred.user.uid),
      ensureUserProfile(cred.user.uid, trimmed),
    ]);
    return { user: cred.user, username: trimmed, email, created: false };
  } catch (err) {
    console.error("[Firebase] signInPlix", email, err?.code, err);
    throw mapAuthError(err);
  }
}

async function createPlixAccount(username, pin) {
  await persistenceReady;
  validateCredentials(username, pin);
  const trimmed = String(username).trim();
  const email = emailForUsername(trimmed);
  const password = passwordForPin(String(pin).trim());
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    rememberUsername(trimmed);
    Promise.allSettled([
      registerAccountIndex(trimmed, cred.user.uid),
      ensureUserProfile(cred.user.uid, trimmed),
    ]);
    return { user: cred.user, username: trimmed, email, created: true };
  } catch (err) {
    console.error("[Firebase] createPlixAccount", email, err?.code, err);
    throw mapAuthError(err);
  }
}

async function signOutPlix() {
  clearRememberedUsername();
  await signOut(auth);
}

function getCurrentUser() {
  return auth.currentUser;
}

async function waitForAuth(timeoutMs = 4000) {
  if (auth.currentUser) return auth.currentUser;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      unsub();
      resolve(auth.currentUser);
    }, timeoutMs);
    const unsub = onAuthStateChanged(auth, (user) => {
      clearTimeout(timer);
      unsub();
      resolve(user);
    });
  });
}

async function requirePlixSession() {
  const user = await waitForAuth();
  if (!user) {
    const err = new Error("Se requiere iniciar sesión con tu cuenta Plix.");
    err.code = "plix/unauthenticated";
    throw err;
  }
  return user;
}

async function ensureAuth() {
  return auth.currentUser || (await waitForAuth(1500));
}

async function readCollection(name, max = 80) {
  const ref = collection(db, name);
  // Una sola lectura con timeout: evita colgarse en colecciones 403
  const snap = await withTimeout(
    getDocs(query(ref, limit(max))),
    2000,
    `read-timeout:${name}`
  );
  return snap.docs.map((d) => normalizeFirebaseItem(d.id, d.data()));
}

async function discoverCatalog() {
  await ensureAuth();

  const results = await Promise.allSettled(
    CATALOG_COLLECTIONS.map(async (name) => {
      const items = await readCollection(name, 100);
      return { name, items };
    })
  );

  const found = [];
  const used = [];
  results.forEach((result) => {
    if (result.status !== "fulfilled") return;
    const { name, items } = result.value;
    if (items?.length) {
      used.push({ name, count: items.length });
      found.push(...items);
    }
  });

  const byId = new Map();
  found.forEach((item) => {
    if (!byId.has(item.id)) byId.set(item.id, item);
  });

  return {
    items: [...byId.values()],
    collections: used,
  };
}

async function getCatalog() {
  const { items, collections } = await withTimeout(
    discoverCatalog(),
    4500,
    "catalog-timeout"
  );
  if (!items.length) {
    const err = new Error(
      "Firebase sin documentos legibles. Revisa reglas de Firestore o nombres de colecciones."
    );
    err.code = "firebase/empty";
    err.collections = collections;
    throw err;
  }

  const movies = items.filter((i) => i.type === "movie");
  const series = items.filter((i) => i.type === "serie");
  const anime = items.filter((i) => i.type === "anime");
  const topMovies = [...movies].sort((a, b) => b.rating - a.rating);

  window.CONTENT = items;
  window.FIREBASE_CACHE = {
    trending: items.slice(0, 20),
    movies,
    series,
    anime,
    topMovies,
    catalog: items,
    collections,
    source: "firebase",
  };
  return window.FIREBASE_CACHE;
}

async function getById(id) {
  await ensureAuth();
  for (const name of CATALOG_COLLECTIONS) {
    try {
      const snap = await getDoc(doc(db, name, String(id)));
      if (snap.exists()) return normalizeFirebaseItem(snap.id, snap.data());
    } catch (_) {
      /* continue */
    }
  }
  return (window.CONTENT || []).find((i) => i.id === id || i.firebaseId === id) || null;
}

window.AppFirebase = {
  app,
  auth,
  db,
  get analytics() {
    return analytics;
  },
  config: firebaseConfig,
  plix: PLIX_AUTH,
  collections: CATALOG_COLLECTIONS,
  sanitizeUsername,
  emailForUsername,
  passwordForPin,
  validateCredentials,
  signInPlix,
  createPlixAccount,
  signOutPlix,
  getCurrentUser,
  waitForAuth,
  requirePlixSession,
  getRememberedUsername,
  ensureAuth,
  getCatalog,
  getById,
  normalizeFirebaseItem,
  ready: Promise.resolve(),
};

onAuthStateChanged(auth, (user) => {
  window.AppFirebase.user = user;
  window.dispatchEvent(
    new CustomEvent("plix-auth-changed", {
      detail: {
        user,
        username: getRememberedUsername(),
      },
    })
  );
});

window.AppFirebase.ready = (async () => {
  await persistenceReady;
  await waitForAuth(2500);
  return window.AppFirebase;
})();

console.info("[Firebase] listo · proyecto", firebaseConfig.projectId);
