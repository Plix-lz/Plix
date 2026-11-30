import "./firebase.js";

const params = new URLSearchParams(window.location.search);
const nextRaw = params.get("next") || "./index.html";

function safeNext(url) {
  try {
    let decoded = decodeURIComponent(String(url || "").trim());
    if (
      !decoded ||
      decoded.startsWith("http://") ||
      decoded.startsWith("https://") ||
      decoded.startsWith("//") ||
      decoded.includes("://") ||
      /^[a-zA-Z]:[\\/]/.test(decoded) ||
      decoded.startsWith("/Users/") ||
      decoded.startsWith("/home/")
    ) {
      return "./index.html";
    }
    if (decoded.startsWith("/pages/")) return `.${decoded}`;
    if (decoded === "/index.html" || decoded.startsWith("/index.html?")) {
      return `.${decoded}`;
    }
    if (decoded.startsWith("/")) return "./index.html";
    if (!decoded.startsWith("./") && !decoded.startsWith("../")) {
      decoded = `./${decoded}`;
    }
    return decoded;
  } catch (_) {
    return "./index.html";
  }
}

const nextUrl = safeNext(nextRaw);

const form = document.getElementById("login-form");
const userInput = document.getElementById("login-username");
const pinInput = document.getElementById("login-pin");
const errorEl = document.getElementById("login-error");
const statusEl = document.getElementById("login-status");
const btnSignIn = document.getElementById("btn-sign-in");
const btnCreate = document.getElementById("btn-create");

function setBusy(busy, label = "Conectando con Firebase…") {
  btnSignIn.disabled = busy;
  btnCreate.disabled = busy;
  userInput.disabled = busy;
  pinInput.disabled = busy;
  if (statusEl) {
    statusEl.textContent = label;
    statusEl.hidden = !busy;
  }
}

function showError(message) {
  errorEl.textContent = message || "";
  errorEl.hidden = !message;
}

function warnFileProtocol() {
  if (window.location.protocol === "file:") {
    showError(
      "Estás abriendo la web como archivo. Usa un servidor local (Live Server / localhost) para que Firebase Auth funcione."
    );
  }
}

async function goHomeIfLoggedIn() {
  const fb = window.AppFirebase;
  await fb.ready;
  const user = await fb.waitForAuth(2500);
  if (user) {
    window.location.replace(nextUrl);
  }
}

async function handleAuth(mode) {
  showError("");
  warnFileProtocol();
  if (window.location.protocol === "file:") {
    return;
  }

  const username = userInput.value.trim();
  const pin = pinInput.value.trim();
  setBusy(true, mode === "create" ? "Creando cuenta…" : "Iniciando sesión…");
  try {
    const fb = window.AppFirebase;
    await fb.ready;
    if (mode === "create") {
      await fb.createPlixAccount(username, pin);
    } else {
      await fb.signInPlix(username, pin);
    }
    // Esperar a que Auth persista antes de redirigir
    const user = await fb.waitForAuth(4000);
    if (!user) {
      throw Object.assign(new Error("La sesión no quedó guardada. Reintenta."), {
        code: "plix/no-session",
      });
    }
    setBusy(true, "Entrando…");
    window.location.replace(nextUrl);
  } catch (err) {
    const detail = err?.code && err.code.startsWith("auth/")
      ? `${err.message} (${err.code})`
      : err?.message || "No se pudo iniciar sesión.";
    showError(detail);
    setBusy(false);
  }
}

form?.addEventListener("submit", (e) => {
  e.preventDefault();
  handleAuth("signin");
});

btnCreate?.addEventListener("click", () => handleAuth("create"));

const remembered = window.AppFirebase?.getRememberedUsername?.() || "";
if (remembered && userInput) userInput.value = remembered;

warnFileProtocol();
goHomeIfLoggedIn();
