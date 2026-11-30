window.TMDB = {
  apiKey: "38e497c6c1a043d1341416e80915669f",
  baseUrl: "https://api.themoviedb.org/3",
  imgBase: "https://image.tmdb.org/t/p",
  language: "es-MX",
  region: "MX",

  genreMap: {
    Acción: 28,
    Aventura: 12,
    Animación: 16,
    Comedia: 35,
    Crimen: 80,
    Documental: 99,
    Drama: 18,
    Familia: 10751,
    Fantasía: 14,
    Historia: 36,
    Terror: 27,
    Misterio: 9648,
    Romance: 10749,
    "Ciencia ficción": 878,
    Suspense: 53,
    Bélica: 10752,
    Western: 37,
  },

  providerMap: {
    Netflix: 8,
    "Disney+": 337,
    // MX: Amazon Prime Video = 119 (9 es otra región); 10 = Amazon Video; 2100 = con anuncios
    "Prime Video": "119|9|2100|10",
    Amazon: "119|9|2100|10",
    Max: 1899,
    "HBO Max": 1899,
    "Apple TV+": 350,
    "Apple TV": 350,
    Paramount: 531,
    Crunchyroll: 283,
  },

  movieGenreNames: {},
  tvGenreNames: {},

  async request(path, params = {}) {
    const url = new URL(`${this.baseUrl}${path}`);
    url.searchParams.set("api_key", this.apiKey);
    url.searchParams.set("language", this.language);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, value);
      }
    });
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`TMDB ${res.status}: ${path}`);
    return res.json();
  },

  poster(path, size = "w500") {
    return path ? `${this.imgBase}/${size}${path}` : "";
  },

  backdrop(path, size = "w1280") {
    return path ? `${this.imgBase}/${size}${path}` : "";
  },

  logo(path, size = "w500") {
    return path ? `${this.imgBase}/${size}${path}` : "";
  },

  pickLogo(logos = []) {
    if (!logos.length) return "";
    const rank = (lang) => {
      if (lang === "es" || lang === "es-MX") return 0;
      if (lang === "en") return 1;
      if (!lang) return 2;
      return 3;
    };
    const sorted = [...logos].sort((a, b) => {
      const langDiff = rank(a.iso_639_1) - rank(b.iso_639_1);
      if (langDiff) return langDiff;
      const aPng = String(a.file_path || "").endsWith(".png") ? 0 : 1;
      const bPng = String(b.file_path || "").endsWith(".png") ? 0 : 1;
      if (aPng !== bPng) return aPng - bPng;
      return (b.vote_average || 0) - (a.vote_average || 0);
    });
    return this.logo(sorted[0].file_path);
  },

  async getLogo(id) {
    const parsed = this.parseId(id);
    if (!parsed) return "";
    try {
      const data = await this.request(`/${parsed.media}/${parsed.tmdbId}/images`, {
        include_image_language: "es,en,null",
      });
      return this.pickLogo(data.logos || []);
    } catch (_) {
      return "";
    }
  },

  yearFrom(date) {
    return date ? Number(String(date).slice(0, 4)) : "—";
  },

  runtimeLabel(minutes) {
    if (!minutes) return "";
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (!h) return `${m}m`;
    return `${h}h ${String(m).padStart(2, "0")}m`;
  },

  mapGenres(ids = [], kind = "movie") {
    const dict = kind === "tv" ? this.tvGenreNames : this.movieGenreNames;
    return ids.map((id) => dict[id]).filter(Boolean);
  },

  detectType(item) {
    if (item.media_type === "movie" || item.title) return "movie";
    const genres = item.genre_ids || (item.genres || []).map((g) => g.id);
    const isAnime =
      item.original_language === "ja" &&
      (genres.includes(16) ||
        (item.genres || []).some((g) => g.id === 16 || /anim/i.test(g.name || "")));
    return isAnime ? "anime" : "serie";
  },

  makeId(type, tmdbId) {
    const media = type === "movie" ? "movie" : "tv";
    return `${media}-${tmdbId}`;
  },

  parseId(id) {
    const raw = String(id || "");
    const match = raw.match(/^(movie|tv)-(\d+)$/i);
    if (match) {
      return { media: match[1].toLowerCase(), tmdbId: Number(match[2]) };
    }
    return null;
  },

  normalize(item, forcedType) {
    const type = forcedType || this.detectType(item);
    const media = type === "movie" ? "movie" : "tv";
    const tmdbId = item.id;
    const title = item.title || item.name || "Sin título";
    const date = item.release_date || item.first_air_date || "";
    const genreIds =
      item.genre_ids ||
      (item.genres || []).map((g) => g.id).filter(Boolean);
    const genres =
      (item.genres || []).map((g) => g.name).filter(Boolean).length
        ? (item.genres || []).map((g) => g.name)
        : this.mapGenres(genreIds, media);

    return {
      id: this.makeId(type, tmdbId),
      tmdbId,
      media,
      title,
      type,
      year: this.yearFrom(date),
      rating: Number((item.vote_average || 0).toFixed(1)),
      genres,
      platform: item.platform || "TMDB",
      poster: this.poster(item.poster_path),
      backdrop: this.backdrop(item.backdrop_path),
      synopsis: item.overview || "Sin descripción disponible en TMDB.",
      duration: item.runtime ? this.runtimeLabel(item.runtime) : "",
      seasons: item.number_of_seasons || undefined,
      trailerKey: item.trailerKey || "",
    };
  },

  async loadGenres() {
    const [movies, tv] = await Promise.all([
      this.request("/genre/movie/list"),
      this.request("/genre/tv/list"),
    ]);
    this.movieGenreNames = Object.fromEntries(
      (movies.genres || []).map((g) => [g.id, g.name])
    );
    this.tvGenreNames = Object.fromEntries(
      (tv.genres || []).map((g) => [g.id, g.name])
    );

    // Lista curada en español (evita mezcla EN/ES y géneros TV poco útiles)
    const preferred = [
      "Acción",
      "Aventura",
      "Animación",
      "Comedia",
      "Crimen",
      "Documental",
      "Drama",
      "Familia",
      "Fantasía",
      "Historia",
      "Terror",
      "Misterio",
      "Música",
      "Romance",
      "Ciencia ficción",
      "Suspense",
      "Bélica",
      "Western",
    ];
    const fromApi = [
      ...(movies.genres || []).map((g) => g.name),
      ...(tv.genres || []).map((g) => g.name),
    ];
    const skip =
      /&|Kids|News|Soap|Talk|Reality|TV Movie|Película de TV|War & Politics|Action & Adventure|Sci-Fi/i;
    const extras = fromApi.filter(
      (name) =>
        name &&
        !skip.test(name) &&
        !preferred.some((p) => p.toLowerCase() === name.toLowerCase())
    );
    window.GENRES = [...preferred, ...extras].filter(
      (name, i, arr) =>
        arr.findIndex((n) => n.toLowerCase() === name.toLowerCase()) === i
    );
  },

  async fetchList(path, params = {}, forcedType) {
    const data = await this.request(path, params);
    return (data.results || []).map((item) => this.normalize(item, forcedType));
  },

  async fetchPage(path, params = {}, forcedType) {
    const data = await this.request(path, params);
    const items = (data.results || []).map((item) =>
      this.normalize(item, forcedType)
    );
    return {
      items,
      page: Number(data.page) || Number(params.page) || 1,
      totalPages: Math.min(Number(data.total_pages) || 1, 500),
      totalResults: Number(data.total_results) || items.length,
    };
  },

  async getCatalog() {
    await this.loadGenres();
    const [trending, movies, series, anime, topMovies] = await Promise.all([
      this.fetchList("/trending/all/week", { region: this.region }),
      this.fetchList("/movie/popular", { region: this.region, page: 1 }, "movie"),
      this.fetchList("/tv/popular", { page: 1 }, "serie"),
      this.fetchList(
        "/discover/tv",
        {
          with_genres: 16,
          with_original_language: "ja",
          sort_by: "popularity.desc",
          page: 1,
        },
        "anime"
      ),
      this.fetchList("/movie/top_rated", { region: this.region, page: 1 }, "movie"),
    ]);

    const byId = new Map();
    [...trending, ...movies, ...series, ...anime, ...topMovies].forEach((item) => {
      if (!byId.has(item.id)) byId.set(item.id, item);
    });

    const catalog = [...byId.values()];
    window.CONTENT = catalog;
    window.TMDB_CACHE = {
      trending,
      movies,
      series,
      anime,
      topMovies,
      catalog,
    };
    return window.TMDB_CACHE;
  },

  async discover({ type = "movie", genre, platform, page = 1 } = {}) {
    await this.loadGenres();
    const isMovie = type === "movie";
    const path = isMovie ? "/discover/movie" : "/discover/tv";
    const params = {
      sort_by: "popularity.desc",
      page: Math.max(1, Number(page) || 1),
      include_adult: false,
      region: this.region,
    };

    if (!isMovie && type === "anime") {
      params.with_genres = 16;
      params.with_original_language = "ja";
    }

    if (genre) {
      const id =
        this.genreMap[genre] ||
        Object.entries(isMovie ? this.movieGenreNames : this.tvGenreNames).find(
          ([, name]) => name.toLowerCase() === String(genre).toLowerCase()
        )?.[0];
      if (id) {
        params.with_genres = params.with_genres
          ? `${params.with_genres},${id}`
          : String(id);
      }
    }

    if (platform && this.providerMap[platform]) {
      params.with_watch_providers = String(this.providerMap[platform]);
      params.watch_region = this.region;
      params.with_watch_monetization_types = "flatrate|free|ads|rent|buy";
    }

    const forcedType = type === "anime" ? "anime" : isMovie ? "movie" : "serie";
    return this.fetchPage(path, params, forcedType);
  },

  async getDetails(id) {
    const parsed = this.parseId(id);
    if (!parsed) return null;

    const { media, tmdbId } = parsed;
    const [details, videos] = await Promise.all([
      this.request(`/${media}/${tmdbId}`),
      this.request(`/${media}/${tmdbId}/videos`),
    ]);

    const trailer =
      (videos.results || []).find(
        (v) => v.site === "YouTube" && v.type === "Trailer" && v.official
      ) ||
      (videos.results || []).find(
        (v) => v.site === "YouTube" && v.type === "Trailer"
      ) ||
      (videos.results || []).find((v) => v.site === "YouTube");

    let platform = "TMDB";
    try {
      const providers = await this.request(`/${media}/${tmdbId}/watch/providers`);
      const local = providers.results?.[this.region] || providers.results?.US;
      const flat = local?.flatrate?.[0]?.provider_name;
      if (flat) platform = flat;
    } catch (_) {
      /* ignore provider errors */
    }

    const type =
      media === "movie"
        ? "movie"
        : details.original_language === "ja" &&
            (details.genres || []).some((g) => g.id === 16)
          ? "anime"
          : "serie";

    return this.normalize(
      { ...details, platform, trailerKey: trailer?.key || "" },
      type
    );
  },

  async getTvMeta(id) {
    const parsed = this.parseId(id);
    if (!parsed || parsed.media !== "tv") return null;
    const details = await this.request(`/tv/${parsed.tmdbId}`);
    const seasons = (details.seasons || [])
      .filter((s) => Number(s.season_number) > 0)
      .map((s) => ({
        seasonNumber: Number(s.season_number),
        name: s.name || `Temporada ${s.season_number}`,
        episodeCount: Number(s.episode_count) || 0,
      }));
    return {
      tmdbId: parsed.tmdbId,
      seasons,
      numberOfSeasons: Number(details.number_of_seasons) || seasons.length,
    };
  },

  async getTvSeasonEpisodes(id, seasonNumber = 1) {
    const parsed = this.parseId(id);
    if (!parsed || parsed.media !== "tv") return [];
    const data = await this.request(
      `/tv/${parsed.tmdbId}/season/${Number(seasonNumber) || 1}`
    );
    return (data.episodes || []).map((ep) => ({
      episodeNumber: Number(ep.episode_number),
      name: ep.name || `Episodio ${ep.episode_number}`,
      overview: ep.overview || "",
      still: this.poster(ep.still_path, "w300"),
      runtime: ep.runtime || null,
    }));
  },

  async getSimilar(id, limit = 5) {
    const parsed = this.parseId(id);
    if (!parsed) return [];
    const { media, tmdbId } = parsed;
    const typeHint = media === "movie" ? "movie" : "serie";
    const list = await this.fetchList(
      `/${media}/${tmdbId}/similar`,
      { page: 1 },
      typeHint
    );
    return list.slice(0, limit);
  },

  async search(query, limit = 8) {
    const q = String(query || "").trim();
    if (!q) return [];
    const data = await this.request("/search/multi", {
      query: q,
      include_adult: false,
      page: 1,
    });
    return (data.results || [])
      .filter((item) => item.media_type === "movie" || item.media_type === "tv")
      .map((item) => this.normalize(item))
      .slice(0, limit);
  },
};

window.AppData = {
  ready: null,

  async waitFirebase(timeoutMs = 2500) {
    const started = Date.now();
    while (!window.AppFirebase && Date.now() - started < timeoutMs) {
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    if (window.AppFirebase?.ready) {
      try {
        await Promise.race([
          window.AppFirebase.ready,
          new Promise((resolve) => setTimeout(resolve, 2000)),
        ]);
      } catch (_) {
        /* auth opcional */
      }
    }
    return window.AppFirebase || null;
  },

  demoCache() {
    const catalog = window.CONTENT || [];
    return {
      trending: catalog.slice(0, 20),
      movies: catalog.filter((i) => i.type === "movie"),
      series: catalog.filter((i) => i.type === "serie"),
      anime: catalog.filter((i) => i.type === "anime"),
      topMovies: catalog
        .filter((i) => i.type === "movie")
        .sort((a, b) => b.rating - a.rating),
      catalog,
      offline: true,
      source: "demo",
    };
  },

  async ensure() {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      // 1) Firebase rápido; si tarda o falla, no bloquea la web
      try {
        const fb = await this.waitFirebase(2500);
        if (fb?.getCatalog) {
          const cache = await Promise.race([
            fb.getCatalog(),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error("firebase-skip-timeout")), 4500)
            ),
          ]);
          if (cache?.catalog?.length) {
            console.info(
              "[AppData] Catálogo Firebase:",
              cache.catalog.length,
              "ítems",
              cache.collections || []
            );
            return cache;
          }
        }
      } catch (err) {
        console.warn(
          "[AppData] Firebase omitido, se usa TMDB/demo.",
          err?.message || err
        );
      }

      // 2) TMDB
      try {
        const cache = await window.TMDB.getCatalog();
        cache.source = "tmdb";
        return cache;
      } catch (err) {
        console.warn("TMDB no disponible, usando catálogo demo.", err);
        window.TMDB_CACHE = this.demoCache();
        return window.TMDB_CACHE;
      }
    })();
    return this.ready;
  },
};
