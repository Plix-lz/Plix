document.addEventListener("DOMContentLoaded", async () => {
  const base = "./";
  window.AppHeader.mount(document.getElementById("header-root"), {
    active: "home",
    base,
  });
  window.AppFooter.mount(document.getElementById("footer-root"), {
    active: "home",
    base,
  });

  const featTrack = document.getElementById("feat-track");
  const top10 = document.getElementById("top10-track");
  const tabMovies = document.getElementById("tab-movies");
  const tabSeries = document.getElementById("tab-series");
  const tabAnime = document.getElementById("tab-anime");
  const popular = document.getElementById("popular-list");

  window.AppUtils.setLoading(featTrack);
  window.AppUtils.setLoading(top10);
  window.AppUtils.setLoading(tabMovies);
  window.AppUtils.setLoading(tabSeries);
  window.AppUtils.setLoading(tabAnime);
  window.AppUtils.setLoading(popular);

  const cache = await window.AppData.ensure();
  const featured = (cache.trending || []).slice(0, 10);
  const heroPool = [
    ...(cache.trending || []),
    ...(cache.movies || []).slice(0, 8),
    ...(cache.series || []).slice(0, 8),
  ].filter((item, i, arr) => arr.findIndex((x) => x.id === item.id) === i);
  const heroItem =
    heroPool[Math.floor(Math.random() * heroPool.length)] ||
    featured[0] ||
    cache.movies?.[0] ||
    window.CONTENT?.[0];

  const hero = document.getElementById("hero");
  if (hero && heroItem) {
    let logoUrl = "";
    try {
      logoUrl = await window.TMDB.getLogo(heroItem.id);
    } catch (_) {
      logoUrl = "";
    }
    const data = window.AppRender.hero(heroItem, base, { logoUrl });
    hero.setAttribute("style", data.style);
    hero.innerHTML = data.html;
  }

  if (featTrack) {
    featTrack.innerHTML = featured
      .map(
        (item) =>
          `<div class="carousel__slide">${window.AppRender.card(item, {
            overlap: true,
            base,
          })}</div>`
      )
      .join("");
  }

  const platforms = document.getElementById("platforms-row");
  if (platforms) {
    const homePlatforms = (window.PLATFORMS || []).filter((p) => p.home);
    window.AppUtils.setLoading(platforms);

    const platformResults = await Promise.all(
      homePlatforms.map(async (p) => {
        try {
          const moviePage = await window.TMDB.discover({
            type: "movie",
            platform: p.slug,
            page: 1,
          });
          const seriesPage = await window.TMDB.discover({
            type: "serie",
            platform: p.slug,
            page: 1,
          });
          const merged = [];
          const seen = new Set();
          [...(moviePage.items || []), ...(seriesPage.items || [])].forEach(
            (item) => {
              if (!seen.has(item.id)) {
                seen.add(item.id);
                merged.push(item);
              }
            }
          );
          return { platform: p, items: merged.slice(0, 12) };
        } catch (err) {
          console.warn(`Plataforma ${p.name}:`, err);
          const local = window.AppUtils.filterByPlatform(p.slug).slice(0, 12);
          return { platform: p, items: local };
        }
      })
    );

    platforms.innerHTML = platformResults
      .map(({ platform: p, items }) => {
        const href = `pages/peliculas.html?platform=${encodeURIComponent(p.slug)}`;
        const cards = items.length
          ? items
              .map(
                (item) =>
                  `<div class="carousel__slide">${window.AppRender.card(item, {
                    base,
                  })}</div>`
              )
              .join("")
          : `<p class="platform-block__empty">Sin resultados en TMDB por ahora.</p>`;

        const logo = p.logo
          ? `<img class="platform-block__logo" src="${base}${p.logo}" alt="${p.name}" loading="lazy" onerror="this.outerHTML='<h3 class=&quot;platform-block__title&quot;>${p.name}</h3>'"/>`
          : `<h3 class="platform-block__title">${p.name}</h3>`;

        return `
          <article class="platform-block" style="--platform-color:${p.color}">
            <div class="platform-block__head">
              <a class="platform-block__brand" href="${href}" aria-label="${p.name}">
                ${logo}
              </a>
              <a class="section-link" href="${href}">Ver todo</a>
            </div>
            <div class="carousel">
              <div class="carousel__track platform-block__track">${cards}</div>
            </div>
          </article>`;
      })
      .join("");
  }

  if (top10) {
    const items = window.AppUtils.topRated(10);
    top10.innerHTML = items
      .map((item, i) => {
        const poster = window.AppUtils.img(item.poster, item.title);
        const backdrop = window.AppUtils.img(
          item.backdrop || item.poster,
          item.title
        );
        const fallback = window.AppUtils.placeholderPoster(item.title);
        const rank = i + 1;
        const synopsisRaw = String(item.synopsis || "").trim();
        const synopsis =
          synopsisRaw.length > 220
            ? `${synopsisRaw.slice(0, 220).replace(/\s+\S*$/, "").trimEnd()}...`
            : synopsisRaw;
        return `
          <article class="top10__item ${i === 0 ? "is-expanded" : ""}" data-index="${i}">
            <span class="top10__rank top10__rank--compact" id="top10-rank-${rank}">${rank}</span>
            <span class="top10__rank top10__rank--expanded" id="top10-rank-open-${rank}" aria-hidden="true">${rank}</span>
            <img class="top10__poster" src="${poster}" alt="${item.title}" loading="lazy" onerror="this.src='${fallback}'"/>
            <img class="top10__backdrop" src="${backdrop}" alt="" loading="lazy" onerror="this.src='${poster}'"/>
            <div class="top10__info">
              <h3>${item.title}</h3>
              <p title="${synopsisRaw.replace(/"/g, "&quot;")}">${synopsis}</p>
              <a class="btn btn-primary" href="${window.AppUtils.detailUrl(item, base)}">▶ Ver ahora</a>
            </div>
          </article>`;
      })
      .join("");

    const cards = [...top10.querySelectorAll(".top10__item")];
    let activeIndex = 0;
    let timer = null;

    const centerCard = (el) => {
      if (!el || window.innerWidth >= 992) return;
      requestAnimationFrame(() => {
        const left = el.offsetLeft - (top10.clientWidth - el.clientWidth) / 2;
        top10.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
      });
    };

    const setActive = (nextIndex, { manual = false } = {}) => {
      if (!cards.length) return;
      const next = ((nextIndex % cards.length) + cards.length) % cards.length;
      if (next === activeIndex) return;

      // Un solo cambio de clase: ambas cards animan flex a la vez
      cards[activeIndex]?.classList.remove("is-expanded");
      cards[next]?.classList.add("is-expanded");
      activeIndex = next;
      centerCard(cards[next]);

      if (manual) restartTimer();
    };

    const restartTimer = () => {
      clearInterval(timer);
      timer = setInterval(() => setActive(activeIndex + 1), 6000);
    };

    cards.forEach((el, i) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("a")) return;
        setActive(i, { manual: true });
      });
    });

    centerCard(cards[0]);
    restartTimer();

    top10.addEventListener("mouseenter", () => clearInterval(timer));
    top10.addEventListener("mouseleave", restartTimer);
  }

  const renderTab = (type, targetId) => {
    const el = document.getElementById(targetId);
    if (!el) return;
    const items = window.AppUtils.filterByType(type).slice(0, 15);
    el.innerHTML = items.length
      ? items.map((item) => window.AppRender.card(item, { base })).join("")
      : `<p class="alert" style="grid-column:1/-1">No hay resultados de TMDB.</p>`;
  };

  renderTab("movie", "tab-movies");
  renderTab("serie", "tab-series");
  renderTab("anime", "tab-anime");

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-tab");
      document
        .querySelectorAll("[data-tab]")
        .forEach((b) => b.classList.remove("is-selected"));
      document
        .querySelectorAll(".tab-panel")
        .forEach((p) => p.classList.remove("is-visible"));
      btn.classList.add("is-selected");
      document.getElementById(id)?.classList.add("is-visible");
    });
  });

  if (popular) {
    popular.innerHTML = window.AppUtils.topRated(5)
      .map((item, i) => window.AppRender.popularItem(item, i, base))
      .join("");
  }

  const badge = document.getElementById("tmdb-status");
  if (badge) {
    if (cache.source === "firebase") {
      badge.textContent = `Firebase · ${cache.catalog?.length || 0} títulos`;
    } else if (cache.offline) {
      badge.textContent = "Modo demo (offline)";
    } else {
      badge.textContent = "Contenido vía TMDB";
    }
  }

  const carousel = document.getElementById("feat-carousel");
  const track = document.getElementById("feat-track");
  const prev = carousel?.querySelector("[data-prev]");
  const next = carousel?.querySelector("[data-next]");
  const scrollBy = () => Math.min(track?.clientWidth * 0.8 || 300, 480);
  prev?.addEventListener("click", () =>
    track?.scrollBy({ left: -scrollBy(), behavior: "smooth" })
  );
  next?.addEventListener("click", () =>
    track?.scrollBy({ left: scrollBy(), behavior: "smooth" })
  );
});
