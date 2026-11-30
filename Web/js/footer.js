window.AppFooter = {
  mount(root, { base = "./", active = "home" } = {}) {
    if (!root) return;
    root.innerHTML = `
      <footer class="footer">
        <div class="bs-cont footer__grid">
          <div>
            <a class="footer-logo" href="${base}index.html" aria-label="lzplay">
              <img class="logo__img logo__img--footer" src="${base}assets/logo-lzplay.png" alt="lzplay" width="150" height="52" />
            </a>
            <p class="footer-desc">Catálogo visual de películas, series y anime. Un sitio de demostración inspirado en Blog de Pelis HD.</p>
            <div class="footer__social">
              <a href="#" aria-label="Facebook">f</a>
              <a href="#" aria-label="Telegram">✈</a>
              <a href="#" aria-label="WhatsApp">W</a>
            </div>
          </div>
          <div>
            <h3 class="widget-title">Géneros</h3>
            <div class="wgts-genres list" id="footer-genres"></div>
          </div>
        </div>
        <div class="footer__copy bs-cont">
          Demo local · Diseño inspirado en Blog de Pelis HD · <a href="${base}index.html">LzPlay!</a>
        </div>
      </footer>

      <nav class="bottom-bar" id="bottom-bar" aria-label="Navegación móvil">
        <a href="${base}pages/peliculas.html" class="${active === "movie" ? "is-active" : ""}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M7 21h10"/></svg>
          Movies
        </a>
        <a href="${base}pages/series.html" class="${active === "serie" ? "is-active" : ""}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8"/></svg>
          TV
        </a>
        <button type="button" id="mobile-search-open">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          Buscar
        </button>
        <a href="${base}pages/anime.html" class="${active === "anime" ? "is-active" : ""}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2c4 4 6 8 6 12a6 6 0 1 1-12 0c0-4 2-8 6-12Z"/></svg>
          Anime
        </a>
        <a href="${base}index.html" class="${active === "home" ? "is-active" : ""}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/></svg>
          Inicio
        </a>
      </nav>

      <div class="search-modal" id="mobile-search-modal">
        <div class="search-modal__panel">
          <div class="search-modal__head">
            <h3>Buscar</h3>
            <button type="button" id="mobile-search-close" aria-label="Cerrar">✕</button>
          </div>
          <div class="search-modal__body">
            <div class="search__field">
              <input type="search" id="mobile-search-input" placeholder="Buscar..." />
            </div>
            <div class="live-results" id="mobile-live-results" style="display:block;margin-top:0.75rem"></div>
          </div>
        </div>
      </div>
    `;

    const genres = document.getElementById("footer-genres");
    if (genres) {
      genres.innerHTML = (window.GENRES || [])
        .slice(0, 12)
        .map(
          (g) =>
            `<a class="genre-chip" href="${base}pages/peliculas.html?genre=${encodeURIComponent(g)}" title="${g}"><span class="genre-chip__dot" aria-hidden="true"></span><span class="genre-chip__label">${g}</span></a>`
        )
        .join("");
    }

    this.bind(base);
  },

  bind(base) {
    const bar = document.getElementById("bottom-bar");
    const modal = document.getElementById("mobile-search-modal");
    const openBtn = document.getElementById("mobile-search-open");
    const closeBtn = document.getElementById("mobile-search-close");
    const input = document.getElementById("mobile-search-input");
    const results = document.getElementById("mobile-live-results");

    let last = 0;
    window.addEventListener("scroll", () => {
      const y = window.pageYOffset;
      if (!bar) return;
      if (y > last && y > 60) bar.classList.add("is-hidden");
      else bar.classList.remove("is-hidden");
      last = y;
    });

    openBtn?.addEventListener("click", () => {
      modal?.classList.add("is-open");
      setTimeout(() => input?.focus(), 120);
    });

    const close = () => modal?.classList.remove("is-open");
    closeBtn?.addEventListener("click", close);
    modal?.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });

    let timer;
    input?.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const hits = window.AppUtils.search(input.value).slice(0, 8);
        results.innerHTML = hits.length
          ? hits
              .map(
                (item) =>
                  `<a href="${window.AppUtils.detailUrl(item, base)}">${item.title}</a>`
              )
              .join("")
          : `<div style="padding:0.85rem 1rem;color:var(--muted)">Sin resultados</div>`;
        results.classList.add("is-show");
      }, 220);
    });
  },
};
