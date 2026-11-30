document.addEventListener("DOMContentLoaded", async () => {
  const base = "../";
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  window.AppHeader.mount(document.getElementById("header-root"), {
    active: "home",
    base,
  });
  window.AppFooter.mount(document.getElementById("footer-root"), {
    active: "home",
    base,
  });

  const setText = (elId, value) => {
    const el = document.getElementById(elId);
    if (el) el.textContent = value;
  };

  setText("detail-title", "Cargando…");
  setText("detail-summary", "Obteniendo metadata de TMDB…");

  await window.AppData.ensure();

  let item = window.AppUtils.getById(id);
  try {
    if (window.TMDB.parseId(id)) {
      item = (await window.TMDB.getDetails(id)) || item;
    }
  } catch (err) {
    console.warn("Detalle TMDB falló, usando caché/demo.", err);
  }

  item = item || window.CONTENT?.[0];
  if (!item) {
    setText("detail-title", "No encontrado");
    setText("detail-summary", "No se pudo cargar este título.");
    return;
  }

  window.AppHeader.mount(document.getElementById("header-root"), {
    active: item.type || "home",
    base,
  });
  window.AppFooter.mount(document.getElementById("footer-root"), {
    active: item.type || "home",
    base,
  });

  document.title = `${item.title} · LzPlay!`;

  const hder = document.getElementById("post-hder");
  const backdrop = window.AppUtils.img(item.backdrop || item.poster, item.title);
  if (hder) hder.style.backgroundImage = `url('${backdrop}')`;

  const poster = document.getElementById("detail-poster");
  if (poster) {
    poster.src = window.AppUtils.img(item.poster, item.title);
    poster.alt = item.title;
    poster.onerror = () => {
      poster.src = window.AppUtils.placeholderPoster(item.title);
    };
  }

  setText("detail-type", window.AppUtils.typeLabel(item.type));
  setText("detail-rating", String(item.rating));
  setText("detail-title", item.title);
  setText("detail-summary", item.synopsis);

  const details = document.getElementById("detail-list");
  if (details) {
    details.innerHTML = `
      <li>Título <span>${item.title}</span></li>
      <li>Año <span>${item.year}</span></li>
      <li>Tipo <span>${window.AppUtils.typeLabel(item.type)}</span></li>
      <li>Plataforma <span>${item.platform}</span></li>
      <li>Géneros <span>${(item.genres || []).join(", ") || "—"}</span></li>
      <li>${item.duration ? "Duración" : "Temporadas"} <span>${
        item.duration || item.seasons || "—"
      }</span></li>
      <li>Puntuación <span>${item.rating} TMDB</span></li>
      <li>ID TMDB <span>${item.tmdbId || item.id}</span></li>
    `;
  }

  const fake = document.getElementById("player-fake");
  const embed = document.getElementById("player-embed");
  const episodeBar = document.getElementById("episode-bar");
  const seasonSelect = document.getElementById("season-select");
  const episodeSelect = document.getElementById("episode-select");

  const tmdbNumericId = (() => {
    if (item.tmdbId) return String(item.tmdbId);
    const parsed = window.TMDB.parseId(item.id);
    if (parsed?.tmdbId) return String(parsed.tmdbId);
    const match = String(item.id || "").match(/(\d+)/);
    return match ? match[1] : "";
  })();

  const isTv = item.type === "serie" || item.type === "anime";
  let currentSeason = 1;
  let currentEpisode = 1;
  let tvSeasons = [];

  const buildEmbedUrl = () => {
    if (!tmdbNumericId) return "";
    if (item.type === "movie") {
      return `https://pelixplay.app/embed/embed-final.html?id=${encodeURIComponent(tmdbNumericId)}`;
    }
    if (isTv) {
      return `https://pelixplay.app/embed/embed-final.html?id=${encodeURIComponent(
        tmdbNumericId
      )}&season=${encodeURIComponent(currentSeason)}&episode=${encodeURIComponent(
        currentEpisode
      )}`;
    }
    return "";
  };

  const mountPlayer = () => {
    if (!embed) return;
    embed.classList.add("is-selected");
    const url = buildEmbedUrl();

    if (url) {
      embed.innerHTML = `<iframe
        src="${url}"
        width="100%"
        height="500"
        style="border: none;"
        title="Reproducir ${item.title}"
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowfullscreen
        loading="lazy"
        referrerpolicy="no-referrer"
      ></iframe>`;
      return;
    }

    embed.innerHTML = `
      <div style="display:grid;place-content:center;height:100%;padding:2rem;text-align:center;gap:0.75rem">
        <strong style="font-size:1.25rem">${item.title}</strong>
        <p style="color:var(--muted);max-width:36ch">No se pudo armar el reproductor para este título.</p>
      </div>`;
  };

  const fillEpisodes = async (seasonNumber) => {
    if (!episodeSelect) return;
    currentSeason = Number(seasonNumber) || 1;
    episodeSelect.innerHTML = `<option value="1">Cargando…</option>`;
    try {
      const episodes = await window.TMDB.getTvSeasonEpisodes(item.id, currentSeason);
      if (!episodes.length) {
        episodeSelect.innerHTML = `<option value="1">Episodio 1</option>`;
        currentEpisode = 1;
      } else {
        episodeSelect.innerHTML = episodes
          .map(
            (ep) =>
              `<option value="${ep.episodeNumber}">${ep.episodeNumber}. ${ep.name}</option>`
          )
          .join("");
        currentEpisode = Number(episodes[0].episodeNumber) || 1;
        episodeSelect.value = String(currentEpisode);
      }
    } catch (_) {
      episodeSelect.innerHTML = `<option value="1">Episodio 1</option>`;
      currentEpisode = 1;
    }
  };

  const setupSeriesPicker = async () => {
    if (!isTv || !episodeBar) return;
    episodeBar.hidden = false;
    try {
      const meta = await window.TMDB.getTvMeta(item.id);
      tvSeasons = meta?.seasons?.length
        ? meta.seasons
        : [{ seasonNumber: 1, name: "Temporada 1", episodeCount: 1 }];
    } catch (_) {
      tvSeasons = [{ seasonNumber: 1, name: "Temporada 1", episodeCount: 1 }];
    }

    if (seasonSelect) {
      seasonSelect.innerHTML = tvSeasons
        .map(
          (s) =>
            `<option value="${s.seasonNumber}">${s.name}${
              s.episodeCount ? ` (${s.episodeCount})` : ""
            }</option>`
        )
        .join("");
      currentSeason = Number(tvSeasons[0].seasonNumber) || 1;
      seasonSelect.value = String(currentSeason);
      seasonSelect.addEventListener("change", async () => {
        await fillEpisodes(seasonSelect.value);
        if (embed?.classList.contains("is-selected")) mountPlayer();
      });
    }

    if (episodeSelect) {
      episodeSelect.addEventListener("change", () => {
        currentEpisode = Number(episodeSelect.value) || 1;
        if (embed?.classList.contains("is-selected")) mountPlayer();
      });
    }

    await fillEpisodes(currentSeason);
  };

  await setupSeriesPicker();

  if (fake) {
    fake.style.backgroundImage = `url('${backdrop}')`;
    fake.addEventListener("click", () => {
      fake.style.display = "none";
      mountPlayer();
    });
  }

  document.querySelectorAll("[data-server]").forEach((btn, index) => {
    btn.dataset.server = String(index + 1);
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("[data-server]")
        .forEach((b) => b.classList.remove("is-selected"));
      btn.classList.add("is-selected");
      if (embed?.classList.contains("is-selected") || fake?.style.display === "none") {
        if (fake) fake.style.display = "none";
        mountPlayer();
      }
    });
  });

  document.querySelectorAll(".post-hder__tabs button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idTab = btn.dataset.id;
      document
        .querySelectorAll(".post-hder__tabs button")
        .forEach((b) => b.classList.remove("is-visible"));
      document
        .querySelectorAll(".post-tab__item")
        .forEach((p) => p.classList.remove("is-visible"));
      btn.classList.add("is-visible");
      document.getElementById(idTab)?.classList.add("is-visible");
    });
  });

  const related = document.getElementById("related-grid");
  if (related) {
    window.AppUtils.setLoading(related, "Cargando similares…");
    let same = [];
    try {
      same = await window.TMDB.getSimilar(item.id, 5);
    } catch (_) {
      same = (window.CONTENT || [])
        .filter((c) => c.type === item.type && c.id !== item.id)
        .slice(0, 5);
    }
    related.innerHTML = same.length
      ? same.map((c) => window.AppRender.card(c, { base })).join("")
      : `<p class="alert" style="grid-column:1/-1">Sin títulos similares.</p>`;
  }

  const popularEl = document.getElementById("popular-list");
  if (popularEl) {
    popularEl.innerHTML = window.AppUtils.topRated(5)
      .map((c, i) => window.AppRender.popularItem(c, i, base))
      .join("");
  }

  const listLink = document.getElementById("back-to-list");
  if (listLink) {
    listLink.href = window.AppUtils.listUrl(item.type, base);
    listLink.textContent = `Ver todas las ${
      { movie: "películas", serie: "series", anime: "animes" }[item.type]
    }`;
  }
});
