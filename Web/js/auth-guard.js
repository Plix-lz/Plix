import "./firebase.js";

function isLoginPage() {
  return /login\.html$/i.test(window.location.pathname);
}

function relativeNextFromHere() {
  const path = window.location.pathname.replace(/\\/g, "/");
  const search = window.location.search || "";
  if (path.includes("/pages/")) {
    const file = path.split("/pages/").pop() || "peliculas.html";
    return `./pages/${file}${search}`;
  }
  return `./index.html${search}`;
}

function loginUrl() {
  const inPages = window.location.pathname.replace(/\\/g, "/").includes("/pages/");
  const base = inPages ? "../" : "./";
  const next = encodeURIComponent(relativeNextFromHere());
  return `${base}login.html?next=${next}`;
}

async function guard() {
  if (isLoginPage()) return;

  if (window.location.protocol === "file:") {
    window.location.replace(loginUrl());
    return;
  }

  const fb = window.AppFirebase;
  if (!fb) {
    window.location.replace(loginUrl());
    return;
  }
  try {
    await fb.ready;
    const user = await fb.waitForAuth(5000);
    if (!user) {
      window.location.replace(loginUrl());
    }
  } catch (_) {
    window.location.replace(loginUrl());
  }
}

guard();
