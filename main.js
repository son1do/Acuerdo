(function () {
  "use strict";

  const data = window.SONIDO_DATA;
  if (!data) return;

  const ICONS = {
    x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 4l16 16" />
      <path d="M20 4 4 20" />
    </svg>`,
    github: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>`,
    note: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </svg>`,
    bluesky: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 11.5C9.5 6.8 5.2 4 3.5 5.2c-1.5 1-.8 5.8.6 7.5 1.3 1.5 3.4 1.8 5.1 1.4-2.3.5-3.9 2.2-2.8 4.1 1 1.7 3.7 1.2 5.6-2.2 1.9 3.4 4.6 3.9 5.6 2.2 1.1-1.9-.5-3.6-2.8-4.1 1.7.4 3.8.1 5.1-1.4 1.4-1.7 2.1-6.5.6-7.5-1.7-1.2-6 1.6-8.5 6.3Z" />
    </svg>`,
    youtube: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <polygon points="10 9 15 12 10 15 10 9" />
    </svg>`,
    twitch: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 3h17v11l-4 4h-4l-3 3v-3H6l-2-2V3Z" />
      <path d="M11 7v4" />
      <path d="M16 7v4" />
    </svg>`,
    letterboxd: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="6.5" cy="12" r="3.5" />
      <circle cx="12" cy="12" r="3.5" />
      <circle cx="17.5" cy="12" r="3.5" />
    </svg>`,
    vrchat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2.5" y="6.5" width="19" height="10" rx="3" />
      <path d="M9.5 16.5l2.5-3 2.5 3" />
      <circle cx="8" cy="11.5" r="1.2" />
      <circle cx="16" cy="11.5" r="1.2" />
    </svg>`,
    arrowUpRight: `<svg class="work-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M7 17 17 7" />
      <path d="M7 7h10v10" />
    </svg>`,
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function legacyCopyText(text) {
    return new Promise((resolve, reject) => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      ta.style.pointerEvents = "none";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      document.body.removeChild(ta);
      if (ok) resolve();
      else reject(new Error("Copy failed"));
    });
  }

  function copyTextWithFallback(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).catch(() => legacyCopyText(text));
    }
    return legacyCopyText(text);
  }

  function normalizeSearchText(str) {
    return String(str || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, (ch) =>
        String.fromCharCode(ch.charCodeAt(0) - 0x60)
      )
      .replace(/[/-]/g, ".");
  }

  function syncQueryParams(updates) {
    if (!window.history || !window.history.replaceState) return;
    const url = new URL(window.location.href);
    Object.entries(updates).forEach(([key, val]) => {
      if (val === null || val === undefined || val === "") {
        url.searchParams.delete(key);
      } else {
        url.searchParams.set(key, String(val));
      }
    });
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  /* --------------------------------------------------------------------------
     #21 Sliding Tab Indicator Helper
     -------------------------------------------------------------------------- */
  function attachTabIndicator(container, selector) {
    if (!container) return () => {};
    let indicator = container.querySelector(".tab-indicator");
    if (!indicator) {
      indicator = document.createElement("span");
      indicator.className = "tab-indicator";
      indicator.setAttribute("aria-hidden", "true");
      container.prepend(indicator);
    }

    function update() {
      const active = container.querySelector(`${selector}.is-active`);
      if (!active) return;
      container.classList.add("has-indicator");
      indicator.style.opacity = "1";
      indicator.style.width = `${active.offsetWidth}px`;
      indicator.style.height = `${active.offsetHeight}px`;
      indicator.style.borderRadius = getComputedStyle(active).borderRadius;
      indicator.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
    }

    requestAnimationFrame(update);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(update).catch(() => {});
    }
    window.addEventListener("resize", update, { passive: true });
    return update;
  }

  /* --------------------------------------------------------------------------
     #29 Precision SVG Star Rating Helper (unique clipPath IDs per call)
     -------------------------------------------------------------------------- */
  let starClipSeq = 0;

  function renderStarIcons(ratingValue) {
    const num = Number(ratingValue);
    if (!Number.isFinite(num) || num <= 0) return "";
    const full = Math.floor(num);
    const hasHalf = num - full >= 0.5;
    const total = 5;
    const uid = ++starClipSeq;
    const starPath =
      "M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z";
    let html = "";
    for (let i = 0; i < total; i++) {
      if (i < full) {
        html += `<svg class="star-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${starPath}"/></svg>`;
      } else if (i === full && hasHalf) {
        const cid = `halfStarClip-${uid}-${i}`;
        html += `<svg class="star-svg" viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${cid}"><rect x="0" y="0" width="12" height="24"/></clipPath></defs><path d="${starPath}" fill="rgba(255,255,255,0.16)"/><path d="${starPath}" fill="currentColor" clip-path="url(#${cid})"/></svg>`;
      } else {
        html += `<svg class="star-svg star-svg-empty" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${starPath}"/></svg>`;
      }
    }
    html += `<span class="star-score">${num.toFixed(1)}</span>`;
    return html;
  }

  /* --------------------------------------------------------------------------
     Render Site Content
     -------------------------------------------------------------------------- */
  function renderSite() {
    const {
      site,
      platforms = [],
      works = [],
      allWorks = [],
      notes = [],
      films = [],
      screenshots = [],
      photos = [],
      art = [],
    } = data;

    const gallerySection = document.getElementById("gallery");
    const galleryMode = gallerySection
      ? gallerySection.getAttribute("data-gallery-mode") || "page"
      : "page";
    const isPreviewMode = galleryMode === "preview";

    const pageTitle = document.body ? document.body.getAttribute("data-page-title") : "";
    document.title = pageTitle ? `${pageTitle} | ${site.name}` : site.name;

    const brandEl = document.getElementById("brand-name");
    const heroTitleEl = document.getElementById("hero-title");
    const heroTitleDimEl = document.getElementById("hero-title-dim");
    const heroSubtitleEl = document.getElementById("hero-subtitle");
    const aboutTextEl = document.getElementById("about-text");
    const footerCopyEl = document.getElementById("footer-copy");

    if (brandEl) brandEl.textContent = site.name;
    if (heroTitleEl && heroTitleDimEl && site.name.includes("/")) {
      const slashIdx = site.name.indexOf("/");
      heroTitleEl.textContent = site.name.slice(0, slashIdx);
      heroTitleDimEl.textContent = site.name.slice(slashIdx);
    } else if (heroTitleEl) {
      heroTitleEl.textContent = site.name;
    }
    if (heroSubtitleEl && site.subtitle) heroSubtitleEl.textContent = site.subtitle;
    if (aboutTextEl) aboutTextEl.textContent = site.about;

    const GEAR_ICONS = {
      "IDE/Editor": `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
      Languages: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3"/><path d="M13 15h4"/></svg>`,
      VR: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="10" rx="3"/><path d="M9.5 17l2.5-3 2.5 3"/></svg>`,
      "Audio I/F": `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>`,
      Amp: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="8" cy="12" r="2.2"/><circle cx="16" cy="12" r="2.2"/><line x1="8" y1="12" x2="9.4" y2="10.6"/><line x1="16" y1="12" x2="17.4" y2="10.6"/></svg>`,
      Speaker: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><circle cx="12" cy="6.5" r="1"/></svg>`,
      Headphone: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`,
      Earphone: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="9" r="3"/><path d="M8 12v8"/><circle cx="16" cy="9" r="3"/><path d="M16 12v8"/></svg>`,
      Microphone: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>`,
      Mouse: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="6"/><line x1="12" y1="7" x2="12" y2="11"/></svg>`,
      Keyboard: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/></svg>`,
      Peripherals: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/></svg>`,
      "PC Specs": `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`,
    };

    function renderMetaRows(el, rows, useTags = false) {
      if (!el) return;
      const visibleRows = Array.isArray(rows)
        ? rows.filter((row) => {
            const val = String(row && row.value ? row.value : "").trim();
            return val.length > 0 && !/^updating\.{0,3}$/i.test(val);
          })
        : [];
      if (visibleRows.length === 0) {
        el.innerHTML = "";
        el.hidden = true;
        return;
      }
      el.hidden = false;
      el.innerHTML = visibleRows
        .map((row) => {
          let valMarkup;
          if (row.url) {
            valMarkup = `<a class="about-meta-link" href="${escapeHtml(row.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(row.value)} ↗</a>`;
          } else if (useTags) {
            const tags = String(row.value || "")
              .split("·")
              .map((s) => s.trim())
              .filter(Boolean);
            valMarkup = `<div class="about-tag-list">${tags
              .map((t) => `<span class="about-tag">${escapeHtml(t)}</span>`)
              .join("")}</div>`;
          } else {
            valMarkup = escapeHtml(row.value);
          }
          const iconSvg = GEAR_ICONS[row.label] || "";
          return `
            <div class="about-meta-row">
              <dt class="about-meta-label">${iconSvg}<span>${escapeHtml(row.label)}</span></dt>
              <dd class="about-meta-value">${valMarkup}</dd>
            </div>
          `;
        })
        .join("");
    }

    renderMetaRows(document.getElementById("about-meta-list"), site.aboutDetails);
    renderMetaRows(document.getElementById("about-favorites-list"), site.aboutFavorites, true);
    renderMetaRows(document.getElementById("about-env-list"), site.aboutEnvironment, true);

    // Music Playlists Embed Section (#2 Chill search, #3 lazy mount in Home tab, #18 play overlay, #22 platform icons)
    const playlistsGrid = document.getElementById("music-playlists-grid");
    const musicTabPanel = playlistsGrid ? playlistsGrid.closest('[data-content-panel="music"]') : null;
    let musicPlaylistsMounted = false;

    const MUSIC_BADGE_ICONS = {
      spotify: `<svg class="platform-mini-badge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 10.5c2.6-.7 5.6-.5 8 .8"/><path d="M8.5 13.5c2.1-.5 4.5-.3 6.5.7"/><path d="M9.5 16.3c1.6-.3 3.3-.2 4.8.5"/></svg>`,
      youtube: `<svg class="platform-mini-badge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><polygon points="10 9.5 15.5 12 10 14.5 10 9.5" fill="currentColor" stroke="none"/></svg>`,
    };

    function renderPlaylistTrackItems(tracks, showThumb) {
      if (tracks.length === 0) {
        return `<li class="yt-track-empty">一致する曲が見つかりませんでした。</li>`;
      }
      return tracks
        .map((tr) => {
          const thumbHtml =
            showThumb && tr.thumb
              ? `
                <div class="yt-track-thumb-wrap">
                  <img
                    class="yt-track-thumb"
                    src="${escapeHtml(tr.thumb)}"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <span class="yt-play-overlay" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="currentColor"><polygon points="8 5 19 12 8 19 8 5"/></svg>
                  </span>
                </div>
              `
              : "";
          return `
            <li class="yt-track-item">
              <a class="yt-track-link" href="${escapeHtml(tr.url)}" target="_blank" rel="noopener noreferrer">
                <span class="yt-track-num">${String(tr._num).padStart(2, "0")}</span>
                ${thumbHtml}
                <div class="yt-track-meta">
                  <span class="yt-track-title">${escapeHtml(tr.title)}</span>
                  <span class="yt-track-author">${escapeHtml(tr.author || "")}</span>
                </div>
                <span class="track-eq-mini" aria-hidden="true"><span></span><span></span><span></span></span>
                ${showThumb ? "" : ICONS.arrowUpRight}
              </a>
            </li>
          `;
        })
        .join("");
    }

    function mountMusicPlaylists() {
      if (
        musicPlaylistsMounted ||
        !playlistsGrid ||
        !Array.isArray(site.spotifyPlaylists) ||
        site.spotifyPlaylists.length === 0
      ) {
        return;
      }
      musicPlaylistsMounted = true;
      const tracksStore = [];

      const embedsHtml = site.spotifyPlaylists
        .map((pl) => {
          const rawUrl = String(pl.url || "");
          const spotifyMatch = rawUrl.match(/open\.spotify\.com\/(playlist|album|track)\/([a-zA-Z0-9]+)/);
          if (spotifyMatch) {
            const title = pl.title || "Spotify Playlist";
            const indexedTracks = (Array.isArray(pl.tracks) ? pl.tracks : []).map((tr, idx) => ({
              ...tr,
              _num: idx + 1,
              _hay: normalizeSearchText(`${tr.title || ""} ${tr.author || ""}`),
            }));
            const storeIdx = tracksStore.length;
            tracksStore.push({ tracks: indexedTracks, showThumb: false, service: "Spotify" });
            const coverHtml = pl.cover
              ? `<a class="spotify-cover-link" href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer"><img class="spotify-cover-img" src="${escapeHtml(pl.cover)}" alt="${escapeHtml(title)} カバー" loading="lazy" decoding="async" /></a>`
              : "";
            const bannerStyle = pl.cover
              ? ` style="--pl-cover:url('${escapeHtml(pl.cover.replace(/'/g, "%27"))}')"`
              : "";
            return `
              <article class="surface-elevated spotify-card" data-pl-store="${storeIdx}">
                <div class="spotify-card-banner${pl.cover ? " has-cover-glow" : ""}"${bannerStyle}>
                  ${coverHtml}
                  <div class="spotify-banner-meta">
                    <span class="spotify-card-title-row">
                      ${MUSIC_BADGE_ICONS.spotify}
                      <h3 class="spotify-card-title">${escapeHtml(title)}</h3>
                    </span>
                    <span class="metric-label" data-pl-count="${storeIdx}">${indexedTracks.length} 曲 · Spotify</span>
                    <a class="button-secondary button-compact spotify-open-btn" href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer">
                      <span>Spotify で聴く</span>
                      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M7 17 17 7" />
                        <path d="M7 7h10v10" />
                      </svg>
                    </a>
                  </div>
                </div>
                <label class="search-wrap yt-search-wrap">
                  <span class="sr-only">${escapeHtml(title)} 内を検索</span>
                  <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                  <input
                    type="search"
                    id="pl-search-${storeIdx}"
                    name="pl-search-${storeIdx}"
                    class="input-field yt-search-input"
                    data-pl-search="${storeIdx}"
                    placeholder="曲名・アーティストで検索 (${indexedTracks.length} 曲)"
                    autocomplete="off"
                  />
                </label>
                <ol class="yt-track-list spotify-track-list" data-pl-list="${storeIdx}">
                  ${renderPlaylistTrackItems(indexedTracks, false)}
                </ol>
              </article>
            `;
          }
          const ytListMatch = rawUrl.match(/(?:youtube\.com|youtu\.be)\/.*[?&]list=([a-zA-Z0-9_-]+)/);
          if (ytListMatch) {
            const title = pl.title || "YouTube Playlist";
            const indexedTracks = (Array.isArray(pl.tracks) ? pl.tracks : []).map((tr, idx) => ({
              ...tr,
              _num: idx + 1,
              _hay: normalizeSearchText(`${tr.title || ""} ${tr.author || ""}`),
            }));
            if (indexedTracks.length > 0) {
              const storeIdx = tracksStore.length;
              tracksStore.push({ tracks: indexedTracks, showThumb: true, service: "YouTube" });
              return `
                <article class="surface-elevated spotify-card youtube-card" data-pl-store="${storeIdx}">
                  <div class="spotify-card-head">
                    <div class="yt-card-title-wrap">
                      <span class="spotify-card-title-row">
                        ${MUSIC_BADGE_ICONS.youtube}
                        <h3 class="spotify-card-title">${escapeHtml(title)}</h3>
                      </span>
                      <span class="metric-label" data-pl-count="${storeIdx}">${indexedTracks.length} 曲 · YouTube</span>
                    </div>
                    <a class="film-ext-link" href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer">YouTube で再生 ↗</a>
                  </div>
                  <label class="search-wrap yt-search-wrap">
                    <span class="sr-only">${escapeHtml(title)} 内を検索</span>
                    <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.5-3.5" />
                    </svg>
                    <input
                      type="search"
                      id="pl-search-${storeIdx}"
                      name="pl-search-${storeIdx}"
                      class="input-field yt-search-input"
                      data-pl-search="${storeIdx}"
                      placeholder="曲名・アーティストで検索 (${indexedTracks.length} 曲)"
                      autocomplete="off"
                    />
                  </label>
                  <ol class="yt-track-list" data-pl-list="${storeIdx}">
                    ${renderPlaylistTrackItems(indexedTracks, true)}
                  </ol>
                </article>
              `;
            }
          }
          return "";
        })
        .filter(Boolean)
        .join("");

      if (embedsHtml) {
        playlistsGrid.innerHTML = embedsHtml;
        playlistsGrid.querySelectorAll("[data-pl-search]").forEach((input) => {
          const idx = Number(input.getAttribute("data-pl-search"));
          const listEl = playlistsGrid.querySelector(`[data-pl-list="${idx}"]`);
          const countEl = playlistsGrid.querySelector(`[data-pl-count="${idx}"]`);
          const entry = tracksStore[idx];
          if (!entry) return;
          const allTracks = entry.tracks;
          const onFilter = () => {
            const tokens = normalizeSearchText(input.value).trim().split(/\s+/).filter(Boolean);
            const filtered = tokens.length
              ? allTracks.filter((tr) => tokens.every((t) => tr._hay.includes(t)))
              : allTracks;
            if (listEl) listEl.innerHTML = renderPlaylistTrackItems(filtered, entry.showThumb);
            if (countEl) {
              countEl.textContent = tokens.length
                ? `${filtered.length} / ${allTracks.length} 曲 · ${entry.service}`
                : `${allTracks.length} 曲 · ${entry.service}`;
            }
          };
          input.addEventListener("input", onFilter);
          input.addEventListener("search", onFilter);
        });
      }
    }

    if (playlistsGrid && (!musicTabPanel || !musicTabPanel.hidden)) {
      mountMusicPlaylists();
    }
    if (footerCopyEl) {
      footerCopyEl.textContent = site.syncedAt
        ? `${site.copyright} · Last synced ${site.syncedAt}`
        : site.copyright;
    }

    // Supporting Pane / Dedicated Links Page
    const platformList = document.getElementById("platform-list");
    if (platformList) {
      const isGridLinks = platformList.classList.contains("platform-list-grid");
      const qrModal = document.getElementById("links-qr-modal");
      const hasQrModal = Boolean(qrModal);
      const vrchatShotCount = screenshots.filter((s) => s.game === "VRChat").length;
      const platformLiveCounts = {
        github: (allWorks.length || works.length) > 0 ? `${allWorks.length || works.length} repos` : "",
        note: notes.length > 0 ? `${notes.length} articles` : "",
        letterboxd: films.length > 0 ? `${films.length} films` : "",
        vrchat: vrchatShotCount > 0 ? `${vrchatShotCount} shots` : "",
      };

      // #9 Reusable Floating Toast Notification
      let copyToastTimer = null;
      function showCopyToast(message) {
        let toast = document.getElementById("copy-toast");
        if (!toast) {
          toast = document.createElement("div");
          toast.id = "copy-toast";
          toast.className = "copy-toast";
          toast.setAttribute("role", "status");
          toast.setAttribute("aria-live", "polite");
          document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add("is-visible");
        if (copyToastTimer) clearTimeout(copyToastTimer);
        copyToastTimer = setTimeout(() => {
          toast.classList.remove("is-visible");
          copyToastTimer = null;
        }, 1800);
      }

      platformList.innerHTML = platforms
        .map((p) => {
          const icon = ICONS[p.id] || ICONS.note;
          const liveBadge = platformLiveCounts[p.id]
            ? `<span class="platform-live-badge">${escapeHtml(platformLiveCounts[p.id])}</span>`
            : "";
          if (isGridLinks) {
            return `
              <article class="platform-item platform-item-card" data-platform-id="${escapeHtml(p.id)}">
                <a class="platform-card-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
                  <span class="platform-icon-wrap">${icon}</span>
                  <div class="platform-meta">
                    <div class="platform-head">
                      <span class="platform-name">${escapeHtml(p.name)}</span>
                      ${liveBadge}
                    </div>
                    <span class="platform-handle">${escapeHtml(p.handle)}</span>
                    <p class="platform-desc">${escapeHtml(p.description)}</p>
                  </div>
                </a>
                <div class="platform-card-actions">
                  ${
                    hasQrModal
                      ? `<button
                    type="button"
                    class="platform-copy-btn"
                    data-qr-url="${escapeHtml(p.url)}"
                    data-qr-title="${escapeHtml(p.name)} (${escapeHtml(p.handle)})"
                    aria-label="${escapeHtml(p.name)} の QR コードを表示"
                    title="QR コードを表示"
                  >
                    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2" />
                    </svg>
                  </button>`
                      : ""
                  }
                  <button
                    type="button"
                    class="platform-copy-btn"
                    data-copy-handle="${escapeHtml(p.handle)}"
                    aria-label="${escapeHtml(p.name)} のハンドル ${escapeHtml(p.handle)} をコピー"
                    title="ハンドルをコピー (${escapeHtml(p.handle)})"
                  >
                    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                  </button>
                </div>
              </article>
            `;
          }
          return `
            <a class="platform-item" data-platform-id="${escapeHtml(p.id)}" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
              <span class="platform-icon-wrap">${icon}</span>
              <div class="platform-meta">
                <div class="platform-head">
                  <span class="platform-name">${escapeHtml(p.name)}</span>
                  <span class="platform-handle">${escapeHtml(p.handle)}</span>
                </div>
                <p class="platform-desc">${escapeHtml(p.description)}</p>
              </div>
            </a>
          `;
        })
        .join("");

      if (isGridLinks) {
        platformList.addEventListener("click", async (e) => {
          const btn = e.target.closest("[data-copy-handle]");
          if (!btn) return;
          const handle = btn.getAttribute("data-copy-handle");
          if (!handle) return;
          try {
            await copyTextWithFallback(handle);
            btn.classList.add("is-copied");
            btn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
            showCopyToast(`「${handle}」をコピーしました`);
            setTimeout(() => {
              btn.classList.remove("is-copied");
              btn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
            }, 1400);
          } catch {
            // Clipboard unavailable
          }
        });
      }

      // #5 Offline Pure-JS QR Code Modal (ISO/IEC 18004 Byte Mode, EC Level L, Version 3/4/5)
      const qrTitleEl = document.getElementById("links-qr-title");
      const qrCloseBtn = document.getElementById("links-qr-close");
      const qrSvgHost = document.getElementById("links-qr-svg");
      const qrUrlEl = document.getElementById("links-qr-url");
      const qrCopyBtn = document.getElementById("links-qr-copy");

      if (qrModal && qrSvgHost) {
        function generateQrSvg(text) {
          const bytes = Array.from(new TextEncoder().encode(text));
          // Version 3-L (<=53B), Version 4-L (<=78B), Version 5-L (<=106B, 108 data + 26 EC)
          let ver = 3;
          let dataCap = 55;
          let ecLen = 15;
          let alignCenter = 22;
          if (bytes.length > 78) {
            ver = 5;
            dataCap = 108;
            ecLen = 26;
            alignCenter = 30;
          } else if (bytes.length > 53) {
            ver = 4;
            dataCap = 80;
            ecLen = 20;
            alignCenter = 26;
          }
          const size = ver * 4 + 17;

          // Build bit stream: Mode 0100 (Byte), 8-bit length, payload, terminator, pad bytes
          const bits = [];
          const pushBits = (val, len) => {
            for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
          };
          pushBits(0b0100, 4);
          pushBits(bytes.length, 8);
          bytes.forEach((b) => pushBits(b, 8));
          const maxBits = dataCap * 8;
          for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
          while (bits.length % 8 !== 0) bits.push(0);
          const dataBytes = [];
          for (let i = 0; i < bits.length; i += 8) {
            let v = 0;
            for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
            dataBytes.push(v);
          }
          const padCycle = [0xec, 0x11];
          for (let i = 0; dataBytes.length < dataCap; i++) {
            dataBytes.push(padCycle[i % 2]);
          }

          // GF(256) with primitive polynomial 0x11d
          const gfExp = new Uint8Array(512);
          const gfLog = new Uint8Array(256);
          let x = 1;
          for (let i = 0; i < 255; i++) {
            gfExp[i] = x;
            gfLog[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11d;
          }
          for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
          const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : gfExp[gfLog[a] + gfLog[b]]);

          let gen = [1];
          for (let i = 0; i < ecLen; i++) {
            const next = new Array(gen.length + 1).fill(0);
            for (let j = 0; j < gen.length; j++) {
              next[j] ^= gen[j];
              next[j + 1] ^= gfMul(gen[j], gfExp[i]);
            }
            gen = next;
          }
          const ec = new Array(ecLen).fill(0);
          for (const d of dataBytes) {
            const factor = d ^ ec.shift();
            ec.push(0);
            for (let i = 0; i < ecLen; i++) {
              ec[i] ^= gfMul(gen[i + 1], factor);
            }
          }
          const codewords = [...dataBytes, ...ec];

          // Matrix setup
          const mat = Array.from({ length: size }, () => new Int8Array(size));
          const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
          const setFunc = (r, c, dark) => {
            if (r < 0 || c < 0 || r >= size || c >= size) return;
            mat[r][c] = dark ? 1 : 0;
            isFunc[r][c] = 1;
          };
          const drawFinder = (r0, c0) => {
            for (let dr = -1; dr <= 7; dr++) {
              for (let dc = -1; dc <= 7; dc++) {
                const r = r0 + dr;
                const c = c0 + dc;
                if (r < 0 || c < 0 || r >= size || c >= size) continue;
                const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                const dark =
                  inOuter &&
                  (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
                setFunc(r, c, dark);
              }
            }
          };
          drawFinder(0, 0);
          drawFinder(0, size - 7);
          drawFinder(size - 7, 0);

          // Alignment pattern
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
              setFunc(alignCenter + dr, alignCenter + dc, dark);
            }
          }
          // Timing patterns
          for (let i = 8; i < size - 8; i++) {
            setFunc(6, i, i % 2 === 0);
            setFunc(i, 6, i % 2 === 0);
          }
          // Dark module & reserve format info
          setFunc(size - 8, 8, true);
          for (let i = 0; i < 9; i++) {
            if (!isFunc[8][i]) setFunc(8, i, false);
            if (!isFunc[i][8]) setFunc(i, 8, false);
          }
          for (let i = 0; i < 8; i++) {
            setFunc(8, size - 1 - i, false);
            setFunc(size - 1 - i, 8, false);
          }

          // Place data bits (mask 0: (r + c) % 2 === 0)
          const allBits = [];
          codewords.forEach((b) => {
            for (let i = 7; i >= 0; i--) allBits.push((b >> i) & 1);
          });
          let bitIdx = 0;
          let up = true;
          for (let right = size - 1; right >= 1; right -= 2) {
            if (right === 6) right = 5;
            for (let step = 0; step < size; step++) {
              const r = up ? size - 1 - step : step;
              for (let dx = 0; dx < 2; dx++) {
                const c = right - dx;
                if (isFunc[r][c]) continue;
                const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
                const masked = (r + c) % 2 === 0 ? bit ^ 1 : bit;
                mat[r][c] = masked;
              }
            }
            up = !up;
          }

          // Format info for EC Level L (01) + Mask 0 (000) -> 01000 -> BCH -> XOR 101010000010010 = 0x77c4
          const fmt = 0x77c4;
          const fmtCoords1 = [
            [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
            [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
          ];
          const fmtCoords2 = [
            [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8],
            [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1],
          ];
          for (let i = 0; i < 15; i++) {
            const bit = (fmt >> (14 - i)) & 1;
            const [r1, c1] = fmtCoords1[i];
            const [r2, c2] = fmtCoords2[i];
            mat[r1][c1] = bit;
            mat[r2][c2] = bit;
          }

          const quiet = 3;
          const total = size + quiet * 2;
          let pathD = "";
          for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
              if (mat[r][c]) {
                pathD += `M${c + quiet},${r + quiet}h1v1h-1z`;
              }
            }
          }
          return `<svg viewBox="0 0 ${total} ${total}" width="212" height="212" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${pathD}" fill="#08080a"/></svg>`;
        }

        const defaultShareUrl = "https://son1do.github.io/Acuerdo/links.html";
        let activeQrUrl = defaultShareUrl;

        const openQr = (url = defaultShareUrl, title = "Links QR Code") => {
          activeQrUrl = url;
          if (qrTitleEl) qrTitleEl.textContent = title;
          if (qrUrlEl) qrUrlEl.textContent = url;
          qrSvgHost.innerHTML = generateQrSvg(url);
          qrModal.hidden = false;
          requestAnimationFrame(() => qrModal.classList.add("is-open"));
          if (qrCloseBtn) qrCloseBtn.focus();
        };
        const closeQr = () => {
          qrModal.classList.remove("is-open");
          setTimeout(() => {
            qrModal.hidden = true;
          }, 180);
        };

        if (isGridLinks) {
          platformList.addEventListener("click", (e) => {
            const qrBtn = e.target.closest("[data-qr-url]");
            if (!qrBtn) return;
            const url = qrBtn.getAttribute("data-qr-url");
            const title = qrBtn.getAttribute("data-qr-title") || "QR Code";
            if (url) openQr(url, title);
          });
        }
        if (qrCloseBtn) qrCloseBtn.addEventListener("click", closeQr);
        qrModal.addEventListener("click", (e) => {
          if (e.target === qrModal) closeQr();
        });
        window.addEventListener("keydown", (e) => {
          if (e.key === "Escape" && !qrModal.hidden) closeQr();
        });
        if (qrCopyBtn) {
          qrCopyBtn.addEventListener("click", async () => {
            try {
              await copyTextWithFallback(activeQrUrl);
              showCopyToast("URL をコピーしました");
            } catch {
              // Ignore clipboard error
            }
          });
        }
      }
    }

    // #14 Recent Activity Feed (Latest 5 across Works / Note / Films / Gallery)
    const recentActivityList = document.getElementById("recent-activity-list");
    if (recentActivityList) {
      const activityItems = [];
      (allWorks.length > 0 ? allWorks : works).forEach((w) => {
        if (w.updatedAt) {
          activityItems.push({
            kind: "Work",
            title: w.title,
            date: w.updatedAt,
            url: w.url,
            external: true,
          });
        }
      });
      notes.forEach((n) => {
        if (n.date) {
          activityItems.push({
            kind: "Note",
            title: n.title,
            date: n.date,
            url: n.url,
            external: true,
          });
        }
      });
      films.forEach((f) => {
        if (f.watchedDate) {
          activityItems.push({
            kind: "Film",
            title: f.titleJa || f.title,
            date: f.watchedDate,
            url: f.url,
            external: true,
          });
        }
      });
      const latestShot = [...screenshots, ...photos]
        .filter((s) => s.date)
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
      if (latestShot) {
        activityItems.push({
          kind: "Gallery",
          title: `${latestShot.game || "Photo"} スクリーンショット更新`,
          date: latestShot.date,
          url: "./gallery.html",
          external: false,
        });
      }

      const latestArt = [...art]
        .filter((a) => a.date)
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
      if (latestArt) {
        activityItems.push({
          kind: "Art",
          title: latestArt.title || "イラストを追加",
          date: latestArt.date,
          url: "./gallery.html?tab=art",
          external: false,
        });
      }

      activityItems.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      let currentActivityKind = "all";
      const activityFilterBtns = document.querySelectorAll("[data-activity-filter]");

      function renderRecentActivity() {
        const filtered =
          currentActivityKind === "all"
            ? activityItems
            : activityItems.filter((item) => item.kind === currentActivityKind);
        recentActivityList.innerHTML = filtered
          .slice(0, 5)
          .map((item) => {
            const extAttrs = item.external ? ' target="_blank" rel="noopener noreferrer"' : "";
            const dotClass = `activity-dot activity-dot-${item.kind.toLowerCase()}`;
            return `
              <li class="activity-item">
                <a class="activity-link" href="${escapeHtml(item.url)}"${extAttrs}>
                  <div class="activity-top">
                    <span class="activity-kind"><span class="${dotClass}" aria-hidden="true"></span>${escapeHtml(item.kind)}</span>
                    <time class="activity-date">${escapeHtml(item.date)}</time>
                  </div>
                  <span class="activity-title">${escapeHtml(item.title)}</span>
                </a>
              </li>
            `;
          })
          .join("");
      }

      activityFilterBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const next = btn.getAttribute("data-activity-filter") || "all";
          if (next === currentActivityKind) return;
          currentActivityKind = next;
          activityFilterBtns.forEach((b) => {
            const active = b === btn;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-pressed", active ? "true" : "false");
          });
          renderRecentActivity();
        });
      });

      renderRecentActivity();
    }

    const tabCountWorks = document.getElementById("tab-count-works");
    const tabCountNotes = document.getElementById("tab-count-notes");
    const tabCountFilms = document.getElementById("tab-count-films");
    const tabCountMusic = document.getElementById("tab-count-music");
    const tabCountGallery = document.getElementById("tab-count-gallery");
    const tabCountLinks = document.getElementById("tab-count-links");
    if (tabCountWorks) tabCountWorks.textContent = String(works.length);
    if (tabCountNotes) tabCountNotes.textContent = String(notes.length);
    if (tabCountFilms) tabCountFilms.textContent = String(films.length);
    if (tabCountMusic) tabCountMusic.textContent = String((site.spotifyPlaylists || []).length);
    if (tabCountGallery) tabCountGallery.textContent = String(screenshots.length + photos.length + art.length);
    if (tabCountLinks) tabCountLinks.textContent = String(platforms.length);

    // Content Tabs (Works / Note / Films / Music / Gallery / Links) + Hash Sync + Sliding Indicator (#21, #22)
    const TAB_KEYS = ["works", "notes", "films", "music", "gallery", "links"];
    const contentTabBar = document.querySelector(".content-tab-bar");
    const contentTabs = Array.from(document.querySelectorAll("[data-content-tab]"));
    const contentPanels = Array.from(document.querySelectorAll("[data-content-panel]"));
    const updateContentIndicator = attachTabIndicator(contentTabBar, ".content-tab");

    if (contentTabs.length > 0 && contentPanels.length > 0) {
      function activateContentTab(tabKey, shouldScroll) {
        if (!TAB_KEYS.includes(tabKey)) return;
        contentTabs.forEach((btn) => {
          const active = btn.getAttribute("data-content-tab") === tabKey;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-selected", active ? "true" : "false");
        });
        contentPanels.forEach((panel) => {
          const active = panel.getAttribute("data-content-panel") === tabKey;
          panel.hidden = !active;
          if (active) {
            panel.classList.remove("is-pending", "is-entering");
            void panel.offsetWidth;
            panel.classList.add("is-entering");
          }
        });
        if (tabKey === "music") {
          mountMusicPlaylists();
        }
        updateContentIndicator();
        if (shouldScroll) {
          const tabsRoot = document.getElementById("content-tabs");
          if (tabsRoot) {
            tabsRoot.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      }

      contentTabs.forEach((btn, idx) => {
        btn.addEventListener("click", () => {
          const key = btn.getAttribute("data-content-tab");
          activateContentTab(key, false);
        });
        btn.addEventListener("keydown", (e) => {
          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
          e.preventDefault();
          const delta = e.key === "ArrowRight" ? 1 : -1;
          const nextBtn = contentTabs[(idx + delta + contentTabs.length) % contentTabs.length];
          nextBtn.focus();
          activateContentTab(nextBtn.getAttribute("data-content-tab"), false);
        });
      });

      // Intercept #works / #notes / #films / #music / #gallery / #links anchor clicks on the page
      document
        .querySelectorAll('a[href="#works"], a[href="#notes"], a[href="#films"], a[href="#music"], a[href="#gallery"], a[href="#links"]')
        .forEach((link) => {
          link.addEventListener("click", (e) => {
            const key = link.getAttribute("href").slice(1);
            e.preventDefault();
            history.replaceState(null, "", `#${key}`);
            activateContentTab(key, true);
          });
        });

      // Sync initial hash or hashchange
      const syncFromHash = (scroll) => {
        const key = window.location.hash.replace(/^#/, "");
        if (TAB_KEYS.includes(key)) {
          activateContentTab(key, false);
          if (scroll) {
            requestAnimationFrame(() => {
              const tabsRoot = document.getElementById("content-tabs");
              if (tabsRoot) {
                tabsRoot.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            });
          }
        }
      };
      syncFromHash(true);
      window.addEventListener("hashchange", () => syncFromHash(true));
    }

    // Works Feed Grid (#15 live stars & updatedAt, #6 search & sort, #8 homepage link)
    const worksSection = document.getElementById("works");
    const worksMode = worksSection ? worksSection.getAttribute("data-works-mode") || "pinned" : "pinned";
    const worksSource = worksMode === "all" && allWorks.length > 0 ? allWorks : works;
    const worksGrid = document.getElementById("works-grid");
    const worksEmpty = document.getElementById("works-empty");
    const worksCount = document.getElementById("works-count");
    const worksLangWrap = document.getElementById("works-lang-wrap");
    const worksLangFilter = document.getElementById("works-lang-filter");
    const worksSearch = document.getElementById("works-search");
    const worksSort = document.getElementById("works-sort");
    const worksPageLinkLabel = document.getElementById("works-page-link-label");

    const LANG_COLORS = {
      TypeScript: "#3178c6",
      JavaScript: "#f1e05a",
      Python: "#3572a5",
      PowerShell: "#5391fe",
      "C#": "#4ec968",
      Batchfile: "#c1f12e",
      HTML: "#e34c26",
      CSS: "#663399",
    };

    function getLangDot(work) {
      const lang = work.language || (work.stack || "").split("·")[0].trim();
      const color = LANG_COLORS[lang];
      return color
        ? `<span class="lang-dot" style="background-color:${color}" aria-hidden="true"></span>`
        : "";
    }

    if (worksPageLinkLabel && allWorks.length > 0) {
      worksPageLinkLabel.textContent = `すべてのリポジトリを見る (${allWorks.length})`;
    }

    let currentWorkLang = "all";
    let currentWorkQuery = "";
    let currentWorkSort = "updated";

    function renderWorks() {
      if (!worksGrid) return;
      let list = [...worksSource];

      if (currentWorkLang && currentWorkLang !== "all") {
        list = list.filter((w) => (w.language || "Other") === currentWorkLang);
      }

      if (currentWorkQuery) {
        const q = currentWorkQuery.toLowerCase();
        list = list.filter(
          (w) =>
            (w.title || "").toLowerCase().includes(q) ||
            (w.description || "").toLowerCase().includes(q) ||
            (w.stack || "").toLowerCase().includes(q) ||
            (Array.isArray(w.topics) && w.topics.some((t) => String(t).toLowerCase().includes(q)))
        );
      }

      if (worksMode === "all") {
        if (currentWorkSort === "pinned") {
          list.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
        } else if (currentWorkSort === "created") {
          list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
        } else if (currentWorkSort === "name") {
          list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
        } else {
          list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
        }
      }

      if (worksCount) {
        worksCount.textContent = `${list.length} リポジトリ`;
      }

      if (worksEmpty) {
        worksEmpty.hidden = list.length > 0;
      }

      const isActiveWithinDays = (dateStr, days = 7) => {
        const m = String(dateStr || "").match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
        if (!m) return false;
        const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        const diff = (Date.now() - ms) / (1000 * 60 * 60 * 24);
        return diff >= -1 && diff <= days;
      };

      worksGrid.innerHTML = list
        .map((w) => {
          const statsParts = [];
          if (w.releaseTag) {
            const relHref = w.releaseUrl || `${w.url}/releases/latest`;
            statsParts.push(
              `<a class="work-release-badge" href="${escapeHtml(relHref)}" target="_blank" rel="noopener noreferrer" title="最新リリースを開く">${escapeHtml(w.releaseTag)}</a>`
            );
          }
          if (w.homepage) {
            statsParts.push(
              `<a class="work-live-link" href="${escapeHtml(w.homepage)}" target="_blank" rel="noopener noreferrer">Live ↗</a>`
            );
          }
          if (typeof w.stars === "number" && w.stars > 0) {
            statsParts.push(`<span class="work-star">★ ${w.stars}</span>`);
          }
          const dateParts = [];
          if (w.createdAt) {
            dateParts.push(
              `<span class="work-date-item"><span class="work-date-label">Created</span>${escapeHtml(w.createdAt)}</span>`
            );
          }
          if (w.updatedAt) {
            dateParts.push(
              `<span class="work-date-item"><span class="work-date-label">Updated</span>${escapeHtml(w.updatedAt)}</span>`
            );
          }
          if (dateParts.length > 0) {
            statsParts.push(`<span class="work-dates">${dateParts.join("")}</span>`);
          }
          const statsHtml = statsParts.length
            ? `<div class="work-stats">${statsParts.join("")}</div>`
            : "";
          const isPinnedAll = worksMode === "all" && Boolean(w.pinned);
          const isActiveNow = isActiveWithinDays(w.updatedAt, 7);
          const pinBadge = isPinnedAll
            ? `<span class="work-pin-badge">PINNED</span>`
            : "";
          const activeBadge = isActiveNow
            ? `<span class="work-active-badge" title="直近7日以内に更新"><span class="work-active-dot" aria-hidden="true"></span>Active</span>`
            : "";
          const topicsHtml =
            Array.isArray(w.topics) && w.topics.length > 0
              ? `<div class="work-topics">${w.topics
                  .slice(0, 4)
                  .map(
                    (t) =>
                      `<button type="button" class="work-topic-chip" data-work-topic="${escapeHtml(t)}">#${escapeHtml(t)}</button>`
                  )
                  .join("")}</div>`
              : "";
          const langDot = getLangDot(w);
          const hasNestedInteractive = Boolean(w.homepage || w.releaseTag || topicsHtml);

          if (hasNestedInteractive) {
            return `
              <article class="work-card${isPinnedAll ? " is-pinned-work" : ""}">
                <div class="work-card-main">
                  <div class="work-card-top">
                    <div class="work-meta-group">
                      <span class="work-meta">${escapeHtml(w.category)}</span>
                      ${pinBadge}
                      ${activeBadge}
                    </div>
                    <a class="work-ext-arrow" href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(w.title)} を GitHub で開く">${ICONS.arrowUpRight}</a>
                  </div>
                  <h3 class="work-title">
                    <a class="film-title-link" href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(w.title)}</a>
                  </h3>
                  <p class="work-desc">${escapeHtml(w.description)}</p>
                  ${topicsHtml}
                </div>
                <div class="work-footer">
                  <p class="work-stack">${langDot}<span>${escapeHtml(w.stack)}</span></p>
                  ${statsHtml}
                </div>
              </article>
            `;
          }

          return `
            <a class="work-card${isPinnedAll ? " is-pinned-work" : ""}" href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer">
              <div class="work-card-main">
                <div class="work-card-top">
                  <div class="work-meta-group">
                    <span class="work-meta">${escapeHtml(w.category)}</span>
                    ${pinBadge}
                    ${activeBadge}
                  </div>
                  ${ICONS.arrowUpRight}
                </div>
                <h3 class="work-title">${escapeHtml(w.title)}</h3>
                <p class="work-desc">${escapeHtml(w.description)}</p>
              </div>
              <div class="work-footer">
                <p class="work-stack">${langDot}<span>${escapeHtml(w.stack)}</span></p>
                ${statsHtml}
              </div>
            </a>
          `;
        })
        .join("");
    }

    const worksLangBar = document.getElementById("works-lang-bar");

    function renderWorksLangBar() {
      if (worksMode !== "all" || !worksLangBar || worksSource.length === 0) return;
      const counts = new Map();
      worksSource.forEach((w) => {
        const lang = w.language || "Other";
        counts.set(lang, (counts.get(lang) || 0) + 1);
      });
      const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
      if (entries.length < 2) {
        worksLangBar.hidden = true;
        return;
      }
      const total = worksSource.length;
      worksLangBar.hidden = false;
      worksLangBar.innerHTML = `
        <div class="works-lang-track">
          ${entries
            .map(([lang, cnt]) => {
              const pct = ((cnt / total) * 100).toFixed(2);
              const pctRound = Math.round((cnt / total) * 100);
              const color = LANG_COLORS[lang] || "#8a8a96";
              const active = currentWorkLang === lang;
              return `<button type="button" class="works-lang-segment${active ? " is-active" : ""}" data-lang-pick="${escapeHtml(lang)}" data-lang-tip="${escapeHtml(lang)} · ${cnt} 件 (${pctRound}%)" style="width:${pct}%;background-color:${color}" aria-label="${escapeHtml(lang)} (${cnt} 件・${pctRound}%) で絞り込み"></button>`;
            })
            .join("")}
        </div>
        <div class="works-lang-legend">
          ${entries
            .map(([lang, cnt]) => {
              const pct = Math.round((cnt / total) * 100);
              const color = LANG_COLORS[lang] || "#8a8a96";
              const active = currentWorkLang === lang;
              return `
                <button type="button" class="works-lang-chip${active ? " is-active" : ""}" data-lang-pick="${escapeHtml(lang)}" aria-pressed="${active ? "true" : "false"}">
                  <span class="lang-dot" style="background-color:${color}" aria-hidden="true"></span>
                  <span>${escapeHtml(lang)}</span>
                  <span class="works-lang-pct">${pct}%</span>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
    }

    function syncWorksQuery() {
      if (worksMode !== "all") return;
      syncQueryParams({
        q: currentWorkQuery || null,
        lang: currentWorkLang !== "all" ? currentWorkLang : null,
        sort: currentWorkSort !== "updated" ? currentWorkSort : null,
      });
    }

    if (worksMode === "all" && worksLangFilter && worksLangWrap) {
      const langs = Array.from(
        new Set(worksSource.map((w) => w.language || "Other").filter(Boolean))
      );
      if (langs.length > 1) {
        worksLangWrap.hidden = false;
        worksLangFilter.innerHTML = [
          `<option value="all">すべての言語 (${worksSource.length})</option>`,
          ...langs.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`),
        ].join("");
        const wp = new URLSearchParams(window.location.search);
        const langParam = wp.get("lang");
        if (langParam && langs.includes(langParam)) {
          currentWorkLang = langParam;
          worksLangFilter.value = langParam;
        }
        worksLangFilter.addEventListener("change", (e) => {
          currentWorkLang = e.target.value;
          syncWorksQuery();
          renderWorks();
          renderWorksLangBar();
        });
      }
    }

    if (worksMode === "all") {
      const wp = new URLSearchParams(window.location.search);
      const qParam = (wp.get("q") || "").trim();
      const sortParam = wp.get("sort");
      if (qParam && worksSearch) {
        currentWorkQuery = qParam;
        worksSearch.value = qParam;
      }
      if (sortParam && ["updated", "created", "pinned", "name"].includes(sortParam) && worksSort) {
        currentWorkSort = sortParam;
        worksSort.value = sortParam;
      }

      if (worksGrid) {
        worksGrid.addEventListener("click", (e) => {
          const topicBtn = e.target.closest("[data-work-topic]");
          if (!topicBtn) return;
          const topic = topicBtn.getAttribute("data-work-topic") || "";
          if (!topic) return;
          currentWorkQuery = currentWorkQuery.toLowerCase() === topic.toLowerCase() ? "" : topic;
          if (worksSearch) worksSearch.value = currentWorkQuery;
          syncWorksQuery();
          renderWorks();
        });
      }
    }

    if (worksLangBar) {
      worksLangBar.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-lang-pick]");
        if (!btn) return;
        const picked = btn.getAttribute("data-lang-pick");
        if (!picked) return;
        currentWorkLang = currentWorkLang === picked ? "all" : picked;
        if (worksLangFilter) worksLangFilter.value = currentWorkLang;
        syncWorksQuery();
        renderWorks();
        renderWorksLangBar();
      });
    }

    if (worksSearch) {
      const handleWorksSearch = (e) => {
        currentWorkQuery = e.target.value.trim();
        syncWorksQuery();
        renderWorks();
      };
      worksSearch.addEventListener("input", handleWorksSearch);
      worksSearch.addEventListener("search", handleWorksSearch);
    }

    if (worksSort) {
      worksSort.addEventListener("change", (e) => {
        currentWorkSort = e.target.value;
        syncWorksQuery();
        renderWorks();
      });
    }

    renderWorks();
    renderWorksLangBar();

    const githubPlatform = platforms.find((p) => p.id === "github");
    const githubProfileLink = document.getElementById("github-profile-link");
    if (githubProfileLink && githubPlatform) {
      githubProfileLink.href = githubPlatform.url;
    }

    // Films Editorial List (#12 inline expand + #29 SVG stars + #7 rating filter & sort + #15 preview/all split)
    const filmsSection = document.getElementById("films");
    const filmsMode = filmsSection ? filmsSection.getAttribute("data-films-mode") || "all" : "all";
    const filmsGrid = document.getElementById("films-grid");
    const filmsCount = document.getElementById("films-count");
    const filmsEmpty = document.getElementById("films-empty");
    const filmsRatingFilter = document.getElementById("films-rating-filter");
    const filmsYearWrap = document.getElementById("films-year-wrap");
    const filmsYearFilter = document.getElementById("films-year-filter");
    const filmsSort = document.getElementById("films-sort");
    const filmsSearch = document.getElementById("films-search");
    const filmsReviewOnlyBtn = document.getElementById("films-review-only");
    const filmsStats = document.getElementById("films-stats");
    const filmsHistogram = document.getElementById("films-histogram");
    const filmsDeckStage = document.getElementById("films-deck-stage");
    const filmsViewBtns = Array.from(document.querySelectorAll("[data-films-view]"));

    let currentFilmMinRating = 0;
    let currentFilmExactBucket = ""; // "5.0" | "4.5" | "4.0" | "3.5" | "3.0" | ""
    let currentFilmYear = "all";
    let currentFilmSort = "watched";
    let currentFilmQuery = "";
    let currentFilmReviewOnly = false;
    let currentFilmsView = "grid";
    let filmsDeckController = null;

    const FILM_RATING_BUCKETS = ["0.5", "1.0", "1.5", "2.0", "2.5", "3.0", "3.5", "4.0", "4.5", "5.0"];

    function getFilmRatingBucket(ratingVal) {
      const n = Number(ratingVal || 0);
      if (!Number.isFinite(n) || n <= 0) return "";
      const snapped = Math.max(0.5, Math.min(5, Math.round(n * 2) / 2));
      return snapped.toFixed(1);
    }

    function syncFilmsFilterControlsUI() {
      if (filmsReviewOnlyBtn) {
        filmsReviewOnlyBtn.classList.toggle("is-active", currentFilmReviewOnly);
        filmsReviewOnlyBtn.setAttribute("aria-pressed", currentFilmReviewOnly ? "true" : "false");
      }
      if (filmsRatingFilter) {
        filmsRatingFilter.value = String(currentFilmMinRating);
      }
      if (filmsYearFilter) {
        filmsYearFilter.value = currentFilmYear;
      }
      if (filmsStats) {
        const topBtn = filmsStats.querySelector('[data-stat-action="top4"]');
        const revBtn = filmsStats.querySelector('[data-stat-action="review"]');
        if (topBtn) {
          const active = currentFilmMinRating === 4 && !currentFilmExactBucket;
          topBtn.classList.toggle("is-active", active);
          topBtn.setAttribute("aria-pressed", active ? "true" : "false");
        }
        if (revBtn) {
          revBtn.classList.toggle("is-active", currentFilmReviewOnly);
          revBtn.setAttribute("aria-pressed", currentFilmReviewOnly ? "true" : "false");
        }
      }
      if (filmsHistogram) {
        filmsHistogram.querySelectorAll("[data-hist-bucket]").forEach((btn) => {
          const active = btn.getAttribute("data-hist-bucket") === currentFilmExactBucket;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-pressed", active ? "true" : "false");
        });
      }
    }

    function renderFilms() {
      if (!filmsGrid) return;
      const queryTokens = normalizeSearchText(currentFilmQuery)
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      let list = films.filter((f) => {
        if (currentFilmReviewOnly && !(f.review && f.review.trim().length > 0)) return false;
        if (currentFilmExactBucket) {
          if (getFilmRatingBucket(f.rating) !== currentFilmExactBucket) return false;
        } else if (Number(f.rating || 0) < currentFilmMinRating) {
          return false;
        }
        if (currentFilmYear !== "all") {
          const y = (f.watchedDate || "").slice(0, 4);
          if (currentFilmYear === "undated") {
            if (y) return false;
          } else if (y !== currentFilmYear) {
            return false;
          }
        }
        if (queryTokens.length > 0) {
          const hay = normalizeSearchText(
            `${f.titleJa || ""} ${f.title || ""} ${f.review || ""} ${f.year || ""}`
          );
          if (!queryTokens.every((tok) => hay.includes(tok))) return false;
        }
        return true;
      });

      if (currentFilmSort === "rating") {
        list.sort(
          (a, b) =>
            Number(b.rating || 0) - Number(a.rating || 0) ||
            (b.watchedDate || "").localeCompare(a.watchedDate || "")
        );
      } else if (currentFilmSort === "year") {
        list.sort(
          (a, b) =>
            Number(b.year || 0) - Number(a.year || 0) ||
            (b.watchedDate || "").localeCompare(a.watchedDate || "")
        );
      } else {
        list.sort(
          (a, b) =>
            (b.watchedDate || "").localeCompare(a.watchedDate || "") ||
            Number(b.rating || 0) - Number(a.rating || 0) ||
            Number(b.year || 0) - Number(a.year || 0) ||
            (a.title || "").localeCompare(b.title || "")
        );
      }

      if (filmsMode === "preview") {
        list = list.slice(0, 4);
      }

      if (filmsCount) {
        filmsCount.textContent = `${list.length} 本`;
      }
      if (filmsEmpty) {
        filmsEmpty.hidden = list.length > 0;
      }

      if (filmsDeckController) {
        filmsDeckController.setFilms(list);
      }

      const showDeck = filmsMode === "all" && currentFilmsView === "deck" && list.length > 0;
      filmsGrid.hidden = showDeck || list.length === 0;
      if (filmsDeckStage) {
        filmsDeckStage.hidden = !showDeck;
      }
      if (showDeck && filmsDeckController) {
        filmsDeckController.activate();
      } else if (filmsDeckController) {
        filmsDeckController.deactivate();
      }

      if (showDeck) {
        return;
      }

      filmsGrid.innerHTML = list
        .map((f, idx) => {
          const primaryTitle = f.titleJa || f.title;
          const yearMarkup = !f.titleJa && f.year
            ? `<span class="film-year">${escapeHtml(f.year)}</span>`
            : "";
          const originalSubtitle = f.titleJa
            ? `<p class="film-original-title">${escapeHtml(f.title)}${f.year ? ` · ${escapeHtml(f.year)}` : ""}</p>`
            : "";
          const hasReview = Boolean(f.review && f.review.trim().length > 0);
          const reviewText = hasReview ? f.review.trim() : "";
          const isLong = reviewText.length > 120;
          const starsMarkup = f.rating
            ? renderStarIcons(f.rating)
            : escapeHtml(f.ratingText || "");
          const posterMarkup = f.poster
            ? `<img
                  class="film-poster"
                  src="${escapeHtml(f.poster)}"
                  alt="${escapeHtml(primaryTitle)} ポスター"
                  loading="lazy"
                  decoding="async"
                />`
            : `<div class="film-poster film-poster-fallback" aria-label="${escapeHtml(primaryTitle)}">
                  <span class="film-poster-fallback-year">${escapeHtml(f.year || "FILM")}</span>
                  <span class="film-poster-fallback-title">${escapeHtml(primaryTitle)}</span>
                </div>`;
          const overlayMeta =
            f.rating || f.year
              ? `<span class="film-poster-overlay" aria-hidden="true">${f.rating ? `★ ${escapeHtml(f.rating)}` : ""}${f.rating && f.year ? " · " : ""}${f.year ? escapeHtml(f.year) : ""}</span>`
              : "";
          return `
            <article class="film-card${hasReview ? "" : " is-compact-film"}">
              <a class="film-poster-link" href="${escapeHtml(f.url)}" target="_blank" rel="noopener noreferrer">
                ${posterMarkup}
                ${overlayMeta}
              </a>
              <div class="film-body">
                <div class="film-top">
                  <span class="film-rating" aria-label="評価 ${escapeHtml(f.rating || f.ratingText || "")}">${starsMarkup}</span>
                  ${f.watchedDate ? `<time class="film-date">${escapeHtml(f.watchedDate)}</time>` : ""}
                </div>
                <h3 class="film-title">
                  <a class="film-title-link" href="${escapeHtml(f.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(primaryTitle)}${yearMarkup}</a>
                </h3>
                ${originalSubtitle}
                ${hasReview ? `<p class="film-review" id="film-review-${idx}">${escapeHtml(reviewText)}</p>` : ""}
                <div class="film-actions">
                  ${
                    isLong
                      ? `<button type="button" class="film-toggle" data-film-toggle="${idx}" aria-expanded="false">全文を読む</button>`
                      : ""
                  }
                  <a class="film-ext-link" href="${escapeHtml(f.url)}" target="_blank" rel="noopener noreferrer">Letterboxd で見る ↗</a>
                </div>
              </div>
            </article>
          `;
        })
        .join("");
    }

    if (filmsMode === "all" && filmsStats && films.length > 0) {
      const rated = films.filter((f) => Number(f.rating || 0) > 0);
      const avgRating =
        rated.length > 0
          ? (rated.reduce((sum, f) => sum + Number(f.rating), 0) / rated.length).toFixed(2)
          : "—";
      const topCount = rated.filter((f) => Number(f.rating) >= 4).length;
      const reviewCount = films.filter((f) => f.review && f.review.trim().length > 0).length;
      filmsStats.hidden = false;
      filmsStats.innerHTML = `
        <button type="button" class="film-stat-item film-stat-btn" data-stat-action="all" title="すべての映画を表示">
          <span class="film-stat-label">視聴ログ</span>
          <strong class="film-stat-value">${films.length} 本</strong>
        </button>
        <div class="film-stat-item">
          <span class="film-stat-label">平均評価</span>
          <strong class="film-stat-value film-stat-value-accent">★ ${avgRating}</strong>
        </div>
        <button type="button" class="film-stat-item film-stat-btn" data-stat-action="top4" aria-pressed="false" title="★4 以上で絞り込み">
          <span class="film-stat-label">★4 以上</span>
          <strong class="film-stat-value">${topCount} 本</strong>
        </button>
        <button type="button" class="film-stat-item film-stat-btn" data-stat-action="review" aria-pressed="false" title="レビュー付きのみで絞り込み">
          <span class="film-stat-label">レビュー付き</span>
          <strong class="film-stat-value">${reviewCount} 本</strong>
        </button>
      `;

      filmsStats.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-stat-action]");
        if (!btn) return;
        const action = btn.getAttribute("data-stat-action");
        if (action === "all") {
          currentFilmMinRating = 0;
          currentFilmExactBucket = "";
          currentFilmReviewOnly = false;
          currentFilmYear = "all";
          currentFilmQuery = "";
          if (filmsSearch) filmsSearch.value = "";
        } else if (action === "top4") {
          currentFilmExactBucket = "";
          currentFilmMinRating = currentFilmMinRating === 4 ? 0 : 4;
        } else if (action === "review") {
          currentFilmReviewOnly = !currentFilmReviewOnly;
        }
        syncFilmsFilterControlsUI();
        syncFilmsQuery();
        renderFilms();
      });
    }

    // #11 Films Rating Distribution Histogram (0.5 - 5.0 half-star steps + #27 share tooltip & grow anim)
    if (filmsMode === "all" && filmsHistogram && films.length > 0) {
      const buckets = FILM_RATING_BUCKETS.map((key) => ({ key, label: key }));
      const counts = Object.fromEntries(buckets.map((b) => [b.key, 0]));
      let totalRated = 0;
      films.forEach((f) => {
        const b = getFilmRatingBucket(f.rating);
        if (b && b in counts) {
          counts[b] += 1;
          totalRated += 1;
        }
      });
      const maxCount = Math.max(1, ...Object.values(counts));
      filmsHistogram.hidden = false;
      filmsHistogram.innerHTML = `
        <div class="films-hist-head">
          <span class="film-stat-label">評価分布 0.5–5.0（クリックで絞り込み）</span>
        </div>
        <div class="films-hist-bars">
          ${buckets
            .map((b, idx) => {
              const count = counts[b.key] || 0;
              const pct = count > 0 ? Math.max(14, Math.round((count / maxCount) * 100)) : 4;
              const sharePct = totalRated > 0 ? Math.round((count / totalRated) * 100) : 0;
              return `
                <button
                  type="button"
                  class="films-hist-bar-btn${count === 0 ? " is-zero" : ""}"
                  data-hist-bucket="${b.key}"
                  aria-pressed="false"
                  title="★${b.label}（${count} 本 / ${sharePct}%）で絞り込み"
                >
                  <span class="films-hist-tooltip" aria-hidden="true">★${b.label} · ${count}本 (${sharePct}%)</span>
                  <span class="films-hist-count">${count > 0 ? count : ""}</span>
                  <span class="films-hist-track">
                    <span class="films-hist-fill" style="height:${pct}%;--bar-delay:${idx * 35}ms"></span>
                  </span>
                  <span class="films-hist-label">${b.label}</span>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
      filmsHistogram.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-hist-bucket]");
        if (!btn) return;
        const bucket = btn.getAttribute("data-hist-bucket");
        currentFilmExactBucket = currentFilmExactBucket === bucket ? "" : bucket;
        if (currentFilmExactBucket) {
          currentFilmMinRating = 0;
        }
        syncFilmsFilterControlsUI();
        syncFilmsQuery();
        renderFilms();
      });
    }

    // #12 Films Watched Year Filter
    if (filmsMode === "all" && filmsYearFilter && filmsYearWrap && films.length > 0) {
      const filmYears = Array.from(
        new Set(
          films
            .map((f) => (f.watchedDate || "").slice(0, 4))
            .filter((y) => /^20\d{2}$/.test(y))
        )
      ).sort((a, b) => b.localeCompare(a));
      const hasUndated = films.some((f) => !f.watchedDate);
      if (filmYears.length > 0 || hasUndated) {
        filmsYearWrap.hidden = false;
        filmsYearFilter.innerHTML = [
          `<option value="all">すべての視聴年</option>`,
          ...filmYears.map((y) => `<option value="${y}">${y} 年</option>`),
          ...(hasUndated ? [`<option value="undated">視聴日なし</option>`] : []),
        ].join("");
        filmsYearFilter.addEventListener("change", (e) => {
          currentFilmYear = e.target.value;
          syncFilmsQuery();
          renderFilms();
        });
      }
    }

    // Fan-Stack Drag Gallery Controller for Films Deck View
    if (filmsMode === "all" && filmsDeckStage) {
      filmsDeckController = (function createFilmsDeckController() {
        const viewport = document.getElementById("films-deck-viewport");
        const cardsHost = document.getElementById("films-deck-cards");
        const slotLeft = filmsDeckStage.querySelector("[data-slot-left]");
        const slotRight = filmsDeckStage.querySelector("[data-slot-right]");
        const slotLeftImg = slotLeft ? slotLeft.querySelector(".films-deck-slot-img") : null;
        const slotRightImg = slotRight ? slotRight.querySelector(".films-deck-slot-img") : null;
        const slotLeftFb = slotLeft ? slotLeft.querySelector(".films-deck-slot-fallback") : null;
        const slotRightFb = slotRight ? slotRight.querySelector(".films-deck-slot-fallback") : null;
        const metaEl = document.getElementById("films-deck-meta");
        const titleEl = document.getElementById("films-deck-title");
        const originalEl = document.getElementById("films-deck-original");
        const reviewEl = document.getElementById("films-deck-review");
        const linkEl = document.getElementById("films-deck-link");
        const counterEl = document.getElementById("films-deck-counter");
        const prevBtn = document.getElementById("films-deck-prev");
        const nextBtn = document.getElementById("films-deck-next");
        const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

        const CARD_SIZE_BASE = 260;
        const CARD_ASPECT = 1.42;
        const CARD_RADIUS = 20;
        const FAN_ROTATION = 5;
        const FAN_SPREAD = 0.44;
        const SCALE_STEP = 0.22;
        const EDGE_SLOT = 2;
        const GHOST_RANGE = 1.0;
        const MAX_OVERLAY = 0.45;
        const FRICTION = 0.92;
        const SNAP_SPRING = 0.08;
        const SNAP_DAMPING = 0.75;
        const DRAG_SENSITIVITY = 0.004;

        let sourceFilms = [];
        let deckItems = [];
        let cardNodes = [];
        let cardSize = CARD_SIZE_BASE;
        let cardHeight = CARD_SIZE_BASE * CARD_ASPECT;
        let spread = CARD_SIZE_BASE * FAN_SPREAD;

        let scrollPos = 0;
        let velocity = 0;
        let isActive = false;
        let rafId = null;
        let lastFrameAt = 0;
        let isEntering = false;
        let entranceStartAt = 0;
        let centeredIndex = -1;
        let lastLeftIdx = -1;
        let lastRightIdx = -1;

        let isDragging = false;
        let dragStartX = 0;
        let dragStartY = 0;
        let dragLastX = 0;
        let dragLastTime = 0;
        let dragVel = 0;
        let dragTotal = 0;
        let touchAxis = null;
        let suppressClickUntil = 0;

        function getCardSize() {
          const vw = window.innerWidth;
          if (vw < 480) return 172;
          if (vw < 640) return 196;
          if (vw < 768) return 224;
          if (vw < 1024) return 244;
          return CARD_SIZE_BASE;
        }

        function wrapIndex(idx) {
          const n = deckItems.length;
          if (n === 0) return 0;
          return ((idx % n) + n) % n;
        }

        function applySlotVisual(imgEl, fbEl, film) {
          if (!film) return;
          const primaryTitle = film.titleJa || film.title || "Film";
          if (film.poster) {
            if (imgEl) {
              if (imgEl.getAttribute("src") !== film.poster) imgEl.src = film.poster;
              imgEl.alt = primaryTitle;
              imgEl.hidden = false;
            }
            if (fbEl) fbEl.hidden = true;
          } else {
            if (imgEl) imgEl.hidden = true;
            if (fbEl) {
              fbEl.textContent = primaryTitle;
              fbEl.hidden = false;
            }
          }
        }

        function layoutMetrics() {
          cardSize = getCardSize();
          cardHeight = Math.round(cardSize * CARD_ASPECT);
          spread = cardSize * FAN_SPREAD;
          if (viewport) {
            viewport.style.height = `${cardHeight + 52}px`;
          }
          const edgeScale = Math.max(0.5, 1 - EDGE_SLOT * SCALE_STEP);
          const edgeW = Math.round(cardSize * edgeScale);
          const edgeH = Math.round(cardHeight * edgeScale);
          const edgeR = Math.round(CARD_RADIUS * edgeScale);
          const edgeRot = FAN_ROTATION * EDGE_SLOT;

          const styleSlot = (el, sign) => {
            if (!el) return;
            el.style.width = `${edgeW}px`;
            el.style.height = `${edgeH}px`;
            el.style.marginLeft = `${-edgeW / 2}px`;
            el.style.marginTop = `${-edgeH / 2}px`;
            el.style.borderRadius = `${edgeR}px`;
            el.dataset.targetX = String(sign * EDGE_SLOT * spread);
            el.dataset.targetRot = String(sign * edgeRot);
            el.style.transform = `translate3d(${(sign * EDGE_SLOT * spread).toFixed(2)}px, 0, 0) rotate(${sign * edgeRot}deg)`;
          };
          styleSlot(slotLeft, -1);
          styleSlot(slotRight, 1);

          for (let i = 0; i < cardNodes.length; i++) {
            const el = cardNodes[i].el;
            el.style.width = `${cardSize}px`;
            el.style.height = `${cardHeight}px`;
            el.style.marginLeft = `${-cardSize / 2}px`;
            el.style.marginTop = `${-cardHeight / 2}px`;
          }
        }

        function updateDetail(idx) {
          if (idx === centeredIndex || deckItems.length === 0) return;
          centeredIndex = idx;
          const entry = deckItems[idx];
          if (!entry) return;
          const f = entry.film;
          const primaryTitle = f.titleJa || f.title || "Untitled";
          const starSvg = `<svg class="films-deck-star" viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6L12 2z"/></svg>`;
          const parts = [];
          if (f.rating) parts.push(`${starSvg} <strong>${escapeHtml(Number(f.rating).toFixed(1))}</strong>`);
          if (f.year) parts.push(escapeHtml(f.year));
          if (f.watchedDate) parts.push(`Watched ${escapeHtml(f.watchedDate)}`);
          if (metaEl) metaEl.innerHTML = parts.join(`<span class="films-deck-meta-sep">·</span>`);
          if (titleEl) titleEl.textContent = primaryTitle;
          if (originalEl) {
            if (f.titleJa && f.title && f.title !== f.titleJa) {
              originalEl.textContent = f.title;
              originalEl.hidden = false;
            } else {
              originalEl.hidden = true;
            }
          }
          if (reviewEl) {
            const rev = (f.review || "").trim();
            if (rev) {
              reviewEl.textContent = rev;
              reviewEl.hidden = false;
            } else {
              reviewEl.hidden = true;
            }
          }
          if (linkEl) linkEl.href = f.url || "#";
          if (counterEl) {
            const origTotal = sourceFilms.length;
            const origPos = (entry.sourceIdx % origTotal) + 1;
            counterEl.textContent = `${String(origPos).padStart(2, "0")} / ${String(origTotal).padStart(2, "0")}`;
          }
        }

        function buildCards() {
          if (!cardsHost) return;
          cardsHost.innerHTML = "";
          cardNodes = [];
          const frag = document.createDocumentFragment();

          for (let i = 0; i < deckItems.length; i++) {
            const f = deckItems[i].film;
            const primaryTitle = f.titleJa || f.title || "Film";
            const card = document.createElement("div");
            card.className = "films-deck-card";
            card.dataset.deckIdx = String(i);
            card.setAttribute("role", "button");
            card.setAttribute("tabindex", "0");
            card.setAttribute("aria-label", primaryTitle);

            const mediaMarkup = f.poster
              ? `<img class="films-deck-img" src="${escapeHtml(f.poster)}" alt="${escapeHtml(primaryTitle)}" loading="lazy" decoding="async" draggable="false" />`
              : `<div class="films-deck-card-fallback"><span>${escapeHtml(f.year || "FILM")}</span><strong>${escapeHtml(primaryTitle)}</strong></div>`;

            card.innerHTML = `
              <div class="films-deck-image-layer" data-image>
                ${mediaMarkup}
                <div class="films-deck-overlay" data-overlay></div>
                <div class="films-deck-inset-ring"></div>
              </div>
              <div class="films-deck-ghost" data-ghost></div>
              <div class="films-deck-border" data-border></div>
              <div class="films-deck-shadow" data-shadow></div>
            `;

            cardNodes.push({
              el: card,
              imageLayer: card.querySelector("[data-image]"),
              overlayEl: card.querySelector("[data-overlay]"),
              ghostEl: card.querySelector("[data-ghost]"),
              borderEl: card.querySelector("[data-border]"),
              shadowEl: card.querySelector("[data-shadow]"),
              visible: true,
            });
            frag.appendChild(card);
          }

          cardsHost.appendChild(frag);
          layoutMetrics();
        }

        function easeOutPower4(t) {
          return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4);
        }

        function updateCards(now) {
          const n = deckItems.length;
          if (n === 0) return;

          const elapsedSec = (now - entranceStartAt) / 1000;
          if (isEntering && (reducedMotionQuery.matches || elapsedSec >= 1.25)) {
            isEntering = false;
            if (slotLeft) slotLeft.style.opacity = "1";
            if (slotRight) slotRight.style.opacity = "1";
          }

          // Update static edge slots with asymmetric floor/ceil timing
          const leftIdx = wrapIndex(Math.floor(scrollPos) - EDGE_SLOT);
          const rightIdx = wrapIndex(Math.ceil(scrollPos) + EDGE_SLOT);
          if (leftIdx !== lastLeftIdx) {
            lastLeftIdx = leftIdx;
            applySlotVisual(slotLeftImg, slotLeftFb, deckItems[leftIdx].film);
          }
          if (rightIdx !== lastRightIdx) {
            lastRightIdx = rightIdx;
            applySlotVisual(slotRightImg, slotRightFb, deckItems[rightIdx].film);
          }

          // Sync static edge slot entrance with ±2 cards
          if (isEntering && !reducedMotionQuery.matches) {
            const slotP = easeOutPower4((elapsedSec - 0.36) / 0.68);
            const syncSlot = (el) => {
              if (!el) return;
              const tx = Number(el.dataset.targetX || 0) * slotP;
              const rot = Number(el.dataset.targetRot || 0) * slotP;
              const sc = 0.45 + 0.55 * slotP;
              el.style.transform = `translate3d(${tx.toFixed(2)}px, 0, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
              el.style.opacity = slotP.toFixed(3);
            };
            syncSlot(slotLeft);
            syncSlot(slotRight);
          } else {
            if (slotLeft) {
              slotLeft.style.transform = `translate3d(${Number(slotLeft.dataset.targetX || 0).toFixed(2)}px, 0, 0) rotate(${slotLeft.dataset.targetRot || 0}deg)`;
              slotLeft.style.opacity = "1";
            }
            if (slotRight) {
              slotRight.style.transform = `translate3d(${Number(slotRight.dataset.targetX || 0).toFixed(2)}px, 0, 0) rotate(${slotRight.dataset.targetRot || 0}deg)`;
              slotRight.style.opacity = "1";
            }
          }

          const centerIdx = wrapIndex(Math.round(scrollPos));
          updateDetail(centerIdx);

          for (let i = 0; i < n; i++) {
            const node = cardNodes[i];
            let offset = i - scrollPos;
            while (offset > n / 2) offset -= n;
            while (offset < -n / 2) offset += n;
            const absOffset = Math.abs(offset);

            const cutoff = isEntering ? EDGE_SLOT + 0.05 : EDGE_SLOT + GHOST_RANGE;
            if (absOffset > cutoff) {
              if (node.visible) {
                node.visible = false;
                node.el.style.visibility = "hidden";
              }
              continue;
            }
            if (!node.visible) {
              node.visible = true;
              node.el.style.visibility = "visible";
            }

            let entrance = 1;
            if (isEntering && !reducedMotionQuery.matches) {
              const group = Math.round(absOffset);
              const delay = group === 0 ? 0.05 : 0.24 + (group - 1) * 0.08;
              const dur = group === 0 ? 0.65 : 0.72;
              entrance = easeOutPower4((elapsedSec - delay) / dur);
            }

            const tx = offset * spread * entrance;
            const rotation = offset * FAN_ROTATION * entrance;
            const targetScale = Math.max(0.4, 1 - absOffset * SCALE_STEP);
            const scale = 0.3 + (targetScale - 0.3) * entrance;

            const isGhost = !isEntering && absOffset >= EDGE_SLOT;
            const ghostOpacity = isGhost
              ? Math.max(0, 1 - (absOffset - EDGE_SLOT) / GHOST_RANGE)
              : 1;

            node.el.style.transform = `translate3d(${tx.toFixed(2)}px, 0, 0) rotate(${rotation.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
            node.el.style.opacity = (ghostOpacity * entrance).toFixed(3);
            node.el.style.zIndex = isGhost ? "0" : String(Math.round((EDGE_SLOT + 1 - absOffset) * 10));

            if (isGhost) {
              node.imageLayer.style.opacity = "0";
              node.ghostEl.style.opacity = "1";
              node.shadowEl.style.opacity = "0";
              node.overlayEl.style.opacity = "0";
              node.borderEl.style.opacity = "0";
            } else {
              node.imageLayer.style.opacity = "1";
              node.ghostEl.style.opacity = "0";
              node.shadowEl.style.opacity = "1";
              const overlayOp = Math.min(MAX_OVERLAY, (absOffset / EDGE_SLOT) * MAX_OVERLAY);
              node.overlayEl.style.opacity = overlayOp.toFixed(3);
              const borderOp = Math.max(0, 1 - absOffset * 2.5);
              node.borderEl.style.opacity = borderOp.toFixed(3);
            }
          }
        }

        function tick(now) {
          if (!isActive || deckItems.length === 0) {
            rafId = null;
            return;
          }
          const dtNorm = lastFrameAt > 0 ? Math.min(2.2, Math.max(0.35, (now - lastFrameAt) / 16.6667)) : 1;
          lastFrameAt = now;

          if (!document.hidden) {
            if (!isDragging) {
              scrollPos += velocity * dtNorm;
              velocity *= Math.pow(FRICTION, dtNorm);
              if (Math.abs(velocity) < 0.15) {
                const nearest = Math.round(scrollPos);
                const diff = nearest - scrollPos;
                velocity += diff * SNAP_SPRING * dtNorm;
                velocity *= Math.pow(SNAP_DAMPING, dtNorm);
                if (Math.abs(velocity) < 0.0005) {
                  velocity = 0;
                  if (Math.abs(diff) < 0.01) scrollPos = nearest;
                }
              }
            }
            updateCards(now);
          }
          rafId = requestAnimationFrame(tick);
        }

        function startLoop() {
          if (rafId === null && isActive && deckItems.length > 0) {
            lastFrameAt = 0;
            rafId = requestAnimationFrame(tick);
          }
        }

        function stopLoop() {
          if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
        }

        function stepBy(dir) {
          const target = Math.round(scrollPos) + dir;
          velocity = (target - scrollPos) * 0.24;
        }

        function startDrag(cx, cy) {
          isDragging = true;
          dragStartX = cx;
          dragStartY = cy;
          dragLastX = cx;
          dragLastTime = performance.now();
          dragVel = 0;
          dragTotal = 0;
          touchAxis = null;
          velocity = 0;
          if (viewport) viewport.classList.add("is-dragging");
        }

        function moveDrag(cx, cy, isTouch) {
          if (!isDragging) return false;
          if (isTouch && touchAxis === null) {
            const adx = Math.abs(cx - dragStartX);
            const ady = Math.abs(cy - dragStartY);
            if (adx < 8 && ady < 8) return false;
            touchAxis = adx > ady * 1.2 ? "h" : "v";
          }
          if (isTouch && touchAxis === "v") return false;
          const now = performance.now();
          const dt = Math.max(8, now - dragLastTime);
          const dx = cx - dragLastX;
          scrollPos -= dx * DRAG_SENSITIVITY;
          dragVel = (-dx * DRAG_SENSITIVITY / dt) * 16;
          dragTotal += Math.abs(dx);
          dragLastX = cx;
          dragLastTime = now;
          return true;
        }

        function endDrag() {
          if (!isDragging) return;
          isDragging = false;
          if (viewport) viewport.classList.remove("is-dragging");
          velocity = dragVel * 1.1;
          if (dragTotal > 6) {
            suppressClickUntil = performance.now() + 220;
          }
        }

        if (viewport) {
          viewport.addEventListener("mousedown", (e) => {
            if (e.button !== 0) return;
            startDrag(e.clientX, e.clientY);
          });
          window.addEventListener("mousemove", (e) => {
            if (!isDragging) return;
            moveDrag(e.clientX, e.clientY, false);
          });
          window.addEventListener("mouseup", endDrag);

          viewport.addEventListener(
            "touchstart",
            (e) => {
              if (!e.touches || e.touches.length === 0) return;
              startDrag(e.touches[0].clientX, e.touches[0].clientY);
            },
            { passive: true }
          );
          viewport.addEventListener(
            "touchmove",
            (e) => {
              if (!isDragging || !e.touches || e.touches.length === 0) return;
              const consumed = moveDrag(e.touches[0].clientX, e.touches[0].clientY, true);
              if (consumed) e.preventDefault();
            },
            { passive: false }
          );
          viewport.addEventListener("touchend", endDrag, { passive: true });
          viewport.addEventListener("touchcancel", endDrag, { passive: true });

          viewport.addEventListener(
            "wheel",
            (e) => {
              if (!isActive) return;
              const absX = Math.abs(e.deltaX);
              const absY = Math.abs(e.deltaY);
              const delta = absX > absY ? e.deltaX : e.deltaY;
              if (Math.abs(delta) > 2) {
                e.preventDefault();
                scrollPos += delta * 0.003;
                velocity = delta * 0.001;
              }
            },
            { passive: false }
          );

          viewport.addEventListener("click", (e) => {
            if (performance.now() < suppressClickUntil) return;
            const card = e.target.closest(".films-deck-card");
            if (!card) return;
            const idx = Number(card.dataset.deckIdx);
            if (Number.isNaN(idx)) return;
            const n = deckItems.length;
            let off = idx - scrollPos;
            while (off > n / 2) off -= n;
            while (off < -n / 2) off += n;
            if (Math.abs(off) < 0.35) {
              const film = deckItems[idx] && deckItems[idx].film;
              if (film && film.url) window.open(film.url, "_blank", "noopener,noreferrer");
            } else {
              velocity = off * 0.24;
            }
          });
        }

        if (prevBtn) prevBtn.addEventListener("click", () => stepBy(-1));
        if (nextBtn) nextBtn.addEventListener("click", () => stepBy(1));

        window.addEventListener("keydown", (e) => {
          if (!isActive) return;
          const tag = document.activeElement ? document.activeElement.tagName : "";
          if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            stepBy(-1);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            stepBy(1);
          }
        });

        window.addEventListener(
          "resize",
          () => {
            if (isActive) layoutMetrics();
          },
          { passive: true }
        );

        return {
          setFilms(list) {
            sourceFilms = Array.isArray(list) ? list : [];
            deckItems = [];
            if (sourceFilms.length > 0) {
              const minSlots = Math.max(sourceFilms.length, 7);
              for (let i = 0; i < minSlots; i++) {
                const srcIdx = i % sourceFilms.length;
                deckItems.push({ film: sourceFilms[srcIdx], sourceIdx: srcIdx });
              }
            }
            scrollPos = 0;
            velocity = 0;
            centeredIndex = -1;
            lastLeftIdx = -1;
            lastRightIdx = -1;
            buildCards();
            if (isActive) {
              isEntering = !reducedMotionQuery.matches;
              entranceStartAt = performance.now();
              updateCards(entranceStartAt);
            }
          },
          activate() {
            const wasActive = isActive;
            isActive = true;
            layoutMetrics();
            if (!wasActive) {
              isEntering = !reducedMotionQuery.matches;
              entranceStartAt = performance.now();
            }
            startLoop();
          },
          deactivate() {
            isActive = false;
            stopLoop();
          },
        };
      })();
    }

    function syncFilmsViewUI() {
      filmsViewBtns.forEach((btn) => {
        const active = btn.getAttribute("data-films-view") === currentFilmsView;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    filmsViewBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextView = btn.getAttribute("data-films-view") || "grid";
        if (nextView === currentFilmsView) return;
        currentFilmsView = nextView;
        syncFilmsViewUI();
        syncFilmsQuery();
        renderFilms();
      });
    });

    function syncFilmsQuery() {
      if (filmsMode !== "all") return;
      syncQueryParams({
        q: currentFilmQuery || null,
        rating: currentFilmMinRating > 0 ? currentFilmMinRating : null,
        bucket: currentFilmExactBucket || null,
        year: currentFilmYear !== "all" ? currentFilmYear : null,
        review: currentFilmReviewOnly ? "1" : null,
        sort: currentFilmSort !== "watched" ? currentFilmSort : null,
        view: currentFilmsView !== "grid" ? currentFilmsView : null,
      });
    }

    if (filmsMode === "all") {
      const fp = new URLSearchParams(window.location.search);
      const qParam = (fp.get("q") || "").trim();
      const ratingParam = Number(fp.get("rating") || 0);
      const bucketParam = fp.get("bucket") || "";
      const yearParam = fp.get("year") || "";
      const reviewParam = fp.get("review");
      const sortParam = fp.get("sort");
      const viewParam = fp.get("view");
      if (qParam && filmsSearch) {
        currentFilmQuery = qParam;
        filmsSearch.value = qParam;
      }
      if ([3, 3.5, 4, 4.5, 5].includes(ratingParam) && filmsRatingFilter) {
        currentFilmMinRating = ratingParam;
      }
      if (FILM_RATING_BUCKETS.includes(bucketParam)) {
        currentFilmExactBucket = bucketParam;
        currentFilmMinRating = 0;
      }
      if (yearParam && filmsYearFilter && Array.from(filmsYearFilter.options).some((o) => o.value === yearParam)) {
        currentFilmYear = yearParam;
      }
      if (reviewParam === "1" && filmsReviewOnlyBtn) {
        currentFilmReviewOnly = true;
      }
      if (sortParam && ["watched", "rating", "year"].includes(sortParam) && filmsSort) {
        currentFilmSort = sortParam;
        filmsSort.value = sortParam;
      }
      if (viewParam === "deck" && filmsDeckStage) {
        currentFilmsView = "deck";
      }
      syncFilmsViewUI();
      syncFilmsFilterControlsUI();
    }

    if (filmsReviewOnlyBtn) {
      filmsReviewOnlyBtn.addEventListener("click", () => {
        currentFilmReviewOnly = !currentFilmReviewOnly;
        syncFilmsFilterControlsUI();
        syncFilmsQuery();
        renderFilms();
      });
    }

    if (filmsSearch) {
      const handleFilmsSearch = (e) => {
        currentFilmQuery = e.target.value.trim();
        syncFilmsQuery();
        renderFilms();
      };
      filmsSearch.addEventListener("input", handleFilmsSearch);
      filmsSearch.addEventListener("search", handleFilmsSearch);
    }

    if (filmsGrid) {
      renderFilms();

      filmsGrid.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-film-toggle]");
        if (!btn) return;
        const idx = btn.getAttribute("data-film-toggle");
        const reviewEl = document.getElementById(`film-review-${idx}`);
        if (!reviewEl) return;
        const expanded = reviewEl.classList.toggle("is-expanded");
        btn.setAttribute("aria-expanded", expanded ? "true" : "false");
        btn.textContent = expanded ? "折りたたむ" : "全文を読む";
      });

      // #23 Films Poster 3D Micro-Tilt & Specular Glare
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        filmsGrid.addEventListener(
          "pointermove",
          (e) => {
            const link = e.target.closest(".film-poster-link");
            if (!link) return;
            const rect = link.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
            const ny = (e.clientY - rect.top) / Math.max(rect.height, 1);
            const rotY = (nx - 0.5) * 8;
            const rotX = (0.5 - ny) * 8;
            link.style.transform = `perspective(420px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
            link.style.setProperty("--px", `${(nx * 100).toFixed(1)}%`);
            link.style.setProperty("--py", `${(ny * 100).toFixed(1)}%`);
          },
          { passive: true }
        );
        filmsGrid.addEventListener(
          "pointerout",
          (e) => {
            const link = e.target.closest(".film-poster-link");
            if (!link) return;
            if (e.relatedTarget && link.contains(e.relatedTarget)) return;
            link.style.transform = "";
          },
          { passive: true }
        );
      }
    }

    if (filmsRatingFilter) {
      filmsRatingFilter.addEventListener("change", (e) => {
        currentFilmMinRating = Number(e.target.value) || 0;
        currentFilmExactBucket = "";
        syncFilmsFilterControlsUI();
        syncFilmsQuery();
        renderFilms();
      });
    }

    if (filmsSort) {
      filmsSort.addEventListener("change", (e) => {
        currentFilmSort = e.target.value;
        syncFilmsQuery();
        renderFilms();
      });
    }

    const letterboxdPlatform = platforms.find((p) => p.id === "letterboxd");
    const letterboxdProfileLink = document.getElementById("letterboxd-profile-link");
    if (letterboxdProfileLink && letterboxdPlatform) {
      letterboxdProfileLink.href = letterboxdPlatform.url;
    }

    // Gallery Feed + Lightbox Modal (Game Screenshots + Real Photos)
    const galleryGrid = document.getElementById("gallery-grid");
    const galleryActions = document.getElementById("gallery-actions");
    const galleryMoreBtn = document.getElementById("gallery-more-btn");
    const galleryEmpty = document.getElementById("gallery-empty");
    const galleryEmptyText = document.getElementById("gallery-empty-text");
    const galleryCount = document.getElementById("gallery-count");
    const galleryFilterWrap = document.getElementById("gallery-filter-wrap");
    const galleryFilter = document.getElementById("gallery-filter");
    const galleryYearWrap = document.getElementById("gallery-year-wrap");
    const galleryYear = document.getElementById("gallery-year");
    const gallerySort = document.getElementById("gallery-sort");
    const galleryDensityWrap = document.getElementById("gallery-density-wrap");
    const galleryDensity = document.getElementById("gallery-density");
    const galleryViewBtns = document.querySelectorAll("[data-gallery-view]");
    const carouselStage = document.getElementById("gallery-carousel-stage");
    const carouselViewport = document.getElementById("gallery-carousel-viewport");
    const carouselTrack = document.getElementById("gallery-carousel-track");
    const carouselNumEl = document.getElementById("gallery-carousel-num");
    const carouselMetaEl = document.getElementById("gallery-carousel-meta");
    const carouselPrevBtn = document.getElementById("gallery-carousel-prev");
    const carouselNextBtn = document.getElementById("gallery-carousel-next");
    const carouselAutoBtn = document.getElementById("gallery-carousel-auto");
    const carouselAutoLabel = document.getElementById("gallery-carousel-auto-label");
    const carouselSpeedInput = document.getElementById("gallery-carousel-speed");
    const carouselSpeedValue = document.getElementById("gallery-carousel-speed-value");
    const carouselScrubInput = document.getElementById("gallery-carousel-scrub");
    const galleryTabBar = document.querySelector(".gallery-tabs");
    const galleryTabs = document.querySelectorAll("[data-gallery-tab]");
    const updateGalleryIndicator = attachTabIndicator(galleryTabBar, ".gallery-tab");
    const galleryPageLinkLabel = document.getElementById("gallery-page-link-label");

    const allMedia = [
      ...screenshots.map((s) => ({ ...s, _kind: "game" })),
      ...photos.map((p) => ({ ...p, game: p.game || "Photo", _kind: "photo" })),
      ...art.map((a) => ({
        ...a,
        game: a.artist ? `Art · ${a.artist}` : a.game || "Art",
        _kind: "art",
      })),
    ];

    if (galleryPageLinkLabel && allMedia.length > 0) {
      galleryPageLinkLabel.textContent = `すべてのギャラリーを見る (${allMedia.length})`;
    }

    const lightbox = document.getElementById("lightbox");
    const lightboxImg = document.getElementById("lightbox-img");
    const lightboxMedia = lightbox ? lightbox.querySelector(".lightbox-media") : null;
    const lightboxRetry = document.getElementById("lightbox-retry");
    const lightboxProgress = document.getElementById("lightbox-progress");
    const lightboxGame = document.getElementById("lightbox-game");
    const lightboxDate = document.getElementById("lightbox-date");
    const lightboxTitle = document.getElementById("lightbox-title");
    const lightboxDesc = document.getElementById("lightbox-desc");
    const lightboxCounter = document.getElementById("lightbox-counter");
    const lightboxPlay = document.getElementById("lightbox-play");
    const lightboxOpen = document.getElementById("lightbox-open");
    const lightboxShare = document.getElementById("lightbox-share");
    const lightboxClose = document.getElementById("lightbox-close");
    const lightboxPrev = document.getElementById("lightbox-prev");
    const lightboxNext = document.getElementById("lightbox-next");
    const lightboxStrip = document.getElementById("lightbox-strip");

    const INITIAL_VISIBLE = isPreviewMode ? 4 : 18;
    const STEP_VISIBLE = 18;
    const STORAGE_KEY = "sonido_gallery_state_v1";

    let currentTab = "all";
    let currentGame = "all";
    let currentYear = "all";
    let currentSort = "newest";
    let currentDensity = "3";
    let currentView = "grid";
    let currentShots = [...allMedia];
    let visibleCount = INITIAL_VISIBLE;
    let renderedCount = 0;
    let activeShotIndex = -1;
    let lastFocusedBeforeLightbox = null;
    let lightboxCloseTimer = null;
    let slideshowTimer = null;
    const preloadedUrls = new Set();

    function restartSlideshowProgress() {
      if (!lightboxProgress) return;
      lightboxProgress.hidden = false;
      lightboxProgress.classList.remove("is-running");
      void lightboxProgress.offsetWidth;
      lightboxProgress.classList.add("is-running");
    }

    function stopSlideshow() {
      if (slideshowTimer !== null) {
        clearInterval(slideshowTimer);
        slideshowTimer = null;
      }
      if (lightboxProgress) {
        lightboxProgress.classList.remove("is-running");
        lightboxProgress.hidden = true;
      }
      if (lightboxPlay) {
        lightboxPlay.classList.remove("is-playing");
        lightboxPlay.setAttribute("aria-pressed", "false");
        lightboxPlay.setAttribute("aria-label", "スライドショー再生");
        lightboxPlay.title = "スライドショー再生";
        lightboxPlay.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5" /></svg>`;
      }
    }

    function toggleSlideshow() {
      if (slideshowTimer !== null) {
        stopSlideshow();
        return;
      }
      if (currentShots.length < 2) return;
      if (lightboxPlay) {
        lightboxPlay.classList.add("is-playing");
        lightboxPlay.setAttribute("aria-pressed", "true");
        lightboxPlay.setAttribute("aria-label", "スライドショー一時停止");
        lightboxPlay.title = "スライドショー一時停止";
        lightboxPlay.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`;
      }
      restartSlideshowProgress();
      slideshowTimer = setInterval(() => {
        if (!lightbox || lightbox.hidden || document.hidden) {
          stopSlideshow();
          return;
        }
        stepLightbox(1);
        restartSlideshowProgress();
      }, 4000);
    }

    function getPhotoId(item) {
      if (!item || !item.image) return "";
      return item.image.replace(/^\.\/assets\//, "").replace(/^\.\//, "");
    }

    function matchesPhotoParam(item, param) {
      if (!item || !item.image || !param) return false;
      const fullId = getPhotoId(item);
      if (fullId === param) return true;
      const legacyBase = item.image.split("/").pop() || "";
      return legacyBase === param;
    }

    function syncUrlPhotoParam(photoId) {
      if (!window.history || !window.history.replaceState) return;
      const url = new URL(window.location.href);
      if (photoId) {
        url.searchParams.set("photo", photoId);
      } else {
        url.searchParams.delete("photo");
      }
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }

    function saveGalleryState() {
      if (isPreviewMode) return;
      try {
        sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            tab: currentTab,
            game: currentGame,
            year: currentYear,
            sort: currentSort,
            density: currentDensity,
            view: currentView,
          })
        );
      } catch {
        // Ignore storage restrictions
      }
      if (window.history && window.history.replaceState) {
        const url = new URL(window.location.href);
        if (currentTab !== "all") url.searchParams.set("tab", currentTab);
        else url.searchParams.delete("tab");
        if (currentTab === "game" && currentGame !== "all") url.searchParams.set("game", currentGame);
        else url.searchParams.delete("game");
        if (currentYear !== "all") url.searchParams.set("year", currentYear);
        else url.searchParams.delete("year");
        if (currentSort !== "newest") url.searchParams.set("sort", currentSort);
        else url.searchParams.delete("sort");
        if (currentView === "carousel") url.searchParams.set("view", "carousel");
        else url.searchParams.delete("view");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    }

    function restoreGalleryState() {
      if (isPreviewMode) return;
      const params = new URLSearchParams(window.location.search);
      let saved = {};
      try {
        saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}");
      } catch {
        saved = {};
      }
      const tabCandidate = params.get("tab") || saved.tab;
      const gameCandidate = params.get("game") || saved.game;
      const yearCandidate = params.get("year") || saved.year;
      const sortCandidate = params.get("sort") || saved.sort;
      const densityCandidate = saved.density;
      let initialCarouselShotParam = null;
      const viewCandidate = params.get("view") || saved.view;
      const shotParam = Number(params.get("shot"));
      if (Number.isInteger(shotParam) && shotParam >= 1) {
        initialCarouselShotParam = shotParam - 1;
      }

      const availableTabs = new Set(["all", "game"]);
      if (photos.length > 0) availableTabs.add("photo");
      if (art.length > 0) availableTabs.add("art");
      if (availableTabs.has(tabCandidate)) {
        currentTab = tabCandidate;
      }
      if (["newest", "oldest"].includes(sortCandidate)) {
        currentSort = sortCandidate;
      }
      if (gameCandidate) {
        currentGame = gameCandidate;
      }
      if (yearCandidate) {
        currentYear = yearCandidate;
      }
      if (["2", "3", "4"].includes(String(densityCandidate))) {
        currentDensity = String(densityCandidate);
      }
      if (carouselStage && ["grid", "carousel", "3d"].includes(viewCandidate)) {
        currentView = viewCandidate === "3d" ? "carousel" : viewCandidate;
      }
      if (initialCarouselShotParam !== null) {
        window.__sonidoInitialCarouselShot = initialCarouselShotParam;
      }
    }

    function preloadAdjacent(index) {
      if (currentShots.length < 2) return;
      const neighbors = [
        currentShots[(index + 1) % currentShots.length],
        currentShots[(index + 2) % currentShots.length],
        currentShots[(index - 1 + currentShots.length) % currentShots.length],
      ];
      neighbors.forEach((n) => {
        if (n && n.image && !preloadedUrls.has(n.image)) {
          if (preloadedUrls.size >= 60) {
            const oldest = preloadedUrls.values().next().value;
            if (oldest) preloadedUrls.delete(oldest);
          }
          preloadedUrls.add(n.image);
          const pre = new Image();
          pre.src = n.image;
        }
      });
    }

    function updateLightbox() {
      if (!lightbox || activeShotIndex < 0 || activeShotIndex >= currentShots.length) return;
      const item = currentShots[activeShotIndex];
      if (lightboxMedia) lightboxMedia.classList.remove("is-img-fallback");
      if (lightboxRetry) lightboxRetry.hidden = true;
      if (lightboxImg) {
        lightboxImg.src = item.image;
        lightboxImg.alt = item.title || `${item.game || "Gallery"} 写真`;
      }
      if (lightboxGame) lightboxGame.textContent = item.game || "";
      if (lightboxDate) lightboxDate.textContent = item.date || "";
      if (lightboxTitle) {
        lightboxTitle.textContent = item.title || `${item.game || "Gallery"}`;
      }
      if (lightboxDesc) {
        lightboxDesc.textContent = item.caption || "";
        lightboxDesc.hidden = !item.caption;
      }
      if (lightboxCounter) {
        lightboxCounter.textContent = `${activeShotIndex + 1} / ${currentShots.length}`;
      }
      if (lightboxOpen) {
        lightboxOpen.href = item.image;
      }
      if (lightboxStrip) {
        renderLightboxStrip();
      }
      syncUrlPhotoParam(getPhotoId(item));
      preloadAdjacent(activeShotIndex);
    }

    function renderLightboxStrip() {
      if (!lightboxStrip) return;
      const total = currentShots.length;
      if (total <= 1) {
        lightboxStrip.hidden = true;
        return;
      }
      lightboxStrip.hidden = false;
      const count = Math.min(5, total);
      const half = Math.floor(count / 2);
      const indices = [];
      for (let offset = -half; offset <= half; offset++) {
        if (indices.length >= count) break;
        const idx = (activeShotIndex + offset + total) % total;
        if (!indices.includes(idx)) indices.push(idx);
      }
      lightboxStrip.innerHTML = indices
        .map((idx) => {
          const shot = currentShots[idx];
          const active = idx === activeShotIndex;
          return `
            <button
              type="button"
              class="lightbox-strip-btn${active ? " is-active" : ""}"
              data-strip-index="${idx}"
              aria-label="${idx + 1} 枚目の写真へ移動"
              aria-current="${active ? "true" : "false"}"
            >
              <img
                class="lightbox-strip-img"
                src="${escapeHtml(shot.thumb || shot.image)}"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </button>
          `;
        })
        .join("");
    }

    let momentumCarousel = null;

    function openLightbox(index, sourceRect = null) {
      if (!lightbox || currentShots.length === 0) return;
      if (lightboxCloseTimer) {
        clearTimeout(lightboxCloseTimer);
        lightboxCloseTimer = null;
      }
      lastFocusedBeforeLightbox = document.activeElement;
      activeShotIndex = index;
      updateLightbox();
      lightbox.hidden = false;
      if (momentumCarousel) {
        momentumCarousel.setModalPaused(true);
      }
      const dialog = lightbox.querySelector(".lightbox-dialog");
      const canFlip =
        sourceRect &&
        dialog &&
        typeof window.gsap !== "undefined" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => {
        lightbox.classList.add("is-open");
        if (canFlip) {
          const finalRect = dialog.getBoundingClientRect();
          if (finalRect.width > 0 && finalRect.height > 0) {
            const dx = sourceRect.left + sourceRect.width / 2 - (finalRect.left + finalRect.width / 2);
            const dy = sourceRect.top + sourceRect.height / 2 - (finalRect.top + finalRect.height / 2);
            const sx = Math.max(0.25, Math.min(1, sourceRect.width / finalRect.width));
            const sy = Math.max(0.25, Math.min(1, sourceRect.height / finalRect.height));
            window.gsap.killTweensOf(dialog);
            window.gsap.fromTo(
              dialog,
              { x: dx, y: dy, scaleX: sx, scaleY: sy, opacity: 0.72 },
              {
                x: 0,
                y: 0,
                scaleX: 1,
                scaleY: 1,
                opacity: 1,
                duration: 0.48,
                ease: "power3.out",
                clearProps: "transform,opacity",
              }
            );
          }
        }
      });
      document.body.style.overflow = "hidden";
      if (lightboxClose) lightboxClose.focus();
    }

    function closeLightbox() {
      if (!lightbox || lightbox.hidden) return;
      stopSlideshow();
      const dialog = lightbox.querySelector(".lightbox-dialog");
      if (dialog && typeof window.gsap !== "undefined") {
        window.gsap.killTweensOf(dialog);
        window.gsap.set(dialog, { clearProps: "transform,opacity" });
      }
      lightbox.classList.remove("is-open");
      document.body.style.overflow = "";
      activeShotIndex = -1;
      syncUrlPhotoParam("");
      if (momentumCarousel) {
        momentumCarousel.setModalPaused(false);
      }
      const prevEl = lastFocusedBeforeLightbox;
      lastFocusedBeforeLightbox = null;
      lightboxCloseTimer = setTimeout(() => {
        lightbox.hidden = true;
        lightboxCloseTimer = null;
        if (prevEl && typeof prevEl.focus === "function") {
          prevEl.focus();
        }
      }, 210);
    }

    function animateLightboxCrossfade() {
      if (
        !lightboxImg ||
        typeof window.gsap === "undefined" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
      window.gsap.killTweensOf(lightboxImg);
      window.gsap.fromTo(
        lightboxImg,
        { opacity: 0.2, scale: 1.03 },
        { opacity: 1, scale: 1, duration: 0.3, ease: "power2.out", clearProps: "transform,opacity" }
      );
    }

    function stepLightbox(delta) {
      if (currentShots.length === 0) return;
      activeShotIndex = (activeShotIndex + delta + currentShots.length) % currentShots.length;
      updateLightbox();
      animateLightboxCrossfade();
      if (momentumCarousel && currentView === "carousel") {
        momentumCarousel.syncToShot(activeShotIndex, delta);
      }
    }

    function renderGalleryCardHtml(shot, idx) {
      const yearLabel = (shot.date || "").slice(0, 4);
      const badgeHtml = yearLabel
        ? `<span class="gallery-hover-badge" aria-hidden="true">${escapeHtml(yearLabel)}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg></span>`
        : "";
      return `
            <button type="button" class="gallery-card" data-shot-index="${idx}">
              <div class="gallery-thumb-wrap">
                ${badgeHtml}
                <img
                  class="gallery-thumb"
                  src="${escapeHtml(shot.thumb || shot.image)}"
                  alt="${escapeHtml(shot.title || `${shot.game || "Gallery"} 画像`)}"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div class="gallery-card-body">
                <div class="gallery-card-top">
                  <span class="work-meta">${escapeHtml(shot.game || "")}</span>
                  <time class="film-date">${escapeHtml(shot.date || "")}</time>
                </div>
                ${shot.title ? `<h3 class="gallery-title">${escapeHtml(shot.title)}</h3>` : ""}
                ${shot.caption ? `<p class="gallery-desc">${escapeHtml(shot.caption)}</p>` : ""}
              </div>
            </button>
          `;
    }

    function bindThumbLoadFade(rootEl) {
      rootEl.querySelectorAll(".gallery-thumb:not(.is-bound)").forEach((img) => {
        img.classList.add("is-bound");
        const markLoaded = () => {
          img.classList.add("is-loaded");
          if (img.parentElement) img.parentElement.classList.add("is-loaded");
        };
        if (img.complete && img.naturalWidth > 0) {
          markLoaded();
        } else {
          img.addEventListener("load", markLoaded, { once: true });
        }
      });
    }

    function paintGalleryCards(append = false) {
      if (!galleryGrid) return;
      const targetCount = Math.min(visibleCount, currentShots.length);

      if (galleryEmpty) {
        galleryEmpty.hidden = currentShots.length > 0;
        if (galleryEmptyText && currentShots.length === 0) {
          if (allMedia.length > 0 && (currentYear !== "all" || currentGame !== "all")) {
            galleryEmptyText.textContent = "現在の絞り込み条件に一致する画像がありません。";
          } else {
            galleryEmptyText.innerHTML =
              currentTab === "photo" || currentTab === "art"
                ? "None"
                : "画像がまだ登録されていません。<code>assets/screenshots/</code>・<code>assets/photos/</code>・<code>assets/art/</code> に画像を追加して同期してください。";
          }
        }
      }

      if (galleryCount) {
        galleryCount.textContent = `${currentShots.length} 枚`;
      }

      if (append && renderedCount > 0 && targetCount > renderedCount) {
        const added = currentShots.slice(renderedCount, targetCount);
        const startIdx = renderedCount;
        galleryGrid.insertAdjacentHTML(
          "beforeend",
          added.map((shot, offset) => renderGalleryCardHtml(shot, startIdx + offset)).join("")
        );
        renderedCount = targetCount;
      } else {
        const slice = currentShots.slice(0, targetCount);
        galleryGrid.innerHTML = slice
          .map((shot, idx) => renderGalleryCardHtml(shot, idx))
          .join("");
        renderedCount = slice.length;
      }

      bindThumbLoadFade(galleryGrid);

      if (galleryActions && galleryMoreBtn) {
        if (isPreviewMode || currentView === "carousel" || currentShots.length <= INITIAL_VISIBLE) {
          galleryActions.hidden = true;
        } else {
          galleryActions.hidden = false;
          const remaining = currentShots.length - visibleCount;
          if (remaining > 0) {
            galleryMoreBtn.textContent = `もっと見る（残り ${remaining} 枚）`;
          } else {
            galleryMoreBtn.textContent = `最初の ${INITIAL_VISIBLE} 枚に戻す`;
          }
        }
      }
    }

    function applyGalleryViewMode() {
      const isCarousel = Boolean(carouselStage) && currentView === "carousel";
      if (galleryViewBtns.length > 0) {
        galleryViewBtns.forEach((btn) => {
          const active = btn.getAttribute("data-gallery-view") === (isCarousel ? "carousel" : "grid");
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-pressed", active ? "true" : "false");
        });
      }
      if (galleryDensityWrap) {
        galleryDensityWrap.hidden = isCarousel;
      }
      if (galleryGrid) {
        galleryGrid.hidden = isCarousel;
      }
      if (galleryActions) {
        if (isCarousel) galleryActions.hidden = true;
      }
      if (carouselStage) {
        carouselStage.hidden = !isCarousel || currentShots.length === 0;
      }
      if (momentumCarousel) {
        if (isCarousel && currentShots.length > 0) {
          momentumCarousel.activate();
        } else {
          momentumCarousel.deactivate();
        }
      }
    }

    function createMomentumCarousel() {
      if (!carouselStage || !carouselViewport || !carouselTrack) return null;

      const POOL_SIZE = 11;
      const HALF_POOL = Math.floor(POOL_SIZE / 2);
      const GAP = 22;
      const FRICTION = 0.935;
      const SNAP_STRENGTH = 0.035;
      const AUTO_SPEED = 0.45;
      const AUTO_DELAY = 3200;
      const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

      const slots = [];
      const fragment = document.createDocumentFragment();
      for (let i = 0; i < POOL_SIZE; i++) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "momentum-card";
        card.dataset.slot = String(i);
        card.dataset.boundShot = "";
        card.innerHTML = `
          <img class="momentum-card-img" src="" alt="" decoding="async" />
          <div class="momentum-blur-layer momentum-blur-1" aria-hidden="true"></div>
          <div class="momentum-tint" aria-hidden="true"></div>
          <div class="momentum-shine" data-shine aria-hidden="true"></div>
          <div class="momentum-ring" aria-hidden="true"></div>
          <span class="momentum-tag"></span>
          <div class="momentum-bottom">
            <div class="momentum-bottom-left">
              <h3 class="momentum-title"></h3>
              <p class="momentum-subtitle"></p>
            </div>
            <div class="momentum-bottom-right">
              <span class="momentum-index"></span>
            </div>
          </div>
        `;
        slots.push({
          el: card,
          img: card.querySelector(".momentum-card-img"),
          blurs: Array.from(card.querySelectorAll(".momentum-blur-layer")),
          shine: card.querySelector("[data-shine]"),
          tag: card.querySelector(".momentum-tag"),
          title: card.querySelector(".momentum-title"),
          subtitle: card.querySelector(".momentum-subtitle"),
          indexEl: card.querySelector(".momentum-index"),
          boundKey: "",
          shotIdx: 0,
          lastZ: "",
          lastOp: "",
          isCenter: false,
        });
        fragment.appendChild(card);
      }
      carouselTrack.innerHTML = "";
      carouselTrack.appendChild(fragment);

      let isActive = false;
      let modalPaused = false;
      let rafId = null;
      let scrollX = 0;
      let velocity = 0;
      let scrollTarget = null;
      let lastInteractionAt = performance.now();
      let entranceStartAt = performance.now();
      let lastFrameAt = performance.now();
      let isScrubbing = false;
      let autoEnabled = !reducedMotionQuery.matches;
      let autoSpeedMultiplier = 1;
      const SPEED_STORAGE_KEY = "sonido_gallery_auto_speed_v1";
      try {
        const savedSpeed = Number(sessionStorage.getItem(SPEED_STORAGE_KEY));
        if (Number.isFinite(savedSpeed) && savedSpeed >= 0.2 && savedSpeed <= 4) {
          autoSpeedMultiplier = savedSpeed;
        }
      } catch {
        // Ignore storage restrictions
      }
      let lastReportedCenter = -1;
      let shotUrlSyncTimer = null;
      let tiltTargetX = 0;
      let tiltTargetY = 0;
      let tiltX = 0;
      let tiltY = 0;

      let cardW = 340;
      let cardH = 460;
      let stride = cardW + GAP;
      let maxRot = 14;
      let maxZ = -120;
      let maxScale = 0.35;
      let viewportW = window.innerWidth;

      // Drag state
      let isDragging = false;
      let dragStartX = 0;
      let dragStartY = 0;
      let dragLastX = 0;
      let dragLastTime = 0;
      let dragVelocity = 0;
      let dragTotalDist = 0;
      let touchAxis = null; // "h" | "v" | null
      let suppressClickUntil = 0;

      function updateAutoButtonUI() {
        if (!carouselAutoBtn) return;
        carouselAutoBtn.setAttribute("aria-pressed", autoEnabled ? "true" : "false");
        if (carouselAutoLabel) {
          carouselAutoLabel.textContent = autoEnabled ? "Auto" : "Paused";
        }
      }
      function updateSpeedUI() {
        if (carouselSpeedInput) {
          carouselSpeedInput.value = String(autoSpeedMultiplier);
        }
        if (carouselSpeedValue) {
          carouselSpeedValue.textContent = `${autoSpeedMultiplier.toFixed(1)}×`;
        }
      }
      updateAutoButtonUI();
      updateSpeedUI();

      function computeMetrics() {
        viewportW = Math.max(320, carouselViewport.clientWidth || window.innerWidth);
        if (viewportW < 640) {
          cardW = 300;
          cardH = 200;
          maxRot = 8;
          maxZ = -60;
          maxScale = 0.22;
        } else if (viewportW < 1024) {
          cardW = 420;
          cardH = 264;
          maxRot = 12;
          maxZ = -95;
          maxScale = 0.28;
        } else {
          cardW = 540;
          cardH = 330;
          maxRot = 14;
          maxZ = -120;
          maxScale = 0.32;
        }
        stride = cardW + GAP;
        carouselViewport.style.height = `${cardH + 72}px`;
        carouselViewport.style.minHeight = `${cardH + 72}px`;
        for (let i = 0; i < slots.length; i++) {
          const el = slots[i].el;
          el.style.width = `${cardW}px`;
          el.style.height = `${cardH}px`;
          el.style.marginLeft = `${-cardW / 2}px`;
          el.style.marginTop = `${-cardH / 2}px`;
        }
      }

      function formatOrdinal(num) {
        return String(num).padStart(2, "0");
      }

      function bindSlot(slot, shotIdx, total) {
        const shot = currentShots[shotIdx];
        if (!shot) return;
        const src = shot.thumb || shot.image;
        const key = `${shotIdx}|${src}|${total}`;
        slot.shotIdx = shotIdx;
        if (slot.boundKey === key) return;
        slot.boundKey = key;

        slot.el.dataset.shotIndex = String(shotIdx);
        slot.el.setAttribute(
          "aria-label",
          `${shot.title || shot.game || "Gallery"} (${shotIdx + 1} / ${total}) を拡大表示`
        );
        slot.img.src = src;
        slot.img.alt = shot.title || `${shot.game || "Gallery"} 画像`;
        const bgUrl = `url("${src.replace(/"/g, '\\"')}")`;
        for (let b = 0; b < slot.blurs.length; b++) {
          slot.blurs[b].style.backgroundImage = bgUrl;
        }
        slot.tag.textContent = shot.game || "Gallery";
        const displayTitle = shot.title || shot.game || "Untitled";
        const displaySub = shot.title
          ? shot.date || shot.caption || ""
          : shot.date || shot.caption || "";
        slot.title.textContent = displayTitle;
        slot.subtitle.textContent = displaySub;
        slot.subtitle.hidden = !displaySub;
        slot.indexEl.textContent = `#${formatOrdinal(shotIdx + 1)}`;
      }

      // #19 Ambient color extractor for 3D carousel center card
      const carouselAmbientCanvas = document.createElement("canvas");
      carouselAmbientCanvas.width = 16;
      carouselAmbientCanvas.height = 16;
      const carouselAmbientCtx = carouselAmbientCanvas.getContext("2d", { willReadFrequently: true });
      const carouselColorCache = new Map();

      function applyCarouselAmbient(imgEl, cacheKey) {
        if (!carouselStage || !carouselAmbientCtx) return;
        if (carouselColorCache.has(cacheKey)) {
          carouselStage.style.setProperty("--carousel-ambient-rgb", carouselColorCache.get(cacheKey));
          return;
        }
        if (!imgEl || !imgEl.complete || !imgEl.naturalWidth) return;
        try {
          carouselAmbientCtx.drawImage(imgEl, 0, 0, 16, 16);
          const pixels = carouselAmbientCtx.getImageData(0, 0, 16, 16).data;
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let wSum = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            const r = pixels[i];
            const g = pixels[i + 1];
            const b = pixels[i + 2];
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const sat = max > 0 ? (max - min) / max : 0;
            const w = 0.25 + sat * 1.4;
            rSum += r * w;
            gSum += g * w;
            bSum += b * w;
            wSum += w;
          }
          if (wSum > 0) {
            const r = Math.min(245, Math.max(48, Math.round(rSum / wSum)));
            const g = Math.min(235, Math.max(48, Math.round(gSum / wSum)));
            const b = Math.min(245, Math.max(58, Math.round(bSum / wSum)));
            const rgb = `${r}, ${g}, ${b}`;
            carouselColorCache.set(cacheKey, rgb);
            carouselStage.style.setProperty("--carousel-ambient-rgb", rgb);
          }
        } catch {
          // Ignore canvas read errors
        }
      }

      function updateHeader(centerShotIdx, total, centerSlot) {
        if (centerShotIdx === lastReportedCenter) return;
        lastReportedCenter = centerShotIdx;
        if (carouselNumEl) {
          carouselNumEl.textContent = `nº ${formatOrdinal(centerShotIdx + 1)}`;
        }
        if (carouselMetaEl) {
          const label =
            currentTab === "game" && currentGame !== "all"
              ? currentGame
              : currentTab.toUpperCase();
          carouselMetaEl.textContent = `${label} · ${total} ITEMS`;
        }
        if (carouselScrubInput && !isScrubbing) {
          carouselScrubInput.max = String(Math.max(0, total - 1));
          carouselScrubInput.value = String(centerShotIdx);
        }
        // #4 Sync current 3D carousel position to URL query (?view=3d&shot=N)
        if (!isPreviewMode && isActive) {
          if (shotUrlSyncTimer) clearTimeout(shotUrlSyncTimer);
          shotUrlSyncTimer = setTimeout(() => {
            shotUrlSyncTimer = null;
            if (!isActive) return;
            const url = new URL(window.location.href);
            url.searchParams.set("view", "3d");
            url.searchParams.set("shot", String(centerShotIdx + 1));
            window.history.replaceState(null, "", url.pathname + url.search + url.hash);
          }, 280);
        }
        if (centerSlot && centerSlot.img) {
          const shot = currentShots[centerShotIdx];
          const key = (shot && (shot.thumb || shot.image)) || String(centerShotIdx);
          if (centerSlot.img.complete && centerSlot.img.naturalWidth > 0) {
            applyCarouselAmbient(centerSlot.img, key);
          } else {
            centerSlot.img.addEventListener(
              "load",
              () => {
                if (lastReportedCenter === centerShotIdx) {
                  applyCarouselAmbient(centerSlot.img, key);
                }
              },
              { once: true }
            );
          }
        }
      }

      function renderFrame(now) {
        const total = currentShots.length;
        if (!isActive || total === 0) {
          rafId = null;
          return;
        }

        const dtNorm = Math.min(2.5, Math.max(0.25, (now - lastFrameAt) / 16.6667));
        lastFrameAt = now;

        if (document.hidden) {
          rafId = requestAnimationFrame(renderFrame);
          return;
        }

        // 1. Smooth scroll target lerp (runs even while modal is open so background syncs)
        if (scrollTarget !== null) {
          const diff = scrollTarget - scrollX;
          if (Math.abs(diff) < 0.5) {
            scrollX = scrollTarget;
            scrollTarget = null;
          } else {
            scrollX += diff * (1 - Math.pow(0.88, dtNorm));
          }
          velocity = 0;
        } else if (!isDragging && !modalPaused) {
          // 2. Momentum + spring snap + gentle auto-scroll (frame-rate independent via dtNorm)
          scrollX += velocity * dtNorm;
          velocity *= Math.pow(FRICTION, dtNorm);
          const idleMs = now - lastInteractionAt;
          if (Math.abs(velocity) < 0.8 && idleMs < AUTO_DELAY) {
            const nearest = Math.round(scrollX / stride) * stride;
            velocity += (nearest - scrollX) * SNAP_STRENGTH * dtNorm;
            if (Math.abs(nearest - scrollX) < 0.15 && Math.abs(velocity) < 0.05) {
              scrollX = nearest;
              velocity = 0;
            }
          } else if (autoEnabled && !reducedMotionQuery.matches && idleMs >= AUTO_DELAY && Math.abs(velocity) < 0.3) {
            scrollX += AUTO_SPEED * autoSpeedMultiplier * dtNorm;
          }
        }

        // 3. Assign virtualized slots around center index
        const centerVirtual = Math.round(scrollX / stride);
        const centerShotIdx = ((centerVirtual % total) + total) % total;
        const centerSlot = slots[((centerVirtual % POOL_SIZE) + POOL_SIZE) % POOL_SIZE];
        updateHeader(centerShotIdx, total, centerSlot);

        // Smooth center card 3D pointer tilt (#25)
        tiltX += (tiltTargetX - tiltX) * Math.min(1, 0.14 * dtNorm);
        tiltY += (tiltTargetY - tiltY) * Math.min(1, 0.14 * dtNorm);

        const elapsedSec = (now - entranceStartAt) / 1000;
        const skipEntrance = reducedMotionQuery.matches;

        for (let offset = -HALF_POOL; offset <= HALF_POOL; offset++) {
          const vIdx = centerVirtual + offset;
          const slotIdx = ((vIdx % POOL_SIZE) + POOL_SIZE) % POOL_SIZE;
          const slot = slots[slotIdx];
          const shotIdx = ((vIdx % total) + total) % total;

          bindSlot(slot, shotIdx, total);

          const visualPos = vIdx * stride - scrollX;
          const distNorm = visualPos / (viewportW * 0.55);
          const absDist = Math.min(Math.abs(distNorm), 1.5);

          const nextCenter = absDist < 0.32;
          const rotateY = -distNorm * maxRot + (nextCenter && !isDragging ? tiltX * 3.2 : 0);
          const rotateX = nextCenter && !isDragging ? -tiltY * 3.0 : 0;
          const translateZ = absDist * maxZ;
          const depthScale = 1 - absDist * maxScale;

          let yOffset = 0;
          let entranceScale = 1;
          let opacity = 1;
          if (!skipEntrance) {
            const cardStart = 0.08 + Math.abs(offset) * 0.055;
            const progress = Math.max(0, Math.min(1, (elapsedSec - cardStart) / 0.72));
            const ease = 1 - Math.pow(1 - progress, 4);
            yOffset = (1 - ease) * 52;
            entranceScale = 0.94 + ease * 0.06;
            opacity = ease;
          }

          const finalScale = Math.max(0.45, depthScale * entranceScale);
          slot.el.style.transform = `translate3d(${visualPos.toFixed(2)}px, ${yOffset.toFixed(2)}px, ${translateZ.toFixed(2)}px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(${finalScale.toFixed(4)})`;

          const opStr = opacity.toFixed(3);
          if (slot.lastOp !== opStr) {
            slot.lastOp = opStr;
            slot.el.style.opacity = opStr;
          }

          const zStr = String(Math.round((1.5 - absDist) * 100));
          if (slot.lastZ !== zStr) {
            slot.lastZ = zStr;
            slot.el.style.zIndex = zStr;
          }

          if (slot.isCenter !== nextCenter) {
            slot.isCenter = nextCenter;
            slot.el.classList.toggle("is-center", nextCenter);
          }

          const shineOffset = (visualPos / viewportW) * 200 + (nextCenter ? tiltX * 26 : 0);
          const shineOpacity = Math.max(0.08, 0.85 - absDist * 0.55);
          slot.shine.style.opacity = shineOpacity.toFixed(2);
          slot.shine.style.transform = `translate3d(${shineOffset.toFixed(1)}px, 0, 0)`;
        }

        rafId = requestAnimationFrame(renderFrame);
      }

      function startLoop() {
        if (rafId === null) {
          rafId = requestAnimationFrame(renderFrame);
        }
      }

      function stopLoop() {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      }

      function startDrag(clientX, clientY) {
        isDragging = true;
        dragStartX = clientX;
        dragStartY = clientY;
        dragLastX = clientX;
        dragLastTime = performance.now();
        dragVelocity = 0;
        dragTotalDist = 0;
        touchAxis = null;
        velocity = 0;
        scrollTarget = null;
        lastInteractionAt = performance.now();
        carouselViewport.classList.add("is-dragging");
      }

      function moveDrag(clientX, clientY, isTouch) {
        if (!isDragging) return false;
        if (isTouch && touchAxis === null) {
          const dx0 = Math.abs(clientX - dragStartX);
          const dy0 = Math.abs(clientY - dragStartY);
          if (dx0 < 8 && dy0 < 8) return false;
          touchAxis = dx0 > dy0 * 1.2 ? "h" : "v";
        }
        if (isTouch && touchAxis === "v") return false;

        const now = performance.now();
        const dt = Math.max(8, now - dragLastTime);
        const dx = clientX - dragLastX;
        scrollX -= dx;
        dragVelocity = (-dx / dt) * 16;
        dragTotalDist += Math.abs(dx);
        dragLastX = clientX;
        dragLastTime = now;
        lastInteractionAt = now;
        return true;
      }

      function endDrag() {
        if (!isDragging) return;
        isDragging = false;
        carouselViewport.classList.remove("is-dragging");
        velocity = Math.max(-45, Math.min(45, dragVelocity));
        lastInteractionAt = performance.now();
        if (dragTotalDist > 5) {
          suppressClickUntil = performance.now() + 260;
        }
      }

      // Mouse events
      carouselViewport.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        startDrag(e.clientX, e.clientY);
      });
      window.addEventListener("mousemove", (e) => {
        if (!isDragging) return;
        moveDrag(e.clientX, e.clientY, false);
      });
      window.addEventListener("mouseup", () => {
        if (isDragging) endDrag();
      });
      window.addEventListener("blur", () => {
        if (isDragging) endDrag();
      });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && isDragging) endDrag();
      });

      // Touch events (axis-locked)
      carouselViewport.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length !== 1) return;
          startDrag(e.touches[0].clientX, e.touches[0].clientY);
        },
        { passive: true }
      );
      carouselViewport.addEventListener(
        "touchmove",
        (e) => {
          if (!isDragging || e.touches.length !== 1) return;
          const consumed = moveDrag(e.touches[0].clientX, e.touches[0].clientY, true);
          if (consumed) e.preventDefault();
        },
        { passive: false }
      );
      carouselViewport.addEventListener(
        "touchend",
        () => {
          if (isDragging) endDrag();
        },
        { passive: true }
      );
      carouselViewport.addEventListener(
        "touchcancel",
        () => {
          if (isDragging) endDrag();
        },
        { passive: true }
      );

      // Horizontal wheel capture (leave vertical wheel untouched for page scrolling)
      carouselViewport.addEventListener(
        "wheel",
        (e) => {
          if (!isActive || modalPaused) return;
          if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 0.5 && Math.abs(e.deltaX) > 1) {
            e.preventDefault();
            scrollTarget = null;
            scrollX += e.deltaX * 0.85;
            velocity = Math.max(-28, Math.min(28, e.deltaX * 0.2));
            lastInteractionAt = performance.now();
          }
        },
        { passive: false }
      );

      // Card click -> FLIP Lightbox open
      carouselTrack.addEventListener("click", (e) => {
        if (performance.now() < suppressClickUntil) {
          e.preventDefault();
          return;
        }
        const card = e.target.closest(".momentum-card");
        if (!card) return;
        const idx = Number(card.dataset.shotIndex);
        if (Number.isNaN(idx)) return;
        const rect = card.getBoundingClientRect();
        openLightbox(idx, rect);
      });

      function stepBy(delta) {
        if (!isActive || currentShots.length === 0) return;
        const base = scrollTarget !== null ? scrollTarget : Math.round(scrollX / stride) * stride;
        scrollTarget = base + delta * stride;
        lastInteractionAt = performance.now();
      }

      if (carouselPrevBtn) {
        carouselPrevBtn.addEventListener("click", () => stepBy(-1));
      }
      if (carouselNextBtn) {
        carouselNextBtn.addEventListener("click", () => stepBy(1));
      }
      if (carouselAutoBtn) {
        carouselAutoBtn.addEventListener("click", () => {
          autoEnabled = !autoEnabled;
          lastInteractionAt = performance.now() - (autoEnabled ? AUTO_DELAY : 0);
          updateAutoButtonUI();
        });
      }
      if (carouselSpeedInput) {
        carouselSpeedInput.addEventListener("input", (e) => {
          const next = Number(e.target.value);
          if (!Number.isFinite(next)) return;
          autoSpeedMultiplier = Math.max(0.2, Math.min(4, next));
          updateSpeedUI();
          try {
            sessionStorage.setItem(SPEED_STORAGE_KEY, String(autoSpeedMultiplier));
          } catch {
            // Ignore storage restrictions
          }
          if (autoEnabled) {
            lastInteractionAt = performance.now() - AUTO_DELAY;
          }
        });
      }
      if (carouselSpeedValue) {
        carouselSpeedValue.addEventListener("click", (e) => {
          e.preventDefault();
          autoSpeedMultiplier = 1;
          updateSpeedUI();
          try {
            sessionStorage.setItem(SPEED_STORAGE_KEY, "1");
          } catch {
            // Ignore storage restrictions
          }
          if (autoEnabled) {
            lastInteractionAt = performance.now() - AUTO_DELAY;
          }
        });
      }
      if (carouselScrubInput) {
        carouselScrubInput.addEventListener("pointerdown", () => {
          isScrubbing = true;
        });
        carouselScrubInput.addEventListener("pointerup", () => {
          isScrubbing = false;
        });
        carouselScrubInput.addEventListener("change", () => {
          isScrubbing = false;
        });
        carouselScrubInput.addEventListener("input", (e) => {
          const total = currentShots.length;
          if (!isActive || total === 0) return;
          const targetIdx = Math.max(0, Math.min(total - 1, Number(e.target.value) || 0));
          const baseCycle = Math.floor(Math.round(scrollX / stride) / total) * total;
          scrollTarget = (baseCycle + targetIdx) * stride;
          lastInteractionAt = performance.now();
        });
      }

      // Keyboard navigation when 3D carousel is active and lightbox is closed
      window.addEventListener("keydown", (e) => {
        if (!isActive || modalPaused) return;
        if (lightbox && !lightbox.hidden) return;
        const tag = document.activeElement ? document.activeElement.tagName : "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (e.key === " ") {
          if (tag === "BUTTON" && document.activeElement) document.activeElement.blur();
          e.preventDefault();
          autoEnabled = !autoEnabled;
          lastInteractionAt = performance.now() - (autoEnabled ? AUTO_DELAY : 0);
          updateAutoButtonUI();
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepBy(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          stepBy(1);
        }
      });

      window.addEventListener(
        "resize",
        () => {
          if (!isActive) return;
          const currentVirtual = scrollX / stride;
          computeMetrics();
          scrollX = currentVirtual * stride;
          scrollTarget = null;
        },
        { passive: true }
      );

      // #25 Pointer tilt tracking on 3D carousel viewport
      if (!reducedMotionQuery.matches) {
        carouselViewport.addEventListener(
          "pointermove",
          (e) => {
            if (!isActive || isDragging || e.pointerType === "touch") return;
            const rect = carouselViewport.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
            const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
            tiltTargetX = Math.max(-1, Math.min(1, nx));
            tiltTargetY = Math.max(-1, Math.min(1, ny));
          },
          { passive: true }
        );
        carouselViewport.addEventListener("pointerleave", () => {
          tiltTargetX = 0;
          tiltTargetY = 0;
        });
      }

      return {
        activate() {
          isActive = true;
          document.body.dataset.carousel3dActive = "1";
          window.dispatchEvent(new Event("sonido:bg-pause-sync"));
          computeMetrics();
          if (
            typeof window.__sonidoInitialCarouselShot === "number" &&
            currentShots.length > 0
          ) {
            const clamped = Math.max(
              0,
              Math.min(currentShots.length - 1, window.__sonidoInitialCarouselShot)
            );
            scrollX = clamped * stride;
            window.__sonidoInitialCarouselShot = null;
          }
          lastFrameAt = performance.now();
          entranceStartAt = performance.now();
          lastInteractionAt = performance.now();
          lastReportedCenter = -1;
          for (let i = 0; i < slots.length; i++) {
            slots[i].boundKey = "";
          }
          startLoop();
        },
        deactivate() {
          isActive = false;
          if (shotUrlSyncTimer) {
            clearTimeout(shotUrlSyncTimer);
            shotUrlSyncTimer = null;
          }
          delete document.body.dataset.carousel3dActive;
          window.dispatchEvent(new Event("sonido:bg-pause-sync"));
          stopLoop();
        },
        resetData() {
          scrollX = 0;
          velocity = 0;
          scrollTarget = null;
          lastReportedCenter = -1;
          entranceStartAt = performance.now();
          lastInteractionAt = performance.now();
          for (let i = 0; i < slots.length; i++) {
            slots[i].boundKey = "";
          }
          if (isActive && currentShots.length > 0) {
            computeMetrics();
            startLoop();
          }
        },
        setModalPaused(paused) {
          modalPaused = paused;
          if (!paused) {
            lastInteractionAt = performance.now();
          }
        },
        syncToShot(targetShotIdx, directionHint = 0) {
          const total = currentShots.length;
          if (!isActive || total === 0) return;
          const currentVirtual =
            scrollTarget !== null ? Math.round(scrollTarget / stride) : Math.round(scrollX / stride);
          const currentShot = ((currentVirtual % total) + total) % total;
          let diff = targetShotIdx - currentShot;
          if (directionHint > 0 && diff <= 0) diff += total;
          else if (directionHint < 0 && diff >= 0) diff -= total;
          else {
            if (diff > total / 2) diff -= total;
            if (diff < -total / 2) diff += total;
          }
          scrollTarget = (currentVirtual + diff) * stride;
          lastInteractionAt = performance.now();
        },
      };
    }

    momentumCarousel = createMomentumCarousel();

    function syncYearFilterOptions() {
      if (!galleryYear || !galleryYearWrap) return;
      let scope =
        currentTab === "all"
          ? allMedia
          : allMedia.filter((item) => item._kind === currentTab);
      if (currentTab === "game" && currentGame && currentGame !== "all") {
        scope = scope.filter((s) => s.game === currentGame);
      }
      const years = Array.from(
        new Set(
          scope
            .map((m) => (m.date || "").slice(0, 4))
            .filter((y) => /^20\d{2}$/.test(y))
        )
      ).sort((a, b) => b.localeCompare(a));

      if (years.length > 1) {
        galleryYearWrap.hidden = false;
        galleryYear.innerHTML = [
          `<option value="all">すべての年</option>`,
          ...years.map((y) => `<option value="${y}">${y} 年</option>`),
        ].join("");
        if (!years.includes(currentYear)) {
          currentYear = "all";
        }
        galleryYear.value = currentYear;
      } else {
        galleryYearWrap.hidden = true;
        currentYear = "all";
        galleryYear.value = "all";
      }
    }

    function syncGameFilterVisibility() {
      if (!galleryFilter || !galleryFilterWrap) return;
      const games = Array.from(new Set(screenshots.map((s) => s.game).filter(Boolean)));
      const shouldShow = currentTab === "game" && games.length > 1;
      galleryFilterWrap.hidden = !shouldShow;
      if (!shouldShow) {
        currentGame = "all";
        galleryFilter.value = "all";
      }
      syncYearFilterOptions();
    }

    function renderGallery() {
      let filtered =
        currentTab === "all"
          ? [...allMedia]
          : allMedia.filter((item) => item._kind === currentTab);

      if (currentTab === "game" && currentGame && currentGame !== "all") {
        filtered = filtered.filter((s) => s.game === currentGame);
      }

      if (currentYear && currentYear !== "all") {
        filtered = filtered.filter((s) => (s.date || "").startsWith(currentYear));
      }

      filtered.sort((a, b) =>
        currentSort === "oldest"
          ? (a.date || "").localeCompare(b.date || "")
          : (b.date || "").localeCompare(a.date || "")
      );

      currentShots = filtered;
      visibleCount = INITIAL_VISIBLE;
      paintGalleryCards();
      if (momentumCarousel) {
        momentumCarousel.resetData();
      }
      applyGalleryViewMode();
    }

    if (galleryViewBtns.length > 0) {
      galleryViewBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextView = btn.getAttribute("data-gallery-view");
          if (!nextView || nextView === currentView) return;
          currentView = nextView;
          saveGalleryState();
          paintGalleryCards();
          applyGalleryViewMode();
        });
      });
    }

    galleryTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const nextTab = tab.getAttribute("data-gallery-tab");
        if (!nextTab) return;
        currentTab = nextTab;
        galleryTabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", active ? "true" : "false");
        });
        updateGalleryIndicator();
        syncGameFilterVisibility();
        saveGalleryState();
        renderGallery();
      });
    });

    if (galleryMoreBtn) {
      galleryMoreBtn.addEventListener("click", () => {
        if (visibleCount < currentShots.length) {
          visibleCount = Math.min(visibleCount + STEP_VISIBLE, currentShots.length);
          paintGalleryCards(true);
        } else {
          visibleCount = INITIAL_VISIBLE;
          paintGalleryCards(false);
        }
      });
    }

    restoreGalleryState();

    if (galleryTabs.length > 0) {
      galleryTabs.forEach((t) => {
        const key = t.getAttribute("data-gallery-tab");
        if (key === "photo") t.hidden = photos.length === 0;
        if (key === "art") t.hidden = art.length === 0;
        const active = key === currentTab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      updateGalleryIndicator();
    }

    // #13 Year Filter (dynamically scoped to current tab & game)
    if (galleryYear && galleryYearWrap) {
      galleryYear.addEventListener("change", (e) => {
        currentYear = e.target.value;
        saveGalleryState();
        renderGallery();
      });
      syncYearFilterOptions();
    }

    // #18 Gallery Grid Density
    if (galleryDensity && galleryGrid) {
      galleryDensity.value = currentDensity;
      galleryGrid.style.setProperty("--gallery-cols", currentDensity);
      galleryDensity.addEventListener("change", (e) => {
        currentDensity = e.target.value;
        galleryGrid.style.setProperty("--gallery-cols", currentDensity);
        saveGalleryState();
      });
    }

    if (galleryFilter && galleryFilterWrap) {
      const games = Array.from(new Set(screenshots.map((s) => s.game).filter(Boolean)));
      if (games.length > 1) {
        galleryFilter.innerHTML = [
          `<option value="all">すべてのゲーム (${screenshots.length})</option>`,
          ...games.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`),
        ].join("");
        if (games.includes(currentGame)) {
          galleryFilter.value = currentGame;
        } else {
          currentGame = "all";
        }
        galleryFilter.addEventListener("change", (e) => {
          currentGame = e.target.value;
          syncYearFilterOptions();
          saveGalleryState();
          renderGallery();
        });
      }
      syncGameFilterVisibility();
    }

    if (gallerySort) {
      gallerySort.value = currentSort;
      gallerySort.addEventListener("change", (e) => {
        currentSort = e.target.value;
        saveGalleryState();
        renderGallery();
      });
    }

    if (galleryGrid) {
      galleryGrid.addEventListener("click", (e) => {
        const card = e.target.closest(".gallery-card");
        if (!card) return;
        const idx = Number(card.getAttribute("data-shot-index"));
        if (!Number.isNaN(idx)) openLightbox(idx);
      });
    }

    if (lightboxShare) {
      lightboxShare.addEventListener("click", async () => {
        try {
          await copyTextWithFallback(window.location.href);
          lightboxShare.classList.add("is-copied");
          setTimeout(() => lightboxShare.classList.remove("is-copied"), 1400);
        } catch {
          // Clipboard copy unavailable
        }
      });
    }

    // #21 Lightbox Ambient Color Extraction
    const ambientCanvas = document.createElement("canvas");
    ambientCanvas.width = 16;
    ambientCanvas.height = 16;
    const ambientCtx = ambientCanvas.getContext("2d", { willReadFrequently: true });

    function updateLightboxAmbientColor(imgEl) {
      if (!lightbox || !ambientCtx || !imgEl || !imgEl.naturalWidth) return;
      try {
        ambientCtx.drawImage(imgEl, 0, 0, 16, 16);
        const pixels = ambientCtx.getImageData(0, 0, 16, 16).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max > 0 ? (max - min) / max : 0;
          const weight = 0.25 + sat * 1.4;
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          weightSum += weight;
        }
        if (weightSum > 0) {
          const r = Math.min(245, Math.max(48, Math.round(rSum / weightSum)));
          const g = Math.min(235, Math.max(48, Math.round(gSum / weightSum)));
          const b = Math.min(245, Math.max(58, Math.round(bSum / weightSum)));
          lightbox.style.setProperty("--ambient-rgb", `${r}, ${g}, ${b}`);
        }
      } catch {
        lightbox.style.setProperty("--ambient-rgb", "245, 235, 210");
      }
    }

    if (lightboxImg && lightboxMedia) {
      lightboxImg.addEventListener("error", () => {
        lightboxMedia.classList.add("is-img-fallback");
        if (lightboxRetry) lightboxRetry.hidden = false;
      });
      lightboxImg.addEventListener("load", () => {
        lightboxMedia.classList.remove("is-img-fallback");
        if (lightboxRetry) lightboxRetry.hidden = true;
        updateLightboxAmbientColor(lightboxImg);
      });
    }

    if (lightboxRetry && lightboxImg) {
      lightboxRetry.addEventListener("click", () => {
        const item = currentShots[activeShotIndex];
        if (!item || !item.image) return;
        if (lightboxMedia) lightboxMedia.classList.remove("is-img-fallback");
        lightboxRetry.hidden = true;
        const sep = item.image.includes("?") ? "&" : "?";
        lightboxImg.src = `${item.image}${sep}retry=${Date.now()}`;
      });
    }

    // #4 Infinite Scroll on Dedicated Gallery Page (#1 diff append)
    if (!isPreviewMode && galleryActions && typeof IntersectionObserver !== "undefined") {
      const infiniteObserver = new IntersectionObserver(
        (entries) => {
          if (entries[0] && entries[0].isIntersecting && visibleCount < currentShots.length) {
            visibleCount = Math.min(visibleCount + STEP_VISIBLE, currentShots.length);
            paintGalleryCards(true);
          }
        },
        { rootMargin: "240px 0px" }
      );
      infiniteObserver.observe(galleryActions);
    }

    if (lightboxPlay) lightboxPlay.addEventListener("click", toggleSlideshow);
    if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
    if (lightboxPrev) {
      lightboxPrev.addEventListener("click", () => {
        stopSlideshow();
        stepLightbox(-1);
      });
    }
    if (lightboxNext) {
      lightboxNext.addEventListener("click", () => {
        stopSlideshow();
        stepLightbox(1);
      });
    }
    if (lightboxStrip) {
      lightboxStrip.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-strip-index]");
        if (!btn) return;
        const idx = Number(btn.getAttribute("data-strip-index"));
        if (Number.isNaN(idx)) return;
        stopSlideshow();
        activeShotIndex = idx;
        updateLightbox();
        animateLightboxCrossfade();
        if (momentumCarousel && currentView === "carousel") {
          momentumCarousel.syncToShot(activeShotIndex, 0);
        }
      });
    }

    // Lightbox touch swipe + backdrop click + focus trap
    if (lightbox) {
      let touchStartX = 0;
      let touchStartY = 0;
      lightbox.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length === 1) {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
          }
        },
        { passive: true }
      );
      lightbox.addEventListener(
        "touchend",
        (e) => {
          if (e.changedTouches.length !== 1) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
            stopSlideshow();
            stepLightbox(dx < 0 ? 1 : -1);
          }
        },
        { passive: true }
      );
      lightbox.addEventListener("click", (e) => {
        if (e.target === lightbox) closeLightbox();
      });
    }

    window.addEventListener("keydown", (e) => {
      if (!lightbox || lightbox.hidden || !lightbox.classList.contains("is-open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === " " && document.activeElement && document.activeElement.tagName !== "BUTTON" && document.activeElement.tagName !== "A") {
        e.preventDefault();
        toggleSlideshow();
      }
      if (e.key === "ArrowLeft") {
        stopSlideshow();
        stepLightbox(-1);
      }
      if (e.key === "ArrowRight") {
        stopSlideshow();
        stepLightbox(1);
      }
      if (e.key === "Tab") {
        const focusables = Array.from(
          lightbox.querySelectorAll('button:not([hidden]), a[href]:not([hidden])')
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // Global image error fallback for gallery cards & film posters
    document.addEventListener(
      "error",
      (e) => {
        const img = e.target;
        if (!img || img.tagName !== "IMG") return;
        if (img.classList.contains("gallery-thumb") && img.parentElement) {
          img.parentElement.classList.add("is-img-fallback");
        } else if (img.classList.contains("film-poster")) {
          img.style.opacity = "0.25";
        }
      },
      true
    );

    renderGallery();

    // Auto-open lightbox if URL contains ?photo=... (reset stale filter if needed, auto-expand visibleCount)
    const initialPhotoParam = new URLSearchParams(window.location.search).get("photo");
    if (initialPhotoParam) {
      let targetIdx = currentShots.findIndex((s) => matchesPhotoParam(s, initialPhotoParam));
      if (
        targetIdx < 0 &&
        !isPreviewMode &&
        allMedia.some((s) => matchesPhotoParam(s, initialPhotoParam))
      ) {
        currentTab = "all";
        currentGame = "all";
        currentYear = "all";
        galleryTabs.forEach((t) => {
          const active = t.getAttribute("data-gallery-tab") === "all";
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", active ? "true" : "false");
        });
        updateGalleryIndicator();
        if (galleryFilter) galleryFilter.value = "all";
        if (galleryYear) galleryYear.value = "all";
        syncGameFilterVisibility();
        saveGalleryState();
        renderGallery();
        targetIdx = currentShots.findIndex((s) => matchesPhotoParam(s, initialPhotoParam));
      }
      if (targetIdx >= 0) {
        if (!isPreviewMode && targetIdx >= visibleCount) {
          visibleCount = Math.min(currentShots.length, targetIdx + 1);
          paintGalleryCards();
        }
        const targetCard = galleryGrid
          ? galleryGrid.querySelector(`[data-shot-index="${targetIdx}"]`)
          : null;
        if (momentumCarousel && currentView === "carousel") {
          momentumCarousel.syncToShot(targetIdx, 0);
        }
        openLightbox(targetIdx);
        if (targetCard) {
          lastFocusedBeforeLightbox = targetCard;
        }
      }
    }

    // Note profile CTA
    const notePlatform = platforms.find((p) => p.id === "note");
    const noteProfileLink = document.getElementById("note-profile-link");
    if (noteProfileLink && notePlatform) {
      noteProfileLink.href = notePlatform.url;
    }

    // Footer links (+ #23 RSS link)
    const footerLinks = document.getElementById("footer-links");
    if (footerLinks) {
      const platformHtml = platforms
        .map(
          (p) => `
            <a class="footer-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
              ${escapeHtml(p.name)}
            </a>
          `
        )
        .join("");
      const rssLinkHtml = `
        <a class="footer-link footer-rss-link" href="./feed.xml" target="_blank" rel="noopener noreferrer" aria-label="RSS フィード">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 11a9 9 0 0 1 9 9" />
            <path d="M4 4a16 16 0 0 1 16 16" />
            <circle cx="5" cy="19" r="1" fill="currentColor" />
          </svg>
          <span>RSS</span>
        </a>
      `;
      footerLinks.innerHTML = platformHtml + rssLinkHtml;
    }

    // List-Detail for Note Articles
    const notesList = document.getElementById("notes-list");
    const notesCount = document.getElementById("notes-count");
    const notesEmpty = document.getElementById("notes-empty");
    const searchInput = document.getElementById("note-search");
    const detailPanel = document.getElementById("note-detail");
    const detailDate = document.getElementById("detail-date");
    const detailNewBadge = document.getElementById("detail-new-badge");
    const detailReadTime = document.getElementById("detail-read-time");
    const detailTitle = document.getElementById("detail-title");
    const detailTagsEl = document.getElementById("detail-tags");
    const detailSummary = document.getElementById("detail-summary");
    const detailUrl = document.getElementById("detail-url");
    const detailCopyUrl = document.getElementById("detail-copy-url");
    const detailCoverWrap = document.getElementById("detail-cover-wrap");
    const detailCoverImg = document.getElementById("detail-cover");
    const detailPager = document.getElementById("detail-pager");
    const detailPrevBtn = document.getElementById("detail-prev");
    const detailNextBtn = document.getElementById("detail-next");
    const detailPagerPos = document.getElementById("detail-pager-pos");
    const notesSortSelect = document.getElementById("notes-sort");
    const notesYearWrap = document.getElementById("notes-year-wrap");
    const notesYearSelect = document.getElementById("notes-year");
    const notesTagsBar = document.getElementById("notes-tags");
    const notesViewBtns = document.querySelectorAll("[data-notes-view]");
    const notesListDetail = document.getElementById("notes-list-detail");
    const notesCardsGrid = document.getElementById("notes-cards");
    const notesCardsEmpty = document.getElementById("notes-cards-empty");
    const isDedicatedNotesPage = pageTitle === "Note";
    const NOTES_VIEW_STORAGE_KEY = "sonido_notes_view_v1";
    let activeNoteUrl = "";

    const NOTE_TAG_RULES = [
      { tag: "Windows", re: /windows|win32|スクショ|画面録画/i },
      { tag: "SNS", re: /sns|tweetdeck|マルチカラム|bluesky|mastodon|misskey/i },
      { tag: "Spotify", re: /spotify|音楽|ミニプレイヤー/i },
      { tag: "AI", re: /\bai\b|gemini|背景透過/i },
      { tag: "ゲーム", re: /ゲーム|vrchat|ff14/i },
      { tag: "個人開発", re: /自作|作りました|アプリ|開発/i },
    ];

    function extractNoteTags(item) {
      const text = `${item.title || ""} ${item.summary || ""}`;
      const matched = [];
      NOTE_TAG_RULES.forEach((rule) => {
        if (rule.re.test(text)) matched.push(rule.tag);
      });
      return matched.length > 0 ? matched.slice(0, 4) : ["記事"];
    }

    function getNoteSlug(url) {
      const m = String(url || "").match(/\/n\/([a-zA-Z0-9_-]+)/);
      return m ? m[1] : "";
    }

    function isRecentNoteDate(dateStr) {
      const m = String(dateStr || "").match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
      if (!m) return false;
      const pubMs = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      const diffDays = (Date.now() - pubMs) / (1000 * 60 * 60 * 24);
      return diffDays >= -1 && diffDays <= 14;
    }

    const indexedNotes = notes.map((item, idx) => {
      const tags = extractNoteTags(item);
      return {
        ...item,
        _id: idx,
        _slug: getNoteSlug(item.url),
        _tags: tags,
        _isNew: isRecentNoteDate(item.date),
        _searchHaystack: normalizeSearchText(
          `${item.title || ""} ${item.summary || ""} ${item.date || ""} ${tags.join(" ")}`
        ),
      };
    });

    let filteredNotes = [...indexedNotes];
    let selectedId = indexedNotes.length > 0 ? indexedNotes[0]._id : -1;
    let activeTokens = [];
    let currentNoteSort = "newest";
    let currentNoteYear = "all";
    let currentNoteTag = "all";
    let currentNoteView = "list";
    let lastRenderedDetailId = -1;

    function syncNotesPageQuery() {
      if (!isDedicatedNotesPage) return;
      const activeItem = filteredNotes.find((n) => n._id === selectedId);
      const qVal = searchInput ? searchInput.value.trim() : "";
      syncQueryParams({
        q: qVal || null,
        tag: currentNoteTag !== "all" ? currentNoteTag : null,
        year: currentNoteYear !== "all" ? currentNoteYear : null,
        sort: currentNoteSort !== "newest" ? currentNoteSort : null,
        view: currentNoteView === "cards" ? "cards" : null,
        note: activeItem && activeItem._slug && indexedNotes[0] && selectedId !== indexedNotes[0]._id ? activeItem._slug : null,
      });
    }

    function applyNotesViewMode() {
      if (!isDedicatedNotesPage) return;
      const isCards = currentNoteView === "cards";
      notesViewBtns.forEach((btn) => {
        const active = btn.getAttribute("data-notes-view") === currentNoteView;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
      if (notesListDetail) notesListDetail.hidden = isCards;
      if (notesCardsGrid) notesCardsGrid.hidden = !isCards || filteredNotes.length === 0;
      if (notesCardsEmpty) notesCardsEmpty.hidden = !isCards || filteredNotes.length > 0;
    }

    function highlightText(raw, tokens) {
      const text = String(raw || "");
      if (!tokens || tokens.length === 0) return escapeHtml(text);

      // Build normalized string with index mapping back to original characters
      const normChars = [];
      const origIndices = [];
      for (let i = 0; i < text.length; i++) {
        const n = normalizeSearchText(text[i]);
        for (let j = 0; j < n.length; j++) {
          normChars.push(n[j]);
          origIndices.push(i);
        }
      }
      const normStr = normChars.join("");
      const marks = new Array(text.length).fill(false);

      for (const token of tokens) {
        if (!token) continue;
        let pos = normStr.indexOf(token);
        while (pos !== -1) {
          const startOrig = origIndices[pos];
          const endOrig = origIndices[pos + token.length - 1];
          for (let k = startOrig; k <= endOrig; k++) marks[k] = true;
          pos = normStr.indexOf(token, pos + 1);
        }
      }

      let out = "";
      let inMark = false;
      for (let i = 0; i < text.length; i++) {
        if (marks[i] && !inMark) {
          out += '<mark class="search-hit">';
          inMark = true;
        } else if (!marks[i] && inMark) {
          out += "</mark>";
          inMark = false;
        }
        out += escapeHtml(text[i]);
      }
      if (inMark) out += "</mark>";
      return out;
    }

    function renderDetail(item) {
      if (!detailPanel) return;
      if (!item) {
        detailPanel.hidden = true;
        activeNoteUrl = "";
        return;
      }
      detailPanel.hidden = false;
      activeNoteUrl = item.url || "";
      if (lastRenderedDetailId !== item._id) {
        lastRenderedDetailId = item._id;
        detailPanel.classList.remove("is-switching");
        void detailPanel.offsetWidth;
        detailPanel.classList.add("is-switching");
      }
      if (detailCoverWrap && detailCoverImg) {
        if (item.thumbnail) {
          detailCoverImg.src = item.thumbnail;
          detailCoverImg.alt = `${item.title} アイキャッチ`;
          detailCoverWrap.style.setProperty("--note-cover", `url("${item.thumbnail.replace(/"/g, '\\"')}")`);
          detailCoverWrap.hidden = false;
        } else {
          detailCoverWrap.hidden = true;
          detailCoverImg.src = "";
        }
      }
      if (detailNewBadge) detailNewBadge.hidden = !item._isNew;
      if (detailDate) detailDate.innerHTML = highlightText(item.date, activeTokens);
      if (detailReadTime) {
        const chars = String(item.summary || "").length + String(item.title || "").length;
        const mins = Math.max(2, Math.round(chars / 45));
        detailReadTime.textContent = `Note 記事 · 読了目安 約 ${mins} 分（抜粋 ${chars} 字）`;
      }
      if (detailTitle) detailTitle.innerHTML = highlightText(item.title, activeTokens);
      if (detailTagsEl) {
        if (item._tags && item._tags.length > 0) {
          detailTagsEl.hidden = false;
          detailTagsEl.innerHTML = item._tags
            .map((t) => `<span class="detail-tag-chip">${escapeHtml(t)}</span>`)
            .join("");
        } else {
          detailTagsEl.hidden = true;
        }
      }
      if (detailSummary) detailSummary.innerHTML = highlightText(item.summary, activeTokens);
      if (detailUrl) detailUrl.href = item.url;
      if (detailPager && detailPrevBtn && detailNextBtn) {
        const curIdx = filteredNotes.findIndex((n) => n._id === item._id);
        const showPager = filteredNotes.length > 1 && curIdx >= 0;
        detailPager.hidden = !showPager;
        if (showPager) {
          detailPrevBtn.disabled = curIdx <= 0;
          detailNextBtn.disabled = curIdx >= filteredNotes.length - 1;
          if (detailPagerPos) {
            detailPagerPos.textContent = `${curIdx + 1} / ${filteredNotes.length}`;
          }
        }
      }
    }

    function renderNotes(query) {
      if (!notesList) return;
      const tokens = normalizeSearchText(query)
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      activeTokens = tokens;

      filteredNotes = indexedNotes.filter((n) => {
        if (currentNoteTag !== "all" && !(n._tags || []).includes(currentNoteTag)) return false;
        if (currentNoteYear !== "all" && !(n.date || "").startsWith(currentNoteYear)) return false;
        if (tokens.length > 0 && !tokens.every((token) => n._searchHaystack.includes(token))) {
          return false;
        }
        return true;
      });

      filteredNotes.sort((a, b) =>
        currentNoteSort === "oldest"
          ? (a.date || "").localeCompare(b.date || "")
          : (b.date || "").localeCompare(a.date || "")
      );

      if (notesCount) {
        notesCount.textContent = `${filteredNotes.length} / ${indexedNotes.length} 件`;
      }

      if (notesEmpty) {
        notesEmpty.hidden = filteredNotes.length > 0;
      }

      if (filteredNotes.length === 0) {
        selectedId = -1;
      } else if (!filteredNotes.some((item) => item._id === selectedId)) {
        selectedId = filteredNotes[0]._id;
      }

      notesList.innerHTML = filteredNotes
        .map((item) => {
          const isSelected = item._id === selectedId;
          const thumbHtml = item.thumbnail
            ? `<img class="note-row-thumb" src="${escapeHtml(item.thumbnail)}" alt="" loading="lazy" decoding="async" />`
            : "";
          const newHtml = item._isNew ? `<span class="note-new-badge note-new-badge-sm">NEW</span>` : "";
          const estChars = String(item.summary || "").length + String(item.title || "").length;
          const estMins = Math.max(2, Math.round(estChars / 45));
          return `
            <li>
              <button
                type="button"
                class="note-row-btn${isSelected ? " is-selected" : ""}${item.thumbnail ? " has-thumb" : ""}"
                data-note-id="${item._id}"
                role="option"
                aria-selected="${isSelected ? "true" : "false"}"
              >
                ${thumbHtml}
                <div class="note-row-body">
                  <div class="note-row-meta">
                    <span class="note-row-date">${highlightText(item.date, activeTokens)}</span>
                    <span class="note-reading-meta">約${estMins}分</span>
                    ${newHtml}
                  </div>
                  <span class="note-row-title">${highlightText(item.title, activeTokens)}</span>
                </div>
              </button>
            </li>
          `;
        })
        .join("");

      if (notesCardsGrid) {
        notesCardsGrid.innerHTML = filteredNotes
          .map((item) => {
            const thumbHtml = item.thumbnail
              ? `<div class="note-grid-thumb-wrap"><img class="note-grid-thumb" src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async" /></div>`
              : "";
            const newHtml = item._isNew ? `<span class="note-new-badge note-new-badge-sm">NEW</span>` : "";
            const estChars = String(item.summary || "").length + String(item.title || "").length;
            const estMins = Math.max(2, Math.round(estChars / 45));
            const tagsHtml = (item._tags || [])
              .slice(0, 3)
              .map((t) => `<span class="detail-tag-chip">${escapeHtml(t)}</span>`)
              .join("");
            return `
              <article class="surface-card note-grid-card">
                <a class="note-grid-cover-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
                  ${thumbHtml}
                </a>
                <div class="note-grid-body">
                  <div class="note-row-meta">
                    <time class="note-row-date">${highlightText(item.date, activeTokens)}</time>
                    <span class="note-reading-meta">約${estMins}分</span>
                    ${newHtml}
                  </div>
                  <h3 class="note-grid-title">
                    <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${highlightText(item.title, activeTokens)}</a>
                  </h3>
                  <p class="note-grid-summary">${highlightText(item.summary, activeTokens)}</p>
                  <div class="note-grid-footer">
                    <div class="detail-tags">${tagsHtml}</div>
                    <button type="button" class="note-grid-detail-btn" data-open-note-detail="${item._id}">詳細を見る →</button>
                  </div>
                </div>
              </article>
            `;
          })
          .join("");
      }

      const activeItem =
        filteredNotes.find((item) => item._id === selectedId) || null;
      renderDetail(activeItem);
      applyNotesViewMode();
    }

    if (detailCopyUrl) {
      detailCopyUrl.addEventListener("click", async () => {
        if (!activeNoteUrl) return;
        try {
          await copyTextWithFallback(activeNoteUrl);
          const span = detailCopyUrl.querySelector("span");
          detailCopyUrl.classList.add("is-copied");
          if (span) span.textContent = "コピーしました";
          setTimeout(() => {
            detailCopyUrl.classList.remove("is-copied");
            if (span) span.textContent = "リンクをコピー";
          }, 1500);
        } catch {
          // Clipboard copy unavailable
        }
      });
    }

    if (notesList) {
      notesList.addEventListener("click", (e) => {
        const btn = e.target.closest(".note-row-btn");
        if (!btn) return;
        const parsedId = Number(btn.getAttribute("data-note-id"));
        if (Number.isNaN(parsedId)) return;
        selectedId = parsedId;
        renderNotes(searchInput ? searchInput.value : "");
        syncNotesPageQuery();
        if (
          detailPanel &&
          window.matchMedia("(max-width: 720px)").matches
        ) {
          detailPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });

      // #12 Keyboard Up/Down navigation for Note list
      notesList.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        if (filteredNotes.length === 0) return;
        e.preventDefault();
        const curIdx = filteredNotes.findIndex((item) => item._id === selectedId);
        const delta = e.key === "ArrowDown" ? 1 : -1;
        const nextIdx =
          curIdx < 0
            ? 0
            : (curIdx + delta + filteredNotes.length) % filteredNotes.length;
        selectedId = filteredNotes[nextIdx]._id;
        renderNotes(searchInput ? searchInput.value : "");
        const nextBtn = notesList.querySelector(`[data-note-id="${selectedId}"]`);
        if (nextBtn) nextBtn.focus();
      });
    }

    if (detailPrevBtn) {
      detailPrevBtn.addEventListener("click", () => {
        const curIdx = filteredNotes.findIndex((n) => n._id === selectedId);
        if (curIdx > 0) {
          selectedId = filteredNotes[curIdx - 1]._id;
          renderNotes(searchInput ? searchInput.value : "");
          syncNotesPageQuery();
        }
      });
    }
    if (detailNextBtn) {
      detailNextBtn.addEventListener("click", () => {
        const curIdx = filteredNotes.findIndex((n) => n._id === selectedId);
        if (curIdx >= 0 && curIdx < filteredNotes.length - 1) {
          selectedId = filteredNotes[curIdx + 1]._id;
          renderNotes(searchInput ? searchInput.value : "");
          syncNotesPageQuery();
        }
      });
    }

    if (notesCardsGrid) {
      notesCardsGrid.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-open-note-detail]");
        if (!btn) return;
        const id = Number(btn.getAttribute("data-open-note-detail"));
        if (Number.isNaN(id)) return;
        selectedId = id;
        currentNoteView = "list";
        try {
          sessionStorage.setItem(NOTES_VIEW_STORAGE_KEY, "list");
        } catch {
          // Ignore storage restrictions
        }
        renderNotes(searchInput ? searchInput.value : "");
        syncNotesPageQuery();
      });
    }

    if (isDedicatedNotesPage) {
      // Tag filter pills (#5)
      if (notesTagsBar && indexedNotes.length > 0) {
        const tagCounts = new Map();
        indexedNotes.forEach((n) => {
          (n._tags || []).forEach((t) => {
            tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
          });
        });
        const sortedTags = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]);
        if (sortedTags.length > 1) {
          notesTagsBar.hidden = false;
          notesTagsBar.innerHTML = [
            `<button type="button" class="notes-tag-pill is-active" data-note-tag="all" aria-pressed="true">すべて</button>`,
            ...sortedTags.map(
              ([tag, cnt]) =>
                `<button type="button" class="notes-tag-pill" data-note-tag="${escapeHtml(tag)}" aria-pressed="false">${escapeHtml(tag)} <span>${cnt}</span></button>`
            ),
          ].join("");
          notesTagsBar.addEventListener("click", (e) => {
            const btn = e.target.closest("[data-note-tag]");
            if (!btn) return;
            const nextTag = btn.getAttribute("data-note-tag") || "all";
            currentNoteTag = currentNoteTag === nextTag && nextTag !== "all" ? "all" : nextTag;
            notesTagsBar.querySelectorAll("[data-note-tag]").forEach((b) => {
              const active = b.getAttribute("data-note-tag") === currentNoteTag;
              b.classList.toggle("is-active", active);
              b.setAttribute("aria-pressed", active ? "true" : "false");
            });
            renderNotes(searchInput ? searchInput.value : "");
            syncNotesPageQuery();
          });
        }
      }

      // Year filter (#7)
      if (notesYearSelect && notesYearWrap) {
        const noteYears = Array.from(
          new Set(
            indexedNotes
              .map((n) => (n.date || "").slice(0, 4))
              .filter((y) => /^20\d{2}$/.test(y))
          )
        ).sort((a, b) => b.localeCompare(a));
        if (noteYears.length > 1) {
          notesYearWrap.hidden = false;
          notesYearSelect.innerHTML = [
            `<option value="all">すべての年</option>`,
            ...noteYears.map((y) => `<option value="${y}">${y} 年</option>`),
          ].join("");
          notesYearSelect.addEventListener("change", (e) => {
            currentNoteYear = e.target.value;
            renderNotes(searchInput ? searchInput.value : "");
            syncNotesPageQuery();
          });
        }
      }

      // Sort (#7)
      if (notesSortSelect) {
        notesSortSelect.addEventListener("change", (e) => {
          currentNoteSort = e.target.value;
          renderNotes(searchInput ? searchInput.value : "");
          syncNotesPageQuery();
        });
      }

      // View mode switch (#3)
      notesViewBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const next = btn.getAttribute("data-notes-view");
          if (!next || next === currentNoteView) return;
          currentNoteView = next;
          try {
            sessionStorage.setItem(NOTES_VIEW_STORAGE_KEY, next);
          } catch {
            // Ignore storage restrictions
          }
          applyNotesViewMode();
          syncNotesPageQuery();
        });
      });

      // Restore initial state from URL & sessionStorage (#3, #5, #6, #7)
      const np = new URLSearchParams(window.location.search);
      const savedView = (() => {
        try {
          return sessionStorage.getItem(NOTES_VIEW_STORAGE_KEY) || "";
        } catch {
          return "";
        }
      })();
      if (np.get("view") === "cards" || (!np.has("view") && savedView === "cards")) {
        currentNoteView = "cards";
      }
      if (np.get("sort") === "oldest" && notesSortSelect) {
        currentNoteSort = "oldest";
        notesSortSelect.value = "oldest";
      }
      const tagParam = np.get("tag");
      if (tagParam && notesTagsBar) {
        const tagBtn = notesTagsBar.querySelector(`[data-note-tag="${CSS.escape(tagParam)}"]`);
        if (tagBtn) {
          currentNoteTag = tagParam;
          notesTagsBar.querySelectorAll("[data-note-tag]").forEach((b) => {
            const active = b === tagBtn;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-pressed", active ? "true" : "false");
          });
        }
      }
      const yearParam = np.get("year");
      if (yearParam && notesYearSelect && Array.from(notesYearSelect.options).some((o) => o.value === yearParam)) {
        currentNoteYear = yearParam;
        notesYearSelect.value = yearParam;
      }
      const noteSlugParam = np.get("note");
      if (noteSlugParam) {
        const matched = indexedNotes.find((n) => n._slug === noteSlugParam);
        if (matched) selectedId = matched._id;
      }
      if (searchInput) {
        const initialQ = (np.get("q") || "").trim();
        if (initialQ) searchInput.value = initialQ;
      }
    }

    renderNotes(searchInput ? searchInput.value : "");
    if (searchInput) {
      const handleSearch = (e) => {
        const val = e.target.value;
        renderNotes(val);
        syncNotesPageQuery();
      };
      searchInput.addEventListener("input", handleSearch);
      searchInput.addEventListener("search", handleSearch);
    }

    // Contact Form -> Cloudflare Worker -> Discord Webhook
    const contactForm = document.getElementById("contact-form");
    const contactCategory = document.getElementById("contact-category");
    const contactName = document.getElementById("contact-name");
    const contactReply = document.getElementById("contact-reply");
    const contactMessage = document.getElementById("contact-message");
    const contactWebsite = document.getElementById("contact-website");
    const contactCharCount = document.getElementById("contact-char-count");
    const contactSubmit = document.getElementById("contact-submit");
    const contactStatus = document.getElementById("contact-status");

    if (contactForm && contactName && contactMessage && contactSubmit && contactStatus) {
      const CONTACT_DRAFT_KEY = "sonido_contact_draft_v1";
      let lastSentAt = 0;

      const setContactStatus = (text, tone) => {
        contactStatus.textContent = text;
        contactStatus.classList.remove("is-success", "is-error");
        if (tone) contactStatus.classList.add(tone);
        contactStatus.hidden = !text;
      };

      const saveContactDraft = () => {
        try {
          const draft = {
            category: contactCategory ? contactCategory.value : "",
            name: contactName.value,
            contact: contactReply ? contactReply.value : "",
            message: contactMessage.value,
          };
          if (!draft.name && !draft.contact && !draft.message) {
            sessionStorage.removeItem(CONTACT_DRAFT_KEY);
          } else {
            sessionStorage.setItem(CONTACT_DRAFT_KEY, JSON.stringify(draft));
          }
        } catch {
          // Ignore storage restrictions
        }
      };

      try {
        const saved = JSON.parse(sessionStorage.getItem(CONTACT_DRAFT_KEY) || "null");
        if (saved && typeof saved === "object") {
          if (contactCategory && typeof saved.category === "string" && saved.category) {
            contactCategory.value = saved.category;
          }
          if (typeof saved.name === "string" && !contactName.value) contactName.value = saved.name;
          if (contactReply && typeof saved.contact === "string" && !contactReply.value) {
            contactReply.value = saved.contact;
          }
          if (typeof saved.message === "string" && saved.message.trim() && !contactMessage.value) {
            contactMessage.value = saved.message;
          }
        }
      } catch {
        // Ignore storage restrictions
      }

      const contactCatPills = contactForm.querySelectorAll("[data-contact-cat]");
      const contactCharFill = document.getElementById("contact-char-fill");
      const CATEGORY_PLACEHOLDERS = {
        "ご感想・メッセージ": "サイトや制作物のご感想など、お気軽にどうぞ",
        "制作・開発の相談": "ご相談内容・ツールや技術スタック・ご要望などをご記入ください",
        "その他": "メッセージを入力してください",
      };

      const syncCategoryUI = (val) => {
        const next = val && val in CATEGORY_PLACEHOLDERS ? val : "ご感想・メッセージ";
        if (contactCategory) contactCategory.value = next;
        contactCatPills.forEach((pill) => {
          const active = pill.getAttribute("data-contact-cat") === next;
          pill.classList.toggle("is-active", active);
          pill.setAttribute("aria-pressed", active ? "true" : "false");
        });
        contactMessage.placeholder = CATEGORY_PLACEHOLDERS[next] || "メッセージを入力してください";
      };

      const updateCharCount = () => {
        const len = contactMessage.value.length;
        if (contactCharCount) {
          contactCharCount.textContent = `${len} / 1500`;
        }
        if (contactCharFill) {
          const pct = Math.min(100, (len / 1500) * 100);
          contactCharFill.style.width = `${pct.toFixed(1)}%`;
          contactCharFill.classList.toggle("is-warn", pct >= 85 && pct < 96);
          contactCharFill.classList.toggle("is-limit", pct >= 96);
        }
      };

      const markInvalidField = (el) => {
        if (!el) return;
        el.classList.remove("is-invalid");
        void el.offsetWidth;
        el.classList.add("is-invalid");
        el.setAttribute("aria-invalid", "true");
      };

      const clearInvalidField = (el) => {
        if (!el) return;
        el.classList.remove("is-invalid");
        el.removeAttribute("aria-invalid");
      };

      syncCategoryUI(contactCategory ? contactCategory.value : "ご感想・メッセージ");
      updateCharCount();
      contactCatPills.forEach((pill) => {
        pill.addEventListener("click", () => {
          syncCategoryUI(pill.getAttribute("data-contact-cat"));
          saveContactDraft();
        });
      });
      if (contactCategory) contactCategory.addEventListener("change", saveContactDraft);
      contactName.addEventListener("input", () => {
        if (contactName.value.trim()) clearInvalidField(contactName);
        saveContactDraft();
      });
      if (contactReply) contactReply.addEventListener("input", saveContactDraft);
      contactMessage.addEventListener("input", () => {
        if (contactMessage.value.trim()) clearInvalidField(contactMessage);
        updateCharCount();
        saveContactDraft();
      });

      contactForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const category = contactCategory ? contactCategory.value : "ご感想・メッセージ";
        const name = contactName.value.trim();
        const contact = contactReply ? contactReply.value.trim() : "";
        const message = contactMessage.value.trim();
        const website = contactWebsite ? contactWebsite.value : "";

        if (!name || !message) {
          if (!name) markInvalidField(contactName);
          if (!message) markInvalidField(contactMessage);
          setContactStatus("お名前とメッセージを入力してください。", "is-error");
          if (!name) contactName.focus();
          else contactMessage.focus();
          return;
        }
        clearInvalidField(contactName);
        clearInvalidField(contactMessage);

        const endpoint = String(site.contactEndpoint || "").trim();
        if (!endpoint) {
          setContactStatus(
            "送信先 Worker URL が未設定です。worker/ をデプロイ後、data.js の site.contactEndpoint に設定してください。",
            "is-error"
          );
          return;
        }

        const now = Date.now();
        if (now - lastSentAt < 15000) {
          setContactStatus("連続送信を防ぐため、少し時間をおいてから再度お試しください。", "is-error");
          return;
        }

        const btnSpan = contactSubmit.querySelector("span");
        contactSubmit.disabled = true;
        if (btnSpan) btnSpan.textContent = "送信中...";
        setContactStatus("", "");

        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ category, name, contact, message, website }),
          });
          const body = await res.json().catch(() => ({}));
          if (!res.ok || !body.ok) {
            throw new Error(body.error || "送信に失敗しました。時間をおいて再度お試しください。");
          }
          lastSentAt = Date.now();
          const sentSummary = {
            category: category || "メッセージ",
            name,
            snippet: message.length > 90 ? `${message.slice(0, 90)}…` : message,
          };
          contactForm.reset();
          syncCategoryUI("ご感想・メッセージ");
          clearInvalidField(contactName);
          clearInvalidField(contactMessage);
          try {
            sessionStorage.removeItem(CONTACT_DRAFT_KEY);
          } catch {
            // Ignore storage restrictions
          }
          updateCharCount();
          setContactStatus("送信しました。ご連絡ありがとうございます。", "is-success");
          // #28 Contact Success Summary Card
          const parentCard = contactForm.parentElement;
          if (parentCard) {
            let doneCard = parentCard.querySelector(".contact-done-card");
            if (!doneCard) {
              doneCard = document.createElement("div");
              doneCard.className = "contact-done-card";
              parentCard.appendChild(doneCard);
            }
            doneCard.innerHTML = `
              <div class="contact-done-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <h3 class="contact-done-title">メッセージを送信しました</h3>
              <p class="contact-done-sub">${escapeHtml(sentSummary.name)} さん、ご連絡ありがとうございます。</p>
              <div class="contact-done-meta">
                <span class="contact-done-badge">${escapeHtml(sentSummary.category)}</span>
                <p class="contact-done-snippet">${escapeHtml(sentSummary.snippet)}</p>
              </div>
              <button type="button" class="button-secondary button-compact contact-done-again">もう 1 通送る</button>
            `;
            contactForm.hidden = true;
            doneCard.hidden = false;
            const againBtn = doneCard.querySelector(".contact-done-again");
            if (againBtn) {
              againBtn.addEventListener("click", () => {
                doneCard.hidden = true;
                contactForm.hidden = false;
                setContactStatus("", "");
                if (contactName) contactName.focus();
              });
            }
          }
          // #20 Contact Success Celebration Sparks
          if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            const rect = contactSubmit.getBoundingClientRect();
            const cx = rect.left + rect.width * 0.5;
            const cy = rect.top + rect.height * 0.5;
            for (let i = 0; i < 14; i++) {
              const spark = document.createElement("span");
              spark.className = "contact-spark";
              const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
              const dist = 36 + Math.random() * 48;
              spark.style.left = `${cx}px`;
              spark.style.top = `${cy}px`;
              spark.style.setProperty("--dx", `${(Math.cos(ang) * dist).toFixed(1)}px`);
              spark.style.setProperty("--dy", `${(Math.sin(ang) * dist - 14).toFixed(1)}px`);
              document.body.appendChild(spark);
              setTimeout(() => spark.remove(), 720);
            }
          }
        } catch (err) {
          setContactStatus(
            err instanceof Error && err.message
              ? err.message
              : "送信に失敗しました。時間をおいて再度お試しください。",
            "is-error"
          );
        } finally {
          contactSubmit.disabled = false;
          if (btnSpan) btnSpan.textContent = "送信する";
        }
      });
    }
  }

  /* --------------------------------------------------------------------------
     Scrolled Header Separation & #22 Scroll Progress Hairline
     -------------------------------------------------------------------------- */
  function initHeaderScroll() {
    if (document.body && document.body.classList.contains("world-page-body")) return;
    const header = document.getElementById("site-header");
    if (!header) return;

    let progressBar = header.querySelector(".scroll-progress-bar");
    if (!progressBar) {
      progressBar = document.createElement("span");
      progressBar.className = "scroll-progress-bar";
      progressBar.setAttribute("aria-hidden", "true");
      header.appendChild(progressBar);
    }

    let maxScroll = 1;
    let rafPending = false;

    const recalcMaxScroll = () => {
      maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
    };

    const update = () => {
      rafPending = false;
      const y = window.scrollY;
      header.classList.toggle("is-scrolled", y > 24);
      const ratio = Math.min(1, Math.max(0, y / maxScroll));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const scheduleUpdate = () => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(update);
    };

    recalcMaxScroll();
    update();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener(
      "resize",
      () => {
        recalcMaxScroll();
        scheduleUpdate();
      },
      { passive: true }
    );
    window.addEventListener("load", () => {
      recalcMaxScroll();
      scheduleUpdate();
    });
    if (typeof ResizeObserver !== "undefined" && document.body) {
      const bodyResizeObserver = new ResizeObserver(() => {
        recalcMaxScroll();
        scheduleUpdate();
      });
      bodyResizeObserver.observe(document.body);
    }
  }

  /* --------------------------------------------------------------------------
     Membrane 50x30 Spring-Physics Mesh Canvas & GSAP Entrance
     -------------------------------------------------------------------------- */
  function initMembrane() {
    const canvas = document.getElementById("membrane-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const heroSection = canvas.closest(".membrane-hero");
    const isHero = Boolean(heroSection);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const COLS = isHero ? 50 : 24;
    const ROWS = isHero ? 30 : 14;
    const SPRING = 0.025;
    const DAMPING = 0.93;
    const SPREAD = 0.18;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let vertices = [];
    let backdropCanvas = null;
    let bottomFadeGrad = null;

    function createGlowSprite(r, g, b) {
      const size = 32;
      const off = document.createElement("canvas");
      off.width = size;
      off.height = size;
      const octx = off.getContext("2d");
      if (!octx) return null;
      const half = size * 0.5;
      const grad = octx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
      grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.36)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      octx.fillStyle = grad;
      octx.fillRect(0, 0, size, size);
      return off;
    }

    const warmGlowSprite = createGlowSprite(245, 235, 210);
    const coolGlowSprite = createGlowSprite(194, 218, 255);
    const whiteGlowSprite = createGlowSprite(255, 252, 245);

    const mouse = { x: -9999, y: -9999, inside: false, pressing: false };
    const smoothMouse = { nx: 0, ny: 0 };
    const clickRipples = [];
    const starbursts = [];
    let stars = [];
    let milkyWayDust = [];
    let meteors = [];
    let nextMeteorAt = null;

    const STAR_PALETTE = [
      [255, 255, 255], // Pure white
      [245, 235, 210], // Warm ivory
      [200, 220, 255], // Blue-white (B/A-type star)
      [255, 222, 178], // Soft amber (K-type star)
      [182, 206, 255], // Distant cosmic blue
    ];

    function buildStars() {
      if (stars.length > 0) return;
      const count = isHero
        ? Math.min(260, Math.max(130, Math.round((width * height) / 5600)))
        : Math.min(90, Math.max(45, Math.round((width * height) / 14000)));
      stars = [];
      for (let i = 0; i < count; i++) {
        const depthRoll = Math.random();
        const depth = depthRoll < 0.62 ? 0.35 : depthRoll < 0.9 ? 0.7 : 1.15;
        const color = STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)];
        stars.push({
          nx: Math.random(),
          ny: Math.random(),
          r: depth < 0.5 ? 0.55 + Math.random() * 0.55 : depth < 0.9 ? 0.9 + Math.random() * 0.65 : 1.35 + Math.random() * 0.85,
          depth,
          baseAlpha: depth < 0.5 ? 0.22 + Math.random() * 0.32 : depth < 0.9 ? 0.42 + Math.random() * 0.36 : 0.65 + Math.random() * 0.3,
          twinkleSpeed: 0.7 + Math.random() * 1.9,
          twinklePhase: Math.random() * Math.PI * 2,
          driftNx: (Math.random() - 0.5) * 0.000032 * depth,
          driftNy: (Math.random() - 0.5) * 0.000032 * depth,
          sparkle: depth > 1.0 && Math.random() < 0.55,
          color,
        });
      }

      if (isHero && milkyWayDust.length === 0) {
        const dustCount = 120;
        for (let i = 0; i < dustCount; i++) {
          const along = Math.random() * 1.4 - 0.7; // -0.7 .. 0.7 along diagonal band
          const spread = (Math.random() + Math.random() + Math.random() - 1.5) * 0.16; // soft gaussian-like spread
          milkyWayDust.push({
            along,
            spread,
            r: 0.45 + Math.random() * 0.85,
            alpha: 0.08 + Math.random() * 0.22,
            warm: Math.random() < 0.35,
          });
        }
      }
    }

    function spawnMeteor(originX, originY) {
      const hasOrigin = typeof originX === "number" && typeof originY === "number";
      const fromRight = hasOrigin ? originX > width * 0.5 : Math.random() < 0.55;
      const startX = hasOrigin
        ? originX
        : fromRight
          ? width * (0.45 + Math.random() * 0.52)
          : width * (0.05 + Math.random() * 0.5);
      const startY = hasOrigin ? originY : height * (0.04 + Math.random() * 0.32);
      const angle = fromRight
        ? Math.PI * (0.72 + Math.random() * 0.14)
        : Math.PI * (0.14 + Math.random() * 0.14);
      const speed = 11 + Math.random() * 7;
      meteors.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 75 + Math.random() * 75,
        life: 0,
        maxLife: 34 + Math.random() * 20,
      });
    }

    function bakeBackdrop() {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.floor(width));
      off.height = Math.max(1, Math.floor(height));
      const bctx = off.getContext("2d");
      if (!bctx) return null;

      // 1. Deep space base gradient
      const bgGrad = bctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, "#05060b");
      bgGrad.addColorStop(0.55, "#07080e");
      bgGrad.addColorStop(1, "#08080a");
      bctx.fillStyle = bgGrad;
      bctx.fillRect(0, 0, width, height);

      // 2. Subtle cosmic nebulae
      const maxDim = Math.max(width, height);
      const nebulae = isHero
        ? [
            { x: width * 0.24, y: height * 0.3, r: maxDim * 0.52, color: "rgba(56, 78, 152, 0.175)" },
            { x: width * 0.78, y: height * 0.64, r: maxDim * 0.48, color: "rgba(74, 126, 174, 0.11)" },
            { x: width * 0.52, y: height * 0.46, r: maxDim * 0.36, color: "rgba(245, 235, 210, 0.068)" },
          ]
        : [
            { x: width * 0.25, y: height * 0.25, r: maxDim * 0.48, color: "rgba(56, 78, 152, 0.09)" },
            { x: width * 0.78, y: height * 0.72, r: maxDim * 0.45, color: "rgba(74, 126, 174, 0.06)" },
          ];

      for (let i = 0; i < nebulae.length; i++) {
        const n = nebulae[i];
        const g = bctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
        g.addColorStop(0, n.color);
        g.addColorStop(1, "rgba(8, 8, 10, 0)");
        bctx.fillStyle = g;
        bctx.fillRect(0, 0, width, height);
      }

      // 2.5 Diagonal Milky Way dust band (hero only)
      if (isHero) {
        const diag = Math.hypot(width, height);
        const bandHalf = Math.min(width, height) * 0.24;
        bctx.save();
        bctx.translate(width * 0.5, height * 0.48);
        bctx.rotate(-0.38);

        const bandGrad = bctx.createLinearGradient(0, -bandHalf, 0, bandHalf);
        bandGrad.addColorStop(0, "rgba(8, 8, 10, 0)");
        bandGrad.addColorStop(0.28, "rgba(88, 114, 184, 0.055)");
        bandGrad.addColorStop(0.5, "rgba(245, 235, 210, 0.048)");
        bandGrad.addColorStop(0.72, "rgba(88, 114, 184, 0.05)");
        bandGrad.addColorStop(1, "rgba(8, 8, 10, 0)");
        bctx.fillStyle = bandGrad;
        bctx.fillRect(-diag * 0.6, -bandHalf, diag * 1.2, bandHalf * 2);

        for (let i = 0; i < milkyWayDust.length; i++) {
          const d = milkyWayDust[i];
          const dx = d.along * diag;
          const dy = d.spread * diag;
          bctx.fillStyle = d.warm
            ? `rgba(245, 235, 210, ${d.alpha.toFixed(3)})`
            : `rgba(196, 214, 255, ${d.alpha.toFixed(3)})`;
          bctx.beginPath();
          bctx.arc(dx, dy, d.r, 0, Math.PI * 2);
          bctx.fill();
        }
        bctx.restore();
      }

      return off;
    }

    function buildGrid() {
      const rect = canvas.parentElement.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxDist = Math.hypot(cx, cy) || 1;

      vertices = [];
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const restX = (col / (COLS - 1)) * width;
          const restY = (row / (ROWS - 1)) * height;
          const distFromCenter = Math.hypot(restX - cx, restY - cy);
          const centerFactor = Math.pow(
            1 - Math.min(1, (distFromCenter / maxDist) * 1.4),
            1.5
          );
          vertices.push({
            col,
            row,
            x: restX,
            y: restY,
            restX,
            restY,
            vx: 0,
            vy: 0,
            offsetZ: 0,
            velZ: 0,
            centerFactor,
            baseR: 130 + (245 - 130) * centerFactor,
            baseG: 130 + (235 - 130) * centerFactor,
            baseB: 140 + (210 - 140) * centerFactor,
          });
        }
      }

      buildStars();
      backdropCanvas = bakeBackdrop();

      if (isHero) {
        const fadeH = Math.min(180, height * 0.24);
        bottomFadeGrad = ctx.createLinearGradient(0, height - fadeH, 0, height);
        bottomFadeGrad.addColorStop(0, "rgba(8, 8, 10, 0)");
        bottomFadeGrad.addColorStop(1, "#08080a");
      } else {
        bottomFadeGrad = null;
      }
    }

    function stepPhysics(timeSec, dtNorm = 1) {
      const radius = mouse.pressing ? 200 : 130;
      const radiusSq = radius * radius;
      const invRadius = 1 / radius;
      const strength = mouse.pressing ? 30 : 15;
      const mouseInside = mouse.inside;
      const mx = mouse.x;
      const my = mouse.y;
      const dampingStep = dtNorm === 1 ? DAMPING : Math.pow(DAMPING, dtNorm);

      // 1. Breathing + Cursor Force + Spring + Damping
      for (let i = 0; i < vertices.length; i++) {
        const v = vertices[i];
        const breathe = Math.sin(timeSec * 0.6 + v.col * 0.15 + v.row * 0.12) * 2;
        v.velZ += (breathe - v.offsetZ) * 0.002 * dtNorm;

        if (mouseInside) {
          const dx = v.x - mx;
          const dy = v.y - my;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.000001 && distSq < radiusSq) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist * invRadius;
            const force = falloff * falloff * strength * dtNorm;
            const invDist = 1 / dist;
            v.vx += dx * invDist * force * 0.12;
            v.vy += dy * invDist * force * 0.12;
            v.velZ += force * 0.4;
          }
        }

        v.vx += (v.restX - v.x) * SPRING * dtNorm;
        v.vy += (v.restY - v.y) * SPRING * dtNorm;
        v.velZ -= v.offsetZ * SPRING * 1.5 * dtNorm;

        v.vx *= dampingStep;
        v.vy *= dampingStep;
        v.velZ *= dampingStep;

        v.x += v.vx * dtNorm;
        v.y += v.vy * dtNorm;
        v.offsetZ += v.velZ * dtNorm;
      }

      // 2. 4-Neighbor Wave Propagation
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const idx = row * COLS + col;
          const v = vertices[idx];
          let neighborDelta = 0;
          if (col > 0) neighborDelta += vertices[idx - 1].offsetZ - v.offsetZ;
          if (col < COLS - 1) neighborDelta += vertices[idx + 1].offsetZ - v.offsetZ;
          if (row > 0) neighborDelta += vertices[idx - COLS].offsetZ - v.offsetZ;
          if (row < ROWS - 1) neighborDelta += vertices[idx + COLS].offsetZ - v.offsetZ;
          v.velZ += neighborDelta * SPREAD * 0.25;
        }
      }
    }

    function drawCosmos(timeSec) {
      // Smooth normalized mouse for gentle starfield parallax
      const targetNx = mouse.inside && width > 0 ? (mouse.x / width - 0.5) * 2 : 0;
      const targetNy = mouse.inside && height > 0 ? (mouse.y / height - 0.5) * 2 : 0;
      smoothMouse.nx += (targetNx - smoothMouse.nx) * 0.05;
      smoothMouse.ny += (targetNy - smoothMouse.ny) * 0.05;

      // 1-2.5 Blit pre-baked deep-space gradient, nebulae & Milky Way dust
      if (backdropCanvas) {
        ctx.drawImage(backdropCanvas, 0, 0, width, height);
      } else {
        ctx.fillStyle = "#07080e";
        ctx.fillRect(0, 0, width, height);
      }

      // 3. Multi-layer twinkling starfield (+ #11 interactive constellation lines near cursor)
      const nearCursorStars = [];
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (!reducedMotion) {
          s.nx += s.driftNx;
          s.ny += s.driftNy;
          if (s.nx < -0.01) s.nx = 1.01;
          else if (s.nx > 1.01) s.nx = -0.01;
          if (s.ny < -0.01) s.ny = 1.01;
          else if (s.ny > 1.01) s.ny = -0.01;
        }

        const px = s.nx * width - smoothMouse.nx * 16 * s.depth;
        const py = s.ny * height - smoothMouse.ny * 12 * s.depth;
        if (isHero && mouse.inside && !reducedMotion && nearCursorStars.length < 18) {
          const dMouse = Math.hypot(px - mouse.x, py - mouse.y);
          if (dMouse < 185) {
            nearCursorStars.push({ x: px, y: py, dMouse });
          }
        }
        const twinkle = reducedMotion
          ? 0.85
          : 0.58 + 0.42 * Math.sin(timeSec * s.twinkleSpeed + s.twinklePhase);
        const alpha = Math.min(1, s.baseAlpha * twinkle);
        const [cr, cg, cb] = s.color;

        if (s.sparkle && isHero) {
          const halo = s.r * 5.2;
          const sprite = cb > cr ? coolGlowSprite : warmGlowSprite;
          if (sprite) {
            ctx.globalAlpha = alpha * 0.34;
            ctx.drawImage(sprite, px - halo, py - halo, halo * 2, halo * 2);
            ctx.globalAlpha = 1;
          }

          const arm = s.r * 3.8;
          ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 0.42).toFixed(3)})`;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(px - arm, py);
          ctx.lineTo(px + arm, py);
          ctx.moveTo(px, py - arm);
          ctx.lineTo(px, py + arm);
          ctx.stroke();
        }

        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // #11 Interactive constellation lines linking stars near cursor
      if (isHero && nearCursorStars.length > 1) {
        ctx.lineWidth = 0.65;
        let lineCount = 0;
        for (let i = 0; i < nearCursorStars.length && lineCount < 24; i++) {
          for (let j = i + 1; j < nearCursorStars.length && lineCount < 24; j++) {
            const a = nearCursorStars[i];
            const b = nearCursorStars[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist < 130) {
              const mouseFade = 1 - Math.max(a.dMouse, b.dMouse) / 185;
              const distFade = 1 - dist / 130;
              const lineAlpha = Math.min(0.28, mouseFade * distFade * 0.38);
              if (lineAlpha > 0.015) {
                ctx.strokeStyle = `rgba(218, 230, 255, ${lineAlpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
                lineCount++;
              }
            }
          }
        }
      }

      // 4. Celestial orbit rings & drifting satellites (hero only)
      if (isHero) {
        const cx = width * 0.5 - smoothMouse.nx * 8;
        const cy = height * 0.5 - smoothMouse.ny * 6;
        const minDim = Math.min(width, height);
        const orbits = [
          {
            rx: minDim * 0.44,
            ry: minDim * 0.19,
            rot: -0.24,
            speed: 0.11,
            phase: 0.6,
            stroke: "rgba(245, 235, 210, 0.065)",
            dotColor: "245, 235, 210",
            dotRadius: 2.1,
          },
          {
            rx: minDim * 0.66,
            ry: minDim * 0.28,
            rot: 0.18,
            speed: -0.075,
            phase: 3.5,
            stroke: "rgba(182, 206, 255, 0.05)",
            dotColor: "194, 218, 255",
            dotRadius: 1.7,
          },
        ];

        for (let i = 0; i < orbits.length; i++) {
          const o = orbits[i];
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(o.rot);
          ctx.strokeStyle = o.stroke;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.ellipse(0, 0, o.rx, o.ry, 0, 0, Math.PI * 2);
          ctx.stroke();

          const angle = o.phase + (reducedMotion ? 0 : timeSec * o.speed);
          const sx = Math.cos(angle) * o.rx;
          const sy = Math.sin(angle) * o.ry;

          const satSprite = i === 0 ? warmGlowSprite : coolGlowSprite;
          if (satSprite) {
            const satGlowR = o.dotRadius * 5.5;
            ctx.globalAlpha = 0.55;
            ctx.drawImage(satSprite, sx - satGlowR, sy - satGlowR, satGlowR * 2, satGlowR * 2);
            ctx.globalAlpha = 1;
          }

          ctx.fillStyle = `rgba(${o.dotColor}, 0.92)`;
          ctx.beginPath();
          ctx.arc(sx, sy, o.dotRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 5. Shooting stars (hero only)
      if (isHero && !reducedMotion) {
        if (nextMeteorAt === null) {
          nextMeteorAt = timeSec + 1.8 + Math.random() * 2.0;
        }
        if (timeSec >= nextMeteorAt) {
          spawnMeteor();
          nextMeteorAt = timeSec + 3.6 + Math.random() * 4.4;
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx;
          m.y += m.vy;
          m.life += 1;
          if (m.life >= m.maxLife) {
            meteors.splice(i, 1);
            continue;
          }
          const progress = m.life / m.maxLife;
          const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
          const speedLen = Math.hypot(m.vx, m.vy) || 1;
          const tailX = m.x - (m.vx / speedLen) * m.length;
          const tailY = m.y - (m.vy / speedLen) * m.length;

          const mg = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
          mg.addColorStop(0, `rgba(255, 250, 240, ${(0.88 * fade).toFixed(3)})`);
          mg.addColorStop(0.35, `rgba(200, 222, 255, ${(0.38 * fade).toFixed(3)})`);
          mg.addColorStop(1, "rgba(200, 222, 255, 0)");

          ctx.strokeStyle = mg;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 252, 244, ${(0.95 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function drawMesh(timeSec = 0) {
      drawCosmos(timeSec);

      // Horizontal & vertical spacetime mesh lines
      ctx.strokeStyle = "rgba(210, 224, 255, 0.022)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();

      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const v = vertices[row * COLS + col];
          const sx = v.x;
          const sy = v.y - v.offsetZ * 0.3;
          if (col === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
      }

      for (let col = 0; col < COLS; col++) {
        for (let row = 0; row < ROWS; row++) {
          const v = vertices[row * COLS + col];
          const sx = v.x;
          const sy = v.y - v.offsetZ * 0.3;
          if (row === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
      }
      ctx.stroke();

      // Vertices & Glow
      const cx = width * 0.5;
      const cy = height * 0.5;
      const invZoneW = 1 / (width * 0.35 || 1);
      const invZoneH = 1 / (height * 0.35 || 1);
      const dimCenter = isHero && mouse.inside;

      for (let i = 0; i < vertices.length; i++) {
        const v = vertices[i];
        const sx = v.x;
        const sy = v.y - v.offsetZ * 0.3;
        const disp =
          Math.abs(v.x - v.restX) + Math.abs(v.y - v.restY) + Math.abs(v.offsetZ);

        const cf = v.centerFactor;
        let r = v.baseR;
        let g = v.baseG;
        let b = v.baseB;

        if (disp > 3) {
          const activeBlend = Math.min(1, (disp - 3) / 18);
          r += (255 - r) * activeBlend;
          g += (252 - g) * activeBlend;
          b += (245 - b) * activeBlend;
        }

        const size = 1 + cf + (disp > 0.5 ? disp * 0.05 : 0);
        const baseAlpha = 0.06 + cf * 0.18;
        const activeAlpha = disp > 0.5 ? Math.min(0.9, disp * 0.05) : 0;
        let alpha = baseAlpha > activeAlpha ? baseAlpha : activeAlpha;

        // Content zone dimming when cursor is inside hero
        if (dimCenter) {
          const ex = (v.restX - cx) * invZoneW;
          const ey = (v.restY - cy) * invZoneH;
          const ellipseDist = ex * ex + ey * ey;
          if (ellipseDist < 1) {
            alpha *= 1 - (1 - ellipseDist) * 0.7;
          }
        }

        if (disp > 1.5 || cf > 0.4) {
          const glowSprite = disp > 5 ? whiteGlowSprite : warmGlowSprite;
          if (glowSprite) {
            const glowRadius = size + 6;
            const glowAlpha = Math.min(0.24, alpha * 0.28);
            ctx.globalAlpha = glowAlpha;
            ctx.drawImage(
              glowSprite,
              sx - glowRadius,
              sy - glowRadius,
              glowRadius * 2,
              glowRadius * 2
            );
            ctx.globalAlpha = 1;
          }
        }

        ctx.fillStyle = `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${alpha.toFixed(3)})`;
        if (size > 1.7 || disp > 1.2) {
          ctx.beginPath();
          ctx.arc(sx, sy, size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(sx - size, sy - size, size * 2, size * 2);
        }
      }

      // #27 Click Impulse Ripple Rings
      for (let i = clickRipples.length - 1; i >= 0; i--) {
        const rp = clickRipples[i];
        rp.radius += 5.5;
        rp.alpha *= 0.945;
        if (rp.alpha < 0.01 || rp.radius > 340) {
          clickRipples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(245, 235, 210, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // #11 Click Stardust Particles
      for (let i = starbursts.length - 1; i >= 0; i--) {
        const p = starbursts[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.965;
        p.vy *= 0.965;
        p.alpha *= 0.955;
        if (p.alpha < 0.015) {
          starbursts.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(${p.color[0]}, ${p.color[1]}, ${p.color[2]}, ${p.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Seamless bottom fade into page obsidian background
      if (isHero && bottomFadeGrad) {
        const fadeH = Math.min(180, height * 0.24);
        ctx.fillStyle = bottomFadeGrad;
        ctx.fillRect(0, height - fadeH, width, fadeH);
      }
    }

    function measureHeroBounds() {
      if (!isHero) return null;
      const r = heroSection.getBoundingClientRect();
      return {
        docLeft: r.left + window.scrollX,
        docTop: r.top + window.scrollY,
        width: r.width,
        height: r.height,
      };
    }

    let heroBounds = measureHeroBounds();
    let heroTransformDirty = false;
    let applyHeroContentTransform = null;

    buildGrid();
    let resizeTimer = null;
    window.addEventListener(
      "resize",
      () => {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          resizeTimer = null;
          if (isHero) heroBounds = measureHeroBounds();
          buildGrid();
          if (reducedMotion) drawMesh(0);
        }, 120);
      },
      { passive: true }
    );

    if (isHero) {
      const heroContent = heroSection.querySelector(".membrane-content");
      const heroParallax = { x: 0, y: 0 };
      let heroScrollRatio = 0;

      applyHeroContentTransform = function applyTransform() {
        heroTransformDirty = false;
        if (!heroContent || reducedMotion) return;
        const scale = 1 - heroScrollRatio * 0.06;
        const tx = heroParallax.x;
        const ty = heroParallax.y - heroScrollRatio * 28;
        heroContent.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        heroContent.style.opacity = String(Math.max(0.18, 1 - heroScrollRatio * 0.82).toFixed(3));
      };

      // #21 Scroll-linked Depth Fade Transition
      let scrollDepthRaf = false;
      const updateHeroScrollDepth = () => {
        scrollDepthRaf = false;
        if (!heroContent || reducedMotion) return;
        const h = Math.max((heroBounds && heroBounds.height) || window.innerHeight, 1);
        heroScrollRatio = Math.min(1, Math.max(0, window.scrollY / (h * 0.78)));
        applyHeroContentTransform();
      };
      updateHeroScrollDepth();
      window.addEventListener(
        "scroll",
        () => {
          if (scrollDepthRaf) return;
          scrollDepthRaf = true;
          requestAnimationFrame(updateHeroScrollDepth);
        },
        { passive: true }
      );

      heroSection.addEventListener(
        "mousemove",
        (e) => {
          const bounds = heroBounds || measureHeroBounds();
          mouse.x = e.clientX + window.scrollX - bounds.docLeft;
          mouse.y = e.clientY + window.scrollY - bounds.docTop;
          mouse.inside = true;
          // #14 Subtle Hero Content Parallax (batched to rAF)
          if (heroContent && !reducedMotion) {
            const nx = (mouse.x / Math.max(bounds.width, 1) - 0.5) * 2;
            const ny = (mouse.y / Math.max(bounds.height, 1) - 0.5) * 2;
            heroParallax.x = -nx * 4;
            heroParallax.y = -ny * 3;
            heroTransformDirty = true;
          }
        },
        { passive: true }
      );
      heroSection.addEventListener("mouseleave", () => {
        mouse.inside = false;
        mouse.pressing = false;
        mouse.x = -9999;
        mouse.y = -9999;
        heroParallax.x = 0;
        heroParallax.y = 0;
        heroTransformDirty = true;
      });
      heroSection.addEventListener("mousedown", (e) => {
        mouse.pressing = true;
        const rect = heroSection.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;
        clickRipples.push({
          x: clickX,
          y: clickY,
          radius: 14,
          alpha: 0.34,
        });
        if (clickRipples.length > 5) clickRipples.shift();
        if (!reducedMotion) {
          for (let i = 0; i < 12; i++) {
            const ang = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.4;
            const spd = 1.2 + Math.random() * 2.4;
            starbursts.push({
              x: clickX,
              y: clickY,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              r: 0.9 + Math.random() * 1.1,
              alpha: 0.78,
              color: STAR_PALETTE[Math.floor(Math.random() * STAR_PALETTE.length)],
            });
          }
          if (starbursts.length > 48) starbursts.splice(0, starbursts.length - 48);
        }
      });
      // #20 Double-click Meteor + Gravity Ripple Trigger
      heroSection.addEventListener("dblclick", (e) => {
        if (reducedMotion) return;
        const rect = heroSection.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;
        clickRipples.push({
          x: clickX,
          y: clickY,
          radius: 22,
          alpha: 0.48,
        });
        if (clickRipples.length > 6) clickRipples.shift();
        spawnMeteor(clickX, clickY);
      });
      window.addEventListener("mouseup", () => {
        mouse.pressing = false;
      });
    }

    // Entrance animations (GSAP if loaded, graceful immediate fallback otherwise)
    if (!reducedMotion && window.gsap) {
      window.gsap.fromTo(
        canvas,
        { opacity: 0 },
        { opacity: 1, duration: 2, ease: "power2.inOut" }
      );
      const reveals = document.querySelectorAll("[data-reveal]");
      if (reveals.length > 0) {
        window.gsap.fromTo(
          reveals,
          { opacity: 0, y: 30, scale: 0.94, filter: "blur(6px)" },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            filter: "blur(0px)",
            duration: 1,
            ease: "power4.out",
            stagger: 0.13,
            delay: 0.35,
          }
        );
      }
    }

    if (reducedMotion) {
      drawMesh(0);
      return;
    }

    let rafId = null;
    let isCanvasVisible = true;
    let isSubpageScrolling = false;
    let scrollPauseTimer = null;
    let lastFrameTime = 0;
    const minFrameInterval = isHero ? 0 : 40; // ~25fps on ambient subpages

    function shouldRunLoop() {
      if (!isCanvasVisible || document.hidden) return false;
      if (!isHero && (isSubpageScrolling || document.body.dataset.carousel3dActive === "1")) {
        return false;
      }
      return true;
    }

    function loop(now) {
      if (!shouldRunLoop()) {
        rafId = null;
        return;
      }
      if (minFrameInterval === 0 || now - lastFrameTime >= minFrameInterval) {
        const dtMs = lastFrameTime > 0 ? now - lastFrameTime : 16.6667;
        const dtNorm = Math.min(2.2, Math.max(0.35, dtMs / 16.6667));
        lastFrameTime = now;
        const timeSec = now * 0.001;
        if (heroTransformDirty && applyHeroContentTransform) {
          applyHeroContentTransform();
        }
        stepPhysics(timeSec, isHero ? dtNorm : 1);
        drawMesh(timeSec);
      }
      rafId = requestAnimationFrame(loop);
    }

    function startLoop() {
      if (rafId === null && shouldRunLoop()) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    if (!isHero) {
      // Draw initial ambient frame once immediately, then pause during active scrolling or 3D carousel
      drawMesh(0);
      window.addEventListener(
        "scroll",
        () => {
          isSubpageScrolling = true;
          stopLoop();
          if (scrollPauseTimer) clearTimeout(scrollPauseTimer);
          scrollPauseTimer = setTimeout(() => {
            scrollPauseTimer = null;
            isSubpageScrolling = false;
            startLoop();
          }, 160);
        },
        { passive: true }
      );
      window.addEventListener("sonido:bg-pause-sync", () => {
        if (shouldRunLoop()) startLoop();
        else stopLoop();
      });
    }

    if (isHero && typeof IntersectionObserver !== "undefined") {
      const visibilityObserver = new IntersectionObserver(
        (entries) => {
          isCanvasVisible = Boolean(entries[0] && entries[0].isIntersecting);
          if (isCanvasVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.01 }
      );
      visibilityObserver.observe(heroSection);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    });

    startLoop();
  }

  /* --------------------------------------------------------------------------
     Subtle Scroll Reveal for Below-the-Fold Sections
     -------------------------------------------------------------------------- */
  function initScrollReveal() {
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const targets = document.querySelectorAll(
      ".content-tabs-section, .gallery-section, .supporting-pane > section"
    );
    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove("is-pending");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" }
    );

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      el.classList.add("section-reveal");
      if (rect.top > window.innerHeight * 0.92) {
        el.classList.add("is-pending");
        observer.observe(el);
      }
    });
  }

  /* --------------------------------------------------------------------------
     #23 Warm Ivory Cursor Spotlight on Cards (scoped to card containers)
     -------------------------------------------------------------------------- */
  function initCardSpotlights() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.querySelectorAll(".works-grid, .platform-list").forEach((container) => {
      let pendingCard = null;
      let pendingX = 0;
      let pendingY = 0;
      let rafScheduled = false;
      container.addEventListener(
        "pointermove",
        (e) => {
          const card = e.target.closest(".work-card, .platform-item");
          if (!card) return;
          pendingCard = card;
          pendingX = e.clientX;
          pendingY = e.clientY;
          if (rafScheduled) return;
          rafScheduled = true;
          requestAnimationFrame(() => {
            rafScheduled = false;
            if (!pendingCard) return;
            const rect = pendingCard.getBoundingClientRect();
            pendingCard.style.setProperty("--mx", `${pendingX - rect.left}px`);
            pendingCard.style.setProperty("--my", `${pendingY - rect.top}px`);
          });
        },
        { passive: true }
      );
    });
  }

  /* --------------------------------------------------------------------------
     #3 Back to Top Floating Button
     -------------------------------------------------------------------------- */
  function initBackToTop() {
    if (document.body && document.body.classList.contains("world-page-body")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "back-to-top";
    btn.setAttribute("aria-label", "ページ上部へ戻る");
    btn.title = "ページ上部へ戻る";
    btn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`;
    document.body.appendChild(btn);

    let rafPending = false;
    const update = () => {
      rafPending = false;
      btn.classList.toggle("is-visible", window.scrollY > 420);
    };
    update();
    window.addEventListener(
      "scroll",
      () => {
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(update);
      },
      { passive: true }
    );
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* --------------------------------------------------------------------------
     Orbital Rhythm Mini Game (Contact Page)
     -------------------------------------------------------------------------- */
  function initOrbitalGame() {
    const canvas = document.getElementById("orbital-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scoreEl = document.getElementById("orbital-score");
    const comboEl = document.getElementById("orbital-combo");
    const bestEl = document.getElementById("orbital-best");
    const livesEl = document.getElementById("orbital-lives");
    const actionBtn = document.getElementById("orbital-action-btn");
    const feedbackEl = document.getElementById("orbital-feedback");
    const soundBtn = document.getElementById("orbital-sound-toggle");
    const modeButtons = Array.from(document.querySelectorAll("[data-orbital-mode]"));

    const DIFFICULTIES = {
      normal: {
        bestKey: "sonido_orbital_best_v1",
        baseSpeed: 1.65,
        speedStep: 0.11,
        maxSpeed: 4.2,
        baseArc: 0.42,
        minArc: 0.24,
        arcStep: 0.009,
        scoreMult: 1,
      },
      hard: {
        bestKey: "sonido_orbital_best_hard_v1",
        baseSpeed: 2.35,
        speedStep: 0.14,
        maxSpeed: 5.4,
        baseArc: 0.3,
        minArc: 0.16,
        arcStep: 0.008,
        scoreMult: 1.5,
      },
    };
    const MAX_LIVES = 3;
    const SCALE_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51];

    let difficulty = "normal";
    let width = 360;
    let height = 360;
    let dpr = 1;
    let state = "idle"; // "idle" | "playing" | "gameover"
    let score = 0;
    let combo = 0;
    let lives = MAX_LIVES;
    let best = 0;

    function loadBest() {
      try {
        best = Number(localStorage.getItem(DIFFICULTIES[difficulty].bestKey) || 0) || 0;
      } catch {
        best = 0;
      }
    }
    loadBest();

    function getRank(s) {
      if (s >= 2000) return "S";
      if (s >= 1000) return "A";
      if (s >= 400) return "B";
      return "C";
    }

    let angle = -Math.PI / 2;
    let direction = 1;
    let speed = 1.65; // rad/sec
    let targetAngle = Math.PI * 0.25;
    let targetHalf = 0.42;
    let flashText = "";
    let flashColor = "#f5ebd2";
    let flashAlpha = 0;
    let missFlash = 0;
    let muted = false;
    let audioCtx = null;

    const trail = [];
    const ripples = [];
    const sparks = [];
    const bgStars = Array.from({ length: 42 }, () => ({
      nx: Math.random(),
      ny: Math.random(),
      r: 0.5 + Math.random() * 1.1,
      a: 0.15 + Math.random() * 0.45,
      p: Math.random() * Math.PI * 2,
    }));

    function ensureAudio() {
      if (muted) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    function playTone(kind, currentCombo) {
      const ac = ensureAudio();
      if (!ac) return;
      const now = ac.currentTime;

      if (kind === "miss") {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.22);
        return;
      }

      const freq = SCALE_NOTES[(Math.max(0, currentCombo - 1)) % SCALE_NOTES.length];
      const freqs = kind === "perfect" ? [freq, freq * 1.5] : [freq];
      freqs.forEach((f, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now);
        const peak = idx === 0 ? 0.11 : 0.045;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      });
    }

    function updateHud() {
      if (scoreEl) scoreEl.textContent = String(score);
      if (comboEl) comboEl.textContent = String(combo);
      if (bestEl) bestEl.textContent = String(best);
      if (livesEl) {
        livesEl.innerHTML = Array.from({ length: MAX_LIVES }, (_, i) => {
          const lost = i >= lives;
          return `<span class="orbital-life-dot${lost ? " is-lost" : ""}" aria-hidden="true"></span>`;
        }).join("");
      }
      if (actionBtn) {
        if (state === "playing") {
          actionBtn.textContent = "リセット";
        } else if (state === "gameover") {
          actionBtn.textContent = "もう一回プレイ";
        } else {
          actionBtn.textContent = "ゲームを始める";
        }
      }
    }

    function normalizeAngleDiff(a, b) {
      let diff = (a - b) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return Math.abs(diff);
    }

    function pickNextTarget() {
      const cfg = DIFFICULTIES[difficulty];
      const offset = (Math.PI * 0.55 + Math.random() * Math.PI * 0.85) * direction;
      targetAngle = (angle + offset + Math.PI * 4) % (Math.PI * 2);
      targetHalf = Math.max(cfg.minArc, cfg.baseArc - combo * cfg.arcStep);
    }

    function spawnHitEffects(cx, cy, radius, colorRgb, count) {
      const sx = cx + Math.cos(angle) * radius;
      const sy = cy + Math.sin(angle) * radius;
      ripples.push({ x: sx, y: sy, r: 8, alpha: 0.65, color: colorRgb });
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 2.6;
        sparks.push({
          x: sx,
          y: sy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.0 + Math.random() * 1.4,
          alpha: 0.9,
          color: colorRgb,
        });
      }
    }

    function startGame() {
      const cfg = DIFFICULTIES[difficulty];
      state = "playing";
      score = 0;
      combo = 0;
      lives = MAX_LIVES;
      speed = cfg.baseSpeed;
      direction = 1;
      angle = -Math.PI / 2;
      trail.length = 0;
      pickNextTarget();
      flashText = difficulty === "hard" ? "HARD START" : "START";
      flashColor = "#f5ebd2";
      flashAlpha = 0.9;
      if (feedbackEl) feedbackEl.textContent = "光る弧に合わせてクリック / Space";
      updateHud();
    }

    function handleTrigger() {
      if (state !== "playing") {
        startGame();
        return;
      }

      const cfg = DIFFICULTIES[difficulty];
      const cx = width * 0.5;
      const cy = height * 0.5;
      const radius = Math.min(width, height) * 0.34;
      const diff = normalizeAngleDiff(angle, targetAngle);

      if (diff <= targetHalf) {
        const isPerfect = diff <= targetHalf * 0.44;
        combo += 1;
        const mult = (1 + Math.min(4, Math.floor(combo / 5) * 0.5)) * cfg.scoreMult;
        const pts = Math.round((isPerfect ? 100 : 50) * mult);
        score += pts;
        if (score > best) {
          best = score;
          try {
            localStorage.setItem(cfg.bestKey, String(best));
          } catch {
            // Ignore storage errors
          }
        }
        direction *= -1;
        speed = Math.min(cfg.maxSpeed, cfg.baseSpeed + combo * cfg.speedStep);
        spawnHitEffects(
          cx,
          cy,
          radius,
          isPerfect ? "245, 235, 210" : "186, 214, 255",
          isPerfect ? 14 : 8
        );
        playTone(isPerfect ? "perfect" : "good", combo);
        flashText = isPerfect ? `PERFECT +${pts}` : `GOOD +${pts}`;
        flashColor = isPerfect ? "#f5ebd2" : "#bad6ff";
        flashAlpha = 1;
        if (feedbackEl) {
          feedbackEl.textContent = isPerfect ? "Nice timing!" : "Good!";
        }
        pickNextTarget();
      } else {
        combo = 0;
        lives -= 1;
        missFlash = 0.32;
        playTone("miss", 0);
        if (lives <= 0) {
          state = "gameover";
          const rank = getRank(score);
          flashText = `RANK ${rank}`;
          flashColor = "#f4a4a4";
          flashAlpha = 1;
          if (feedbackEl) feedbackEl.textContent = `Rank ${rank} · Score ${score} — Click / Space to retry`;
        } else {
          flashText = "MISS";
          flashColor = "#f4a4a4";
          flashAlpha = 1;
          if (feedbackEl) feedbackEl.textContent = `残りライフ ${lives}`;
        }
      }

      updateHud();
    }

    function resizeCanvas() {
      const rect = canvas.parentElement.getBoundingClientRect();
      const nextW = Math.max(200, Math.floor(rect.width));
      const nextH = Math.max(200, Math.floor(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextW === width && nextH === height && nextDpr === dpr && canvas.width > 0) {
        return;
      }
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeCanvas();
    let orbitalResizeTimer = null;
    window.addEventListener(
      "resize",
      () => {
        if (orbitalResizeTimer) clearTimeout(orbitalResizeTimer);
        orbitalResizeTimer = setTimeout(() => {
          orbitalResizeTimer = null;
          resizeCanvas();
        }, 120);
      },
      { passive: true }
    );
    updateHud();

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (document.activeElement && typeof document.activeElement.blur === "function") {
        document.activeElement.blur();
      }
      handleTrigger();
    });

    if (actionBtn) {
      actionBtn.addEventListener("click", () => {
        actionBtn.blur();
        startGame();
      });
    }

    modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        btn.blur();
        const nextMode = btn.getAttribute("data-orbital-mode");
        if (!nextMode || !DIFFICULTIES[nextMode] || nextMode === difficulty) return;
        difficulty = nextMode;
        modeButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        });
        loadBest();
        state = "idle";
        score = 0;
        combo = 0;
        lives = MAX_LIVES;
        targetHalf = DIFFICULTIES[difficulty].baseArc;
        if (feedbackEl) {
          feedbackEl.textContent =
            difficulty === "hard" ? "Hard mode (1.5x) — Click / Space" : "Click / Space to start";
        }
        updateHud();
      });
    });

    if (soundBtn) {
      soundBtn.addEventListener("click", () => {
        soundBtn.blur();
        muted = !muted;
        soundBtn.classList.toggle("is-muted", muted);
        soundBtn.setAttribute("aria-pressed", muted ? "true" : "false");
        soundBtn.setAttribute("aria-label", muted ? "サウンドをオン" : "サウンドをミュート");
        soundBtn.innerHTML = muted
          ? `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
          : `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
      });
    }

    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      const isSpace = e.code === "Space" || e.key === " ";
      const isEnterRetry = e.code === "Enter" && state !== "playing";
      if (!isSpace && !isEnterRetry) return;
      const activeEl = document.activeElement;
      const tag = activeEl ? activeEl.tagName : "";
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (activeEl && activeEl.isContentEditable) ||
        (activeEl && activeEl.closest && activeEl.closest("#contact-form"))
      ) {
        return;
      }
      e.preventDefault();
      handleTrigger();
    });

    let lastTime = performance.now();
    let rafId = null;
    let isGameVisible = true;

    function startOrbitalLoop() {
      if (rafId === null && isGameVisible && !document.hidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    }

    function stopOrbitalLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    if (typeof IntersectionObserver !== "undefined") {
      const gameObserver = new IntersectionObserver(
        (entries) => {
          isGameVisible = Boolean(entries[0] && entries[0].isIntersecting);
          if (isGameVisible) startOrbitalLoop();
          else stopOrbitalLoop();
        },
        { threshold: 0.01 }
      );
      gameObserver.observe(canvas);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopOrbitalLoop();
      else startOrbitalLoop();
    });

    function frame(now) {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      const tSec = now * 0.001;

      if (state === "playing") {
        angle += speed * direction * dt;
      } else {
        angle += 0.55 * dt;
      }

      const cx = width * 0.5;
      const cy = height * 0.5;
      const radius = Math.min(width, height) * 0.34;
      const satX = cx + Math.cos(angle) * radius;
      const satY = cy + Math.sin(angle) * radius;

      trail.push({ x: satX, y: satY });
      if (trail.length > 16) trail.shift();

      ctx.clearRect(0, 0, width, height);

      // Subtle background stars (+ #26 combo-reactive pulse)
      const auraStrength = state === "playing" && combo >= 5 ? Math.min(1, (combo - 4) / 10) : 0;
      const starPulseRate = 1.4 + auraStrength * 3.0;
      for (let i = 0; i < bgStars.length; i++) {
        const s = bgStars[i];
        const a = Math.min(
          0.95,
          (s.a + auraStrength * 0.14) * (0.65 + 0.35 * Math.sin(tSec * starPulseRate + s.p))
        );
        ctx.fillStyle = auraStrength > 0.35
          ? `rgba(245, 235, 210, ${a.toFixed(3)})`
          : `rgba(220, 232, 255, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.nx * width, s.ny * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // #26 Combo Aura Glow
      if (auraStrength > 0.01) {
        const pulse = 0.85 + 0.15 * Math.sin(tSec * 4.5);
        const auraR = radius * (1.28 + auraStrength * 0.18);
        const ag = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, auraR);
        ag.addColorStop(0, `rgba(245, 235, 210, ${(0.09 * auraStrength * pulse).toFixed(3)})`);
        ag.addColorStop(0.65, `rgba(182, 206, 255, ${(0.045 * auraStrength * pulse).toFixed(3)})`);
        ag.addColorStop(1, "rgba(8, 8, 10, 0)");
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Miss red flash
      if (missFlash > 0.005) {
        ctx.fillStyle = `rgba(244, 120, 120, ${missFlash.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        missFlash *= 0.88;
      }

      // Inner decorative orbit
      ctx.strokeStyle = auraStrength > 0.01
        ? `rgba(245, 235, 210, ${(0.08 + auraStrength * 0.12).toFixed(3)})`
        : "rgba(182, 206, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2);
      ctx.stroke();

      // Main orbit track
      ctx.strokeStyle = auraStrength > 0.01
        ? `rgba(245, 235, 210, ${(0.16 + auraStrength * 0.22).toFixed(3)})`
        : "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Target arc (warm ivory glow)
      if (state === "playing" || state === "idle") {
        ctx.save();
        ctx.strokeStyle = "rgba(245, 235, 210, 0.25)";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, radius, targetAngle - targetHalf, targetAngle + targetHalf);
        ctx.stroke();

        ctx.strokeStyle = "#f5ebd2";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, targetAngle - targetHalf, targetAngle + targetHalf);
        ctx.stroke();

        // Perfect core marker
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          radius,
          targetAngle - targetHalf * 0.35,
          targetAngle + targetHalf * 0.35
        );
        ctx.stroke();
        ctx.restore();
      }

      // Satellite trail
      for (let i = 0; i < trail.length - 1; i++) {
        const p = trail[i];
        const ratio = (i + 1) / trail.length;
        ctx.fillStyle = `rgba(245, 235, 210, ${(ratio * 0.35).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5 + ratio * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Satellite glow & core
      const sg = ctx.createRadialGradient(satX, satY, 0, satX, satY, 18);
      sg.addColorStop(0, "rgba(245, 235, 210, 0.7)");
      sg.addColorStop(1, "rgba(245, 235, 210, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(satX, satY, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(satX, satY, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Hit ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 2.6;
        rp.alpha *= 0.92;
        if (rp.alpha < 0.02) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Hit sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.alpha *= 0.93;
        if (sp.alpha < 0.02) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(${sp.color}, ${sp.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Center core label
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (state === "idle") {
        ctx.fillStyle = "rgba(245, 235, 210, 0.88)";
        ctx.font = '500 14px "Geist", "Noto Sans JP", sans-serif';
        ctx.fillText("TAP OR SPACE", cx, cy - 6);
        ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
        ctx.font = '400 11px "Geist", "Noto Sans JP", sans-serif';
        ctx.fillText("TO PLAY", cx, cy + 12);
      } else if (state === "gameover") {
        ctx.fillStyle = "#f4a4a4";
        ctx.font = '600 13px "Geist", sans-serif';
        ctx.fillText("GAME OVER", cx, cy - 16);
        ctx.fillStyle = "#f5ebd2";
        ctx.font = '600 18px "Playfair Display", serif';
        ctx.fillText(`RANK ${getRank(score)}`, cx, cy + 4);
        ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
        ctx.font = '400 11px "Geist", sans-serif';
        ctx.fillText(`SCORE ${score}`, cx, cy + 22);
      } else if (flashAlpha > 0.04) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, flashAlpha);
        ctx.fillStyle = flashColor;
        ctx.font = '600 13px "Geist", sans-serif';
        ctx.fillText(flashText, cx, cy);
        ctx.restore();
        flashAlpha *= 0.94;
      } else if (combo > 0) {
        ctx.fillStyle = "rgba(245, 235, 210, 0.72)";
        ctx.font = '500 18px "Playfair Display", serif';
        ctx.fillText(`${combo}x`, cx, cy);
      }

      if (!isGameVisible || document.hidden) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(frame);
    }

    startOrbitalLoop();
  }

  /* --------------------------------------------------------------------------
     #6 Nav Link Hover Prefetch
     -------------------------------------------------------------------------- */
  function initNavPrefetch() {
    const prefetched = new Set();
    document.querySelectorAll('.site-nav a[href$=".html"]').forEach((link) => {
      link.addEventListener(
        "pointerenter",
        () => {
          const href = link.getAttribute("href");
          if (!href || prefetched.has(href)) return;
          prefetched.add(href);
          const el = document.createElement("link");
          el.rel = "prefetch";
          el.href = href;
          document.head.appendChild(el);
        },
        { passive: true, once: true }
      );
    });
  }

  /* --------------------------------------------------------------------------
     #7 Gallery Floating Current Year Pill
     -------------------------------------------------------------------------- */
  function initGalleryYearPill() {
    const galleryEl = document.getElementById("gallery");
    const gridEl = document.getElementById("gallery-grid");
    if (!galleryEl || !gridEl || galleryEl.getAttribute("data-gallery-mode") === "preview") {
      return;
    }
    const pill = document.createElement("div");
    pill.className = "gallery-year-pill";
    pill.setAttribute("aria-hidden", "true");
    document.body.appendChild(pill);

    let ticking = false;
    const updateYear = () => {
      ticking = false;
      if (gridEl.hidden || window.scrollY < 320) {
        pill.classList.remove("is-visible");
        return;
      }
      const cards = gridEl.querySelectorAll(".gallery-card");
      let activeYear = "";
      for (let i = 0; i < cards.length; i++) {
        const rect = cards[i].getBoundingClientRect();
        if (rect.bottom >= 110) {
          const timeEl = cards[i].querySelector(".film-date");
          const y = timeEl ? (timeEl.textContent || "").slice(0, 4) : "";
          if (/^20\d{2}$/.test(y)) {
            activeYear = y;
            break;
          }
        }
      }
      if (activeYear) {
        pill.textContent = `${activeYear} 年`;
        pill.classList.add("is-visible");
      } else {
        pill.classList.remove("is-visible");
      }
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateYear);
        }
      },
      { passive: true }
    );
  }

  /* --------------------------------------------------------------------------
     #2 Mobile Slide Drawer Navigation (<= 768px)
     -------------------------------------------------------------------------- */
  function initMobileNavDrawer() {
    const headerInner = document.querySelector(".site-header .header-inner");
    const siteNav = document.querySelector(".site-header .site-nav");
    if (!headerInner || !siteNav) return;

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "mobile-nav-toggle";
    toggleBtn.setAttribute("aria-label", "メニューを開く");
    toggleBtn.setAttribute("aria-expanded", "false");
    toggleBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`;
    headerInner.appendChild(toggleBtn);

    const backdrop = document.createElement("div");
    backdrop.className = "mobile-drawer-backdrop";
    backdrop.hidden = true;

    const drawer = document.createElement("aside");
    drawer.className = "mobile-drawer";
    drawer.setAttribute("aria-label", "モバイルナビゲーション");
    drawer.setAttribute("aria-hidden", "true");

    const linksHtml = Array.from(siteNav.querySelectorAll("a"))
      .map((a) => {
        const href = a.getAttribute("href") || "#";
        const label = a.textContent || "";
        const isCurrent = a.classList.contains("is-current");
        return `<a href="${escapeHtml(href)}" class="mobile-drawer-link${isCurrent ? " is-current" : ""}"${isCurrent ? ' aria-current="page"' : ""}><span>${escapeHtml(label)}</span><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></a>`;
      })
      .join("");

    drawer.innerHTML = `
      <div class="mobile-drawer-head">
        <span class="mobile-drawer-title">Navigation</span>
        <button type="button" class="mobile-drawer-close" aria-label="メニューを閉じる">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
        </button>
      </div>
      <nav class="mobile-drawer-nav">${linksHtml}</nav>
      <div class="mobile-drawer-foot">
        <button type="button" class="mobile-drawer-cmd-btn" data-open-cmd>
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <span>サイト内を横断検索</span>
        </button>
      </div>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    const closeBtn = drawer.querySelector(".mobile-drawer-close");
    const cmdBtn = drawer.querySelector("[data-open-cmd]");

    function openDrawer() {
      backdrop.hidden = false;
      requestAnimationFrame(() => {
        backdrop.classList.add("is-open");
        drawer.classList.add("is-open");
      });
      drawer.setAttribute("aria-hidden", "false");
      toggleBtn.setAttribute("aria-expanded", "true");
      document.body.classList.add("is-drawer-open");
    }

    function closeDrawer() {
      backdrop.classList.remove("is-open");
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      toggleBtn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("is-drawer-open");
      setTimeout(() => {
        if (!drawer.classList.contains("is-open")) backdrop.hidden = true;
      }, 240);
    }

    toggleBtn.addEventListener("click", () => {
      if (drawer.classList.contains("is-open")) closeDrawer();
      else openDrawer();
    });
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    backdrop.addEventListener("click", closeDrawer);
    if (cmdBtn) {
      cmdBtn.addEventListener("click", () => {
        closeDrawer();
        window.dispatchEvent(new Event("sonido:open-cmd"));
      });
    }
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawer.classList.contains("is-open")) {
        closeDrawer();
      }
    });
  }

  /* --------------------------------------------------------------------------
     #3 Command Palette (Ctrl+K / Cmd+K) Cross-Site Search & Jump
     -------------------------------------------------------------------------- */
  function initCommandPalette() {
    const items = [
      { type: "Page", title: "Home", sub: "トップページ", href: "./index.html" },
      { type: "Page", title: "Works", sub: "GitHub 制作物・リポジトリ一覧", href: "./works.html" },
      { type: "Page", title: "Note", sub: "Note 記事アーカイブ", href: "./notes.html" },
      { type: "Page", title: "Films", sub: "Letterboxd 映画視聴ログ", href: "./films.html" },
      { type: "Page", title: "Music", sub: "Spotify / YouTube プレイリスト", href: "./music.html" },
      { type: "Page", title: "Gallery", sub: "スクリーンショット & 3D ビュー", href: "./gallery.html" },
      { type: "Page", title: "World", sub: "リキッドガラスリングのワールド鑑賞", href: "./world.html" },
      { type: "Page", title: "Links", sub: "SNS・外部プラットフォーム一覧", href: "./links.html" },
      { type: "Page", title: "About", sub: "プロフィール・使用機材・好み", href: "./about.html" },
      { type: "Page", title: "Contact", sub: "お問い合わせ・ミニゲーム", href: "./contact.html" },
    ];

    (data.works || []).forEach((w) => {
      items.push({
        type: "Work",
        title: w.name || "Untitled",
        sub: [w.language, w.description].filter(Boolean).join(" · "),
        href: w.url || "./works.html",
        external: Boolean(w.url),
      });
    });

    (data.notes || []).forEach((n) => {
      const slug = n.slug ? `?note=${encodeURIComponent(n.slug)}` : "";
      items.push({
        type: "Note",
        title: n.title || "Note",
        sub: [n.date, (n.tags || []).join(" ")].filter(Boolean).join(" · "),
        href: `./notes.html${slug}`,
      });
    });

    (data.films || []).forEach((f) => {
      items.push({
        type: "Film",
        title: f.title || "Film",
        sub: [f.rating ? `★${f.rating}` : "", f.year, f.watchedDate].filter(Boolean).join(" · "),
        href: f.url || "./films.html",
        external: Boolean(f.url),
      });
    });

    (data.worlds || []).forEach((w) => {
      items.push({
        type: "World",
        title: w.title || "World",
        sub: w.caption || "VRChat World",
        href: "./world.html",
      });
    });

    const overlay = document.createElement("div");
    overlay.className = "cmd-palette-overlay";
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="cmd-palette-dialog" role="dialog" aria-modal="true" aria-label="サイト内クイック検索">
        <div class="cmd-palette-input-row">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="search" id="cmd-palette-input" name="cmd-palette-search" class="cmd-palette-input" placeholder="ページ・Works・Note・映画・World を検索..." autocomplete="off" spellcheck="false" />
          <kbd class="cmd-esc-hint">ESC</kbd>
        </div>
        <div class="cmd-palette-list" role="listbox"></div>
        <div class="cmd-palette-foot">
          <span>↑↓ で選択 · Enter で開く</span>
          <span class="cmd-palette-count"></span>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const inputEl = overlay.querySelector(".cmd-palette-input");
    const listEl = overlay.querySelector(".cmd-palette-list");
    const countEl = overlay.querySelector(".cmd-palette-count");
    let filtered = items.slice(0, 12);
    let activeIdx = 0;

    function renderResults() {
      if (countEl) countEl.textContent = `${filtered.length} 件`;
      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="cmd-palette-empty">一致する項目が見つかりませんでした。</div>`;
        return;
      }
      listEl.innerHTML = filtered
        .map(
          (item, i) => `
          <button type="button" class="cmd-palette-item${i === activeIdx ? " is-active" : ""}" role="option" aria-selected="${i === activeIdx ? "true" : "false"}" data-cmd-idx="${i}">
            <span class="cmd-palette-badge">${escapeHtml(item.type)}</span>
            <span class="cmd-palette-text">
              <span class="cmd-palette-title">${escapeHtml(item.title)}</span>
              ${item.sub ? `<span class="cmd-palette-sub">${escapeHtml(item.sub)}</span>` : ""}
            </span>
          </button>
        `
        )
        .join("");
    }

    function executeItem(item) {
      if (!item) return;
      closePalette();
      if (item.external) {
        window.open(item.href, "_blank", "noopener,noreferrer");
      } else {
        window.location.href = item.href;
      }
    }

    function openPalette() {
      overlay.hidden = false;
      requestAnimationFrame(() => overlay.classList.add("is-open"));
      inputEl.value = "";
      filtered = items.slice(0, 12);
      activeIdx = 0;
      renderResults();
      setTimeout(() => inputEl.focus(), 10);
    }

    function closePalette() {
      overlay.classList.remove("is-open");
      setTimeout(() => {
        if (!overlay.classList.contains("is-open")) overlay.hidden = true;
      }, 160);
    }

    inputEl.addEventListener("input", () => {
      const q = inputEl.value.trim().toLowerCase();
      if (!q) {
        filtered = items.slice(0, 12);
      } else {
        filtered = items
          .filter(
            (it) =>
              it.title.toLowerCase().includes(q) ||
              it.sub.toLowerCase().includes(q) ||
              it.type.toLowerCase().includes(q)
          )
          .slice(0, 20);
      }
      activeIdx = 0;
      renderResults();
    });

    listEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cmd-idx]");
      if (!btn) return;
      const idx = Number(btn.dataset.cmdIdx);
      executeItem(filtered[idx]);
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closePalette();
    });

    window.addEventListener("sonido:open-cmd", openPalette);

    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (overlay.hidden) openPalette();
        else closePalette();
        return;
      }
      if (overlay.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closePalette();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filtered.length > 0) {
          activeIdx = (activeIdx + 1) % filtered.length;
          renderResults();
          const activeEl = listEl.querySelector(".cmd-palette-item.is-active");
          if (activeEl) activeEl.scrollIntoView({ block: "nearest" });
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filtered.length > 0) {
          activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
          renderResults();
          const activeEl = listEl.querySelector(".cmd-palette-item.is-active");
          if (activeEl) activeEl.scrollIntoView({ block: "nearest" });
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        executeItem(filtered[activeIdx]);
      }
    });
  }

  /* --------------------------------------------------------------------------
     #9 Unified Image Load Error Fallback with Retry
     -------------------------------------------------------------------------- */
  function initImageErrorFallback() {
    document.addEventListener(
      "error",
      (e) => {
        const img = e.target;
        if (!img || img.tagName !== "IMG") return;
        if (img.classList.contains("brand-icon") || img.dataset.fallbackApplied === "1") return;
        const host = img.parentElement;
        if (!host) return;
        img.dataset.fallbackApplied = "1";
        img.classList.add("is-img-broken");

        if (host.querySelector(".img-error-fallback")) return;
        if (getComputedStyle(host).position === "static") {
          host.style.position = "relative";
        }
        const origSrc = img.getAttribute("src") || "";
        const overlay = document.createElement("div");
        overlay.className = "img-error-fallback";
        overlay.innerHTML = `
          <span class="img-error-label">画像を読み込めませんでした</span>
          <button type="button" class="img-error-retry">再試行</button>
        `;
        const retryBtn = overlay.querySelector(".img-error-retry");
        if (retryBtn) {
          retryBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (!origSrc) return;
            overlay.remove();
            img.dataset.fallbackApplied = "";
            img.classList.remove("is-img-broken");
            const sep = origSrc.includes("?") ? "&" : "?";
            img.src = `${origSrc}${sep}retry=${Date.now()}`;
          });
        }
        host.appendChild(overlay);
      },
      true
    );
  }

  /* --------------------------------------------------------------------------
     #7 + #16 PWA Service Worker Registration, Offline Banner & Update Toast
     -------------------------------------------------------------------------- */
  function initServiceWorker() {
    // Offline status banner
    let offlineBanner = null;
    function syncOfflineBanner() {
      const isOffline = navigator.onLine === false;
      if (isOffline) {
        if (!offlineBanner) {
          offlineBanner = document.createElement("div");
          offlineBanner.className = "offline-status-banner";
          offlineBanner.setAttribute("role", "status");
          offlineBanner.textContent = "オフライン表示中 — キャッシュ済みのコンテンツを表示しています";
          document.body.appendChild(offlineBanner);
        }
        requestAnimationFrame(() => offlineBanner.classList.add("is-visible"));
      } else if (offlineBanner) {
        offlineBanner.classList.remove("is-visible");
      }
    }
    syncOfflineBanner();
    window.addEventListener("online", syncOfflineBanner);
    window.addEventListener("offline", syncOfflineBanner);

    if (
      !("serviceWorker" in navigator) ||
      (window.location.protocol !== "https:" &&
        window.location.hostname !== "127.0.0.1" &&
        window.location.hostname !== "localhost")
    ) {
      return;
    }

    function showUpdateToast() {
      if (document.querySelector(".sw-update-toast")) return;
      const toast = document.createElement("div");
      toast.className = "sw-update-toast";
      toast.setAttribute("role", "status");
      toast.innerHTML = `
        <span>新しいバージョンが利用可能です</span>
        <button type="button" class="sw-update-btn">再読み込み</button>
        <button type="button" class="sw-update-dismiss" aria-label="閉じる">×</button>
      `;
      const reloadBtn = toast.querySelector(".sw-update-btn");
      const dismissBtn = toast.querySelector(".sw-update-dismiss");
      if (reloadBtn) reloadBtn.addEventListener("click", () => window.location.reload());
      if (dismissBtn) dismissBtn.addEventListener("click", () => toast.remove());
      document.body.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add("is-visible"));
    }

    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .then((reg) => {
          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                showUpdateToast();
              }
            });
          });
        })
        .catch(() => {});
    });
  }

  /* --------------------------------------------------------------------------
     #23 Magnetic Hover Micro-interaction on Hero Hairline & Primary CTAs
     -------------------------------------------------------------------------- */
  function initMagneticElements() {
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return;
    }
    const targets = document.querySelectorAll(
      ".hero-scroll-hairline, .button-primary, .page-head-actions .button-secondary"
    );
    targets.forEach((el) => {
      let rafId = null;
      let tx = 0;
      let ty = 0;
      el.classList.add("is-magnetic");

      el.addEventListener(
        "pointermove",
        (e) => {
          const rect = el.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
          const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
          const strength = el.classList.contains("hero-scroll-hairline") ? 6 : 4;
          tx = nx * strength;
          ty = ny * strength;
          if (rafId !== null) return;
          rafId = requestAnimationFrame(() => {
            rafId = null;
            el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
          });
        },
        { passive: true }
      );

      el.addEventListener("pointerleave", () => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        el.style.transform = "";
      });
    });
  }

  renderSite();
  initHeaderScroll();
  initMobileNavDrawer();
  initCommandPalette();
  initImageErrorFallback();
  initScrollReveal();
  initCardSpotlights();
  initMagneticElements();
  initBackToTop();
  initNavPrefetch();
  initGalleryYearPill();
  initServiceWorker();
  initOrbitalGame();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMembrane);
  } else {
    initMembrane();
  }
})();
