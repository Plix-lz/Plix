window.AppUtils = {
  typeLabel(type) {
    return { movie: "Película", serie: "Serie", anime: "Anime" }[type] || type;
  },

  typePath(type) {
    return { movie: "peliculas", serie: "series", anime: "anime" }[type] || "peliculas";
  },

  detailUrl(item, base = "") {
    const prefix = base || this.getBase();
    return `${prefix}pages/detalle.html?id=${encodeURIComponent(item.id)}`;
  },

  listUrl(type, base = "") {
    const prefix = base || this.getBase();
    const map = {
      movie: "peliculas.html",
      serie: "series.html",
      anime: "anime.html",
    };
    return `${prefix}pages/${map[type] || "peliculas.html"}`;
  },

  getBase() {
    const path = window.location.pathname.replace(/\\/g, "/");
    if (path.includes("/pages/")) return "../";
    return "./";
  },

  getById(id) {
    return (window.CONTENT || []).find((item) => item.id === id);
  },

  filterByType(type) {
    const cache = window.TMDB_CACHE;
    if (cache) {
      if (type === "movie" && cache.movies?.length) return cache.movies;
      if (type === "serie" && cache.series?.length) return cache.series;
      if (type === "anime" && cache.anime?.length) return cache.anime;
    }
    return (window.CONTENT || []).filter((item) => item.type === type);
  },

  filterByPlatform(platform) {
    return (window.CONTENT || []).filter((item) => item.platform === platform);
  },

  filterByGenre(genre) {
    return (window.CONTENT || []).filter((item) =>
      (item.genres || []).includes(genre)
    );
  },

  search(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return [];
    return (window.CONTENT || []).filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.genres || []).some((g) => g.toLowerCase().includes(q))
    );
  },

  async searchAsync(query, limit = 6) {
    try {
      if (window.TMDB?.search) {
        const remote = await window.TMDB.search(query, limit);
        if (remote.length) return remote;
      }
    } catch (err) {
      console.warn("Búsqueda TMDB falló, usando local.", err);
    }
    return this.search(query).slice(0, limit);
  },

  topRated(limit = 10) {
    const pool =
      window.TMDB_CACHE?.topMovies?.length
        ? window.TMDB_CACHE.topMovies
        : window.TMDB_CACHE?.trending?.length
          ? window.TMDB_CACHE.trending
          : window.CONTENT || [];
    return [...pool].sort((a, b) => b.rating - a.rating).slice(0, limit);
  },

  placeholderPoster(title) {
    const safe = encodeURIComponent(title || "Sin imagen");
    return `https://placehold.co/500x700/18181b/d60043/png?text=${safe}`;
  },

  img(src, title) {
    return src ? src : this.placeholderPoster(title);
  },

  setLoading(el, message = "Cargando contenido de TMDB…") {
    if (!el) return;
    el.innerHTML = `<p class="alert" style="grid-column:1/-1">${message}</p>`;
  },
};
