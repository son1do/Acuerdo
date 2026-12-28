(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;
  const {
    data,
    escapeHtml,
    normalizeSearchText,
    syncQueryParams,
    renderStarIcons,
  } = S;

  const {
    platforms = [],
    films = [],
  } = data;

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
                loading="${idx < 4 ? "eager" : "lazy"}"
                ${idx < 4 ? 'fetchpriority="high"' : ""}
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
        if (vw < 480) return 156;
        if (vw < 640) return 186;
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
        const edgeScale = Math.max(0.5, 1 - EDGE_SLOT * SCALE_STEP);
        const edgeW = Math.round(cardSize * edgeScale);
        const edgeH = Math.round(cardHeight * edgeScale);
        const edgeR = Math.round(CARD_RADIUS * edgeScale);
        const edgeRot = FAN_ROTATION * EDGE_SLOT;
        const availW = viewport ? viewport.clientWidth : window.innerWidth;
        const maxFitSpread = availW > edgeW + 24 ? (availW - edgeW - 24) / (EDGE_SLOT * 2) : cardSize * FAN_SPREAD;
        spread = Math.min(cardSize * FAN_SPREAD, Math.max(44, maxFitSpread));
        if (viewport) {
          viewport.style.height = `${cardHeight + 52}px`;
        }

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

      const detailWrap = document.getElementById("films-deck-detail");
      const DECK_GLOW_PALETTE = [
        "251, 146, 60",
        "232, 121, 95",
        "125, 168, 224",
        "214, 178, 118",
        "186, 134, 212",
        "104, 184, 156",
        "234, 154, 132",
        "162, 178, 216",
      ];

      function pickFilmGlowRgb(film) {
        const key = String((film && (film.title || film.titleJa)) || "film");
        let hash = 0;
        for (let i = 0; i < key.length; i++) {
          hash = (hash * 31 + key.charCodeAt(i)) | 0;
        }
        return DECK_GLOW_PALETTE[Math.abs(hash) % DECK_GLOW_PALETTE.length];
      }

      let lastRenderedPos = NaN;

      function updateDetail(idx) {
        if (idx === centeredIndex || deckItems.length === 0) return;
        const hadPrev = centeredIndex !== -1;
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
        if (filmsDeckStage) {
          filmsDeckStage.style.setProperty("--deck-glow-rgb", pickFilmGlowRgb(f));
        }
        if (hadPrev && detailWrap && !reducedMotionQuery.matches) {
          detailWrap.classList.remove("is-switching");
          void detailWrap.offsetWidth;
          detailWrap.classList.add("is-switching");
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
          // Skip DOM layout updates when completely idle (#1)
          const needsUpdate =
            isEntering ||
            isDragging ||
            velocity !== 0 ||
            Math.abs(scrollPos - lastRenderedPos) > 0.0001;
          if (needsUpdate) {
            lastRenderedPos = scrollPos;
            updateCards(now);
          }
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
        window.addEventListener("blur", endDrag);
        document.addEventListener("visibilitychange", () => {
          if (document.hidden) endDrag();
        });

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
            // Allow normal vertical page scrolling; capture horizontal wheel or Shift+Wheel (#28)
            if (absX <= absY * 0.5 && !e.shiftKey) return;
            const delta = absX > absY * 0.5 ? e.deltaX : e.deltaY;
            if (Math.abs(delta) > 2) {
              e.preventDefault();
              scrollPos += delta * 0.003;
              velocity = delta * 0.001;
            }
          },
          { passive: false }
        );

        function activateDeckCard(card) {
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
        }

        viewport.addEventListener("click", (e) => {
          if (performance.now() < suppressClickUntil) return;
          activateDeckCard(e.target.closest(".films-deck-card"));
        });

        viewport.addEventListener("keydown", (e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          const card = e.target.closest(".films-deck-card");
          if (!card) return;
          e.preventDefault();
          activateDeckCard(card);
        });
      }

      if (prevBtn) prevBtn.addEventListener("click", () => stepBy(-1));
      if (nextBtn) nextBtn.addEventListener("click", () => stepBy(1));

      window.addEventListener("keydown", (e) => {
        if (!isActive) return;
        if (S.isModalOpen && S.isModalOpen()) return;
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
          if (isActive) {
            layoutMetrics();
            lastRenderedPos = NaN;
          }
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
          lastRenderedPos = NaN;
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
          document.body.dataset.carousel3dActive = "1";
          window.dispatchEvent(new Event("sonido:bg-pause-sync"));
          layoutMetrics();
          lastRenderedPos = NaN;
          if (!wasActive) {
            isEntering = !reducedMotionQuery.matches;
            entranceStartAt = performance.now();
          }
          startLoop();
        },
        deactivate() {
          isActive = false;
          delete document.body.dataset.carousel3dActive;
          window.dispatchEvent(new Event("sonido:bg-pause-sync"));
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

})();
