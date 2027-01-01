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
      const resetChip = filmsHistogram.querySelector("#films-hist-reset");
      if (resetChip) {
        if (currentFilmExactBucket) {
          resetChip.hidden = false;
          resetChip.textContent = `★${currentFilmExactBucket} のみ表示中 ×`;
        } else {
          resetChip.hidden = true;
        }
      }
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
    if (filmsEmpty) {
      filmsEmpty.hidden = list.length > 0;
      if (list.length === 0 && !filmsEmpty.querySelector(".empty-reset-btn")) {
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "button-secondary button-compact empty-reset-btn";
        resetBtn.textContent = "フィルタをリセット";
        resetBtn.addEventListener("click", () => {
          currentFilmQuery = "";
          currentFilmRating = "all";
          currentFilmExactBucket = "";
          currentFilmYear = "all";
          currentFilmReviewOnly = false;
          if (filmsSearch) filmsSearch.value = "";
          if (filmsRatingFilter) filmsRatingFilter.value = "all";
          if (filmsYearFilter) filmsYearFilter.value = "all";
          if (filmsReviewOnlyBtn) {
            filmsReviewOnlyBtn.classList.remove("is-active");
            filmsReviewOnlyBtn.setAttribute("aria-pressed", "false");
          }
          renderFilms();
          syncFilmsQueryToUrl();
        });
        filmsEmpty.appendChild(resetBtn);
      }
    }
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
    const samples = Object.fromEntries(buckets.map((b) => [b.key, []]));
    let totalRated = 0;
    films.forEach((f) => {
      const b = getFilmRatingBucket(f.rating);
      if (b && b in counts) {
        counts[b] += 1;
        totalRated += 1;
        if (samples[b].length < 3) {
          const title = f.titleJa || f.title || "";
          if (title) samples[b].push(title);
        }
      }
    });
    const maxCount = Math.max(1, ...Object.values(counts));
    filmsHistogram.hidden = false;
    filmsHistogram.innerHTML = `
      <div class="films-hist-head">
        <span class="film-stat-label">評価分布 0.5–5.0（クリックで絞り込み）</span>
        <button type="button" class="films-hist-active-chip" id="films-hist-reset" hidden></button>
      </div>
      <div class="films-hist-bars">
        ${buckets
          .map((b, idx) => {
            const count = counts[b.key] || 0;
            const pct = count > 0 ? Math.max(14, Math.round((count / maxCount) * 100)) : 4;
            const sharePct = totalRated > 0 ? Math.round((count / totalRated) * 100) : 0;
            const sampleText = samples[b.key].length > 0
              ? `<span class="films-hist-tooltip-samples">${escapeHtml(samples[b.key].join(" / "))}</span>`
              : "";
            return `
              <button
                type="button"
                class="films-hist-bar-btn${count === 0 ? " is-zero" : ""}"
                data-hist-bucket="${b.key}"
                aria-pressed="false"
                title="★${b.label}（${count} 本 / ${sharePct}%）で絞り込み"
              >
                <span class="films-hist-tooltip" aria-hidden="true"><span>★${b.label} · ${count}本 (${sharePct}%)</span>${sampleText}</span>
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
      if (e.target.closest("#films-hist-reset")) {
        currentFilmExactBucket = "";
        syncFilmsFilterControlsUI();
        syncFilmsQuery();
        renderFilms();
        return;
      }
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
    filmsDeckController = typeof S.createFilmsDeck === "function" ? S.createFilmsDeck(filmsDeckStage) : null;
  }

  function syncFilmsViewUI() {
    filmsViewBtns.forEach((btn) => {
      const active = btn.getAttribute("data-films-view") === currentFilmsView;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  const FILMS_VIEW_KEY = "sonido_films_view_v1";

  filmsViewBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextView = btn.getAttribute("data-films-view") || "grid";
      if (nextView === currentFilmsView) return;
      currentFilmsView = nextView;
      if (S.storageSet) S.storageSet(FILMS_VIEW_KEY, currentFilmsView);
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
    } else if (!viewParam && filmsDeckStage && S.storageGet) {
      const savedView = S.storageGet(FILMS_VIEW_KEY, "grid");
      if (savedView === "deck") currentFilmsView = "deck";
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
    if (!S.prefersReducedMotion()) {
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
