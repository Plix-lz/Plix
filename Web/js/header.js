window.AppHeader = {
  mount(root, { active = "home", base = "./" } = {}) {
    if (!root) return;
    root.innerHTML = `
      <header class="hder" id="site-header">
        <div class="bs-cont hder__inner">
          <div class="logo">
            <button class="icon-menu lg-only-hide" id="trigger-menu" aria-label="Abrir menú"><span></span></button>
            <a class="logo__link" href="${base}index.html" aria-label="lzplay">
              <img class="logo__img" src="${base}assets/logo-lzplay.png" alt="lzplay" width="140" height="49" />
            </a>
          </div>
          <div class="hder__right" id="hder-right">
            <nav class="menu" aria-label="Principal">
              <ul>
                <li><a href="${base}index.html" class="${active === "home" ? "is-active" : ""}">Inicio</a></li>
                <li><a href="${base}pages/peliculas.html" class="${active === "movie" ? "is-active" : ""}">Películas</a></li>
                <li><a href="${base}pages/series.html" class="${active === "serie" ? "is-active" : ""}">Series</a></li>
                <li><a href="${base}pages/anime.html" class="${active === "anime" ? "is-active" : ""}">Anime</a></li>
                <li class="has-sub">
                  <a href="#" id="platforms-toggle">Plataformas ▾</a>
                  <ul class="menu-child" id="platforms-menu">
                    ${(window.PLATFORMS || [])
                      .map(
                        (p) =>
                          `<li><a href="${base}pages/peliculas.html?platform=${encodeURIComponent(p.slug)}">${p.name}</a></li>`
                      )
                      .join("")}
                  </ul>
                </li>
              </ul>
            </nav>
            <div class="search">
              <button class="search-open" id="open-search" aria-label="Buscar">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
              </button>
              <div class="search__panel" id="search-panel">
                <div class="search__field">
                  <input type="search" id="site-search" placeholder="Buscar título o género..." autocomplete="off"/>
                  <button type="button" aria-label="Buscar">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
                  </button>
                </div>
                <div class="live-results" id="live-results"></div>
              </div>
            </div>
            <div class="hder__account" id="hder-account">
              <span class="hder__user" id="hder-username">Plix</span>
              <button type="button" class="hder__logout" id="hder-logout" aria-label="Cerrar sesión">Salir</button>
            </div>
          </div>
        </div>
      </header>
      <div class="overlay" id="nav-overlay"></div>
    `;

    this.bind(base);
  },

  bind(base) {
    const menuBtn = document.getElementById("trigger-menu");
    const panel = document.getElementById("hder-right");
    const overlay = document.getElementById("nav-overlay");
    const openSearch = document.getElementById("open-search");
    const searchPanel = document.getElementById("search-panel");
    const searchInput = document.getElementById("site-search");
    const results = document.getElementById("live-results");
    const header = document.getElementById("site-header");
    const platformsToggle = document.getElementById("platforms-toggle");
    const platformsMenu = document.getElementById("platforms-menu");

    const closeMenu = () => {
      panel?.classList.remove("is-visible");
      menuBtn?.classList.remove("is-toggle");
      overlay?.classList.remove("is-visible");
    };

    menuBtn?.addEventListener("click", () => {
      panel?.classList.toggle("is-visible");
      menuBtn.classList.toggle("is-toggle");
      overlay?.classList.toggle("is-visible");
    });

    overlay?.addEventListener("click", closeMenu);

    platformsToggle?.addEventListener("click", (e) => {
      e.preventDefault();
      platformsMenu?.classList.toggle("is-visible");
    });

    openSearch?.addEventListener("click", () => {
      searchPanel?.classList.toggle("is-visible");
      if (searchPanel?.classList.contains("is-visible")) searchInput?.focus();
    });

    let timer;
    searchInput?.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const q = searchInput.value.trim();
        if (!q) {
          results.classList.remove("is-show");
          results.innerHTML = "";
          return;
        }
        results.innerHTML = `<div style="padding:0.85rem 1rem;color:var(--muted)">Buscando en TMDB…</div>`;
        results.classList.add("is-show");
        const hits = await window.AppUtils.searchAsync(q, 6);
        results.innerHTML = hits.length
          ? hits
              .map(
                (item) =>
                  `<a href="${window.AppUtils.detailUrl(item, base)}">${item.title} <small style="opacity:.55">${window.AppUtils.typeLabel(item.type)}</small></a>`
              )
              .join("")
          : `<div style="padding:0.85rem 1rem;color:var(--muted)">Sin resultados</div>`;
        results.classList.add("is-show");
      }, 280);
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".search")) {
        searchPanel?.classList.remove("is-visible");
        results?.classList.remove("is-show");
      }
      if (!e.target.closest(".has-sub")) {
        platformsMenu?.classList.remove("is-visible");
      }
    });

    window.addEventListener("scroll", () => {
      if (!header) return;
      header.classList.toggle("is-solid", window.scrollY > 40);
    });

    const userLabel = document.getElementById("hder-username");
    const logoutBtn = document.getElementById("hder-logout");

    const syncAccountUi = () => {
      const name =
        window.AppFirebase?.getRememberedUsername?.() ||
        window.AppFirebase?.user?.email?.split("@")[0] ||
        "Plix";
      if (userLabel) userLabel.textContent = name;
    };

    syncAccountUi();
    window.addEventListener("plix-auth-changed", syncAccountUi);

    logoutBtn?.addEventListener("click", async () => {
      try {
        await window.AppFirebase?.signOutPlix?.();
      } catch (_) {
        /* ignore */
      }
      const inPages = window.location.pathname.replace(/\\/g, "/").includes("/pages/");
      window.location.href = inPages ? "../login.html" : "./login.html";
    });
  },
};
