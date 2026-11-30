window.AppRender = {
  card(item, { overlap = false, base } = {}) {
    const u = window.AppUtils;
    const href = u.detailUrl(item, base);
    const poster = u.img(item.poster, item.title);
    if (overlap) {
      return `
        <article class="crd crd-overlap">
          <picture class="crd__image">
            <a href="${href}"><img src="${poster}" alt="${item.title}" loading="lazy" onerror="this.src='${u.placeholderPoster(item.title)}'"/></a>
          </picture>
          <div class="crd__body">
            <span class="crd__rating">★ ${item.rating}</span>
            <h3 class="crd__title">${item.title}</h3>
            <a class="btn btn-primary" href="${href}">Ver ahora</a>
          </div>
        </article>`;
    }
    return `
      <article class="crd">
        <picture class="crd__image">
          <a href="${href}">
            <img src="${poster}" alt="${item.title}" loading="lazy" onerror="this.src='${u.placeholderPoster(item.title)}'"/>
          </a>
          <span class="crd__play">▶ Ver</span>
        </picture>
        <div class="crd__body">
          <h3 class="crd__title"><a href="${href}">${item.title}</a></h3>
          <div class="crd__meta">
            <span class="crd__rating">★ ${item.rating}</span>
            <span>${item.year}</span>
          </div>
        </div>
      </article>`;
  },

  popularItem(item, index, base) {
    const u = window.AppUtils;
    const href = u.detailUrl(item, base);
    const poster = u.img(item.poster, item.title);
    return `
      <div class="wgts-pp__item">
        <picture class="wgts-pp__image">
          <img src="${poster}" alt="${item.title}" loading="lazy" onerror="this.src='${u.placeholderPoster(item.title)}'"/>
        </picture>
        <div class="wgts-pp__body">
          <div class="wgts-pp__meta">
            <span class="index">#TOP ${index + 1}</span>
            <span>${u.typeLabel(item.type)}</span>
          </div>
          <h3 class="wgts-pp__title">${item.title}</h3>
        </div>
        <a class="wgts-pp__link" href="${href}" aria-label="${item.title}"></a>
      </div>`;
  },

  hero(item, base, { logoUrl = "" } = {}) {
    const u = window.AppUtils;
    const href = u.detailUrl(item, base);
    const backdrop = u.img(item.backdrop || item.poster, item.title);
    const star = `<svg class="hero__star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.85 5.78 6.38.93-4.62 4.5 1.09 6.36L12 17.77l-5.7 3 1.09-6.36-4.62-4.5 6.38-.93L12 2.5z"/></svg>`;
    const titleBlock = logoUrl
      ? `<div class="hero__brand">
           <a class="hero__logo-link" href="${href}" aria-label="${item.title}">
             <img class="hero__logo" src="${logoUrl}" alt="${item.title}" loading="eager"
               onerror="this.closest('.hero__brand').classList.add('is-text')"/>
           </a>
           <h2 class="hero__title hero__title--fallback"><a href="${href}">${item.title}</a></h2>
         </div>`
      : `<h2 class="hero__title"><a href="${href}">${item.title}</a></h2>`;

    return {
      style: `background-image:url('${backdrop}')`,
      html: `
        <div class="hero__wrapper">
          <div class="hero__meta">
            <span class="hero__score">${star}<span>${item.rating}</span><small>TMDB</small></span>
            <span class="hero__type">${u.typeLabel(item.type)}</span>
          </div>
          ${titleBlock}
          <div class="hero__genres">
            ${(item.genres || [])
              .slice(0, 3)
              .map((g) => `<a href="${base}pages/peliculas.html?genre=${encodeURIComponent(g)}">${g}</a>`)
              .join("")}
          </div>
          <p class="hero__summary">${item.synopsis}</p>
          <div class="hero__actions">
            <a class="btn btn-primary" href="${href}">▶ Ver ahora</a>
            <a class="btn btn-ghost" href="${u.listUrl(item.type, base)}">Explorar</a>
          </div>
        </div>`,
    };
  },
};
