document.addEventListener("DOMContentLoaded", async () => {
  const base = "../";
  const root = document.getElementById("list-root");
  const type = root?.dataset.type || "movie";
  const params = new URLSearchParams(window.location.search);
  const genre = params.get("genre");
  const platform = params.get("platform");
  const page = Math.max(1, Number(params.get("page")) || 1);

  window.AppHeader.mount(document.getElementById("header-root"), {
    active: type,
    base,
  });
  window.AppFooter.mount(document.getElementById("footer-root"), {
    active: type,
    base,
  });

  let title = {
    movie: "Últimas películas",
    serie: "Últimas series",
    anime: "Últimos animes",
  }[type];
  let blurb = {
    movie: "Catálogo cargado desde TMDB (películas populares / discover).",
    serie: "Series populares de TMDB, listas para explorar.",
    anime: "Anime japonés descubierto en TMDB (animación + idioma ja).",
  }[type];

  if (genre) {
    title = `Género: ${genre}`;
    blurb = `Resultados de TMDB filtrados por el género «${genre}».`;
  }
  if (platform) {
    title = `Plataforma: ${platform}`;
    blurb = `Contenido de TMDB con proveedor de streaming «${platform}» (región MX).`;
  }

  const heading = document.getElementById("list-heading");
  const summary = document.getElementById("list-summary");
  const grid = document.getElementById("list-grid");
  const empty = document.getElementById("list-empty");
  const pager = document.getElementById("list-pagination");
  const popular = document.getElementById("popular-list");
  const genres = document.getElementById("sidebar-genres");
  const platformsEl = document.getElementById("sidebar-platforms");

  const listPage =
    type === "serie"
      ? "series.html"
      : type === "anime"
        ? "anime.html"
        : "peliculas.html";

  const buildUrl = (nextPage, overrides = {}) => {
    const q = new URLSearchParams();
    const g = overrides.genre !== undefined ? overrides.genre : genre;
    const p =
      overrides.platform !== undefined ? overrides.platform : platform;
    if (g) q.set("genre", g);
    if (p) q.set("platform", p);
    if (nextPage > 1) q.set("page", String(nextPage));
    const qs = q.toString();
    return qs ? `${listPage}?${qs}` : listPage;
  };

  const pageWindow = (current, total, size = 2) => {
    const pages = [];
    const start = Math.max(1, current - size);
    const end = Math.min(total, current + size);
    if (start > 1) {
      pages.push(1);
      if (start > 2) pages.push("…");
    }
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (end < total) {
      if (end < total - 1) pages.push("…");
      pages.push(total);
    }
    return pages;
  };

  const renderPagination = ({ page: current, totalPages, totalResults }) => {
    if (!pager) return;
    if (totalPages <= 1) {
      pager.innerHTML = "";
      pager.hidden = true;
      return;
    }

    pager.hidden = false;
    const prevDisabled = current <= 1 ? "disabled" : "";
    const nextDisabled = current >= totalPages ? "disabled" : "";
    const numbers = pageWindow(current, totalPages)
      .map((entry) => {
        if (entry === "…") {
          return `<span class="pagination__ellipsis">…</span>`;
        }
        const active = entry === current ? "is-active" : "";
        return `<a class="pagination__page ${active}" href="${buildUrl(entry)}" aria-label="Página ${entry}">${entry}</a>`;
      })
      .join("");

    pager.innerHTML = `
      <div class="pagination__meta">Página ${current} de ${totalPages} · ${totalResults.toLocaleString("es-MX")} resultados</div>
      <nav class="pagination__nav" aria-label="Paginación">
        <a class="pagination__btn ${prevDisabled}" href="${buildUrl(current - 1)}" ${current <= 1 ? 'aria-disabled="true" tabindex="-1"' : ""}>Anterior</a>
        <div class="pagination__pages">${numbers}</div>
        <a class="pagination__btn ${nextDisabled}" href="${buildUrl(current + 1)}" ${current >= totalPages ? 'aria-disabled="true" tabindex="-1"' : ""}>Siguiente</a>
      </nav>
    `;
  };

  const renderItems = (items) => {
    if (!items.length) {
      if (empty) empty.hidden = false;
      if (grid) grid.innerHTML = "";
      return;
    }
    if (empty) empty.hidden = true;
    if (grid) {
      grid.innerHTML = items
        .map((item) => window.AppRender.card(item, { base }))
        .join("");
    }
  };

  const paginateLocal = (all, currentPage, perPage = 20) => {
    const totalResults = all.length;
    const totalPages = Math.max(1, Math.ceil(totalResults / perPage));
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * perPage;
    return {
      items: all.slice(start, start + perPage),
      page: safePage,
      totalPages,
      totalResults,
    };
  };

  if (heading) heading.textContent = title;
  if (summary) summary.textContent = blurb;
  window.AppUtils.setLoading(grid);
  window.AppUtils.setLoading(popular);
  if (pager) {
    pager.hidden = true;
    pager.innerHTML = "";
  }

  await window.AppData.ensure();

  let result = { items: [], page, totalPages: 1, totalResults: 0 };
  try {
    result = await window.TMDB.discover({ type, genre, platform, page });
    if (!result.items?.length && page === 1 && !genre && !platform) {
      const local = window.AppUtils.filterByType(type);
      result = paginateLocal(local, page);
    }
  } catch (err) {
    console.warn(err);
    let local = window.AppUtils.filterByType(type);
    if (genre) local = window.AppUtils.filterByGenre(genre);
    if (platform) local = window.AppUtils.filterByPlatform(platform);
    result = paginateLocal(local, page);
  }

  if (summary && result.totalResults) {
    const filterLabel = platform
      ? `en ${platform}`
      : genre
        ? `de ${genre}`
        : "";
    summary.textContent = `${blurb} Mostrando página ${result.page} de ${result.totalPages} (${result.totalResults.toLocaleString("es-MX")} títulos ${filterLabel}).`.trim();
  }

  renderItems(result.items || []);
  renderPagination(result);

  if (popular) {
    popular.innerHTML = window.AppUtils.topRated(5)
      .map((item, i) => window.AppRender.popularItem(item, i, base))
      .join("");
  }

  const genreAccent = (name) => {
    const accents = {
      Acción: "#ef4444",
      Aventura: "#f59e0b",
      Animación: "#22d3ee",
      Comedia: "#fbbf24",
      Crimen: "#a78bfa",
      Documental: "#94a3b8",
      Drama: "#fb7185",
      Familia: "#34d399",
      Fantasía: "#818cf8",
      Historia: "#d6b48c",
      Terror: "#dc2626",
      Misterio: "#67e8f9",
      Música: "#e879f9",
      Romance: "#f472b6",
      "Ciencia ficción": "#38bdf8",
      Suspense: "#f97316",
      Bélica: "#78716c",
      Western: "#ca8a04",
    };
    return accents[name] || "var(--primary-color)";
  };

  if (genres) {
    genres.innerHTML = (window.GENRES || [])
      .map((g) => {
        const active = genre && g.toLowerCase() === genre.toLowerCase();
        return `<a href="${buildUrl(1, { genre: g, platform: null })}" class="genre-chip ${active ? "is-active" : ""}" style="--genre-accent:${genreAccent(g)}" title="${g}"><span class="genre-chip__dot" aria-hidden="true"></span><span class="genre-chip__label">${g}</span></a>`;
      })
      .join("");
  }

  if (platformsEl) {
    platformsEl.innerHTML = (window.PLATFORMS || [])
      .map((p) => {
        const active =
          platform && p.slug.toLowerCase() === platform.toLowerCase();
        return `<a href="${buildUrl(1, { platform: p.slug, genre: null })}" class="genre-chip ${active ? "is-active" : ""}" style="--genre-accent:${p.color}" title="${p.name}"><span class="genre-chip__dot" aria-hidden="true"></span><span class="genre-chip__label">${p.name}</span></a>`;
      })
      .join("");
  }
});
