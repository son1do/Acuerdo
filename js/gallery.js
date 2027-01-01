(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;
  const {
    data,
    escapeHtml,
    copyTextWithFallback,
    attachTabIndicator,
  } = S;

  const {
    screenshots = [],
    photos = [],
    art = [],
  } = data;

  const gallerySection = document.getElementById("gallery");
  const galleryMode = gallerySection
    ? gallerySection.getAttribute("data-gallery-mode") || "page"
    : "page";
  const isPreviewMode = galleryMode === "preview";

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
      if (!lightbox || lightbox.hidden) {
        stopSlideshow();
        return;
      }
      if (document.hidden) return;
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
    if (S.isConstrainedNetwork && S.isConstrainedNetwork()) return;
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
    const count = Math.min(11, total);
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
    const activeStripBtn = lightboxStrip.querySelector(".lightbox-strip-btn.is-active");
    if (activeStripBtn && typeof activeStripBtn.scrollIntoView === "function") {
      const reduced = S.prefersReducedMotion();
      requestAnimationFrame(() => {
        activeStripBtn.scrollIntoView({
          behavior: reduced ? "auto" : "smooth",
          inline: "center",
          block: "nearest",
        });
      });
    }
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
      !S.prefersReducedMotion();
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
      S.prefersReducedMotion()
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
                loading="${idx < 4 ? "eager" : "lazy"}"
                ${idx < 4 ? 'fetchpriority="high"' : ""}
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
      const canReset = allMedia.length > 0 && (currentYear !== "all" || currentGame !== "all" || currentTab !== "all");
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
      let resetBtn = galleryEmpty.querySelector(".empty-reset-btn");
      if (currentShots.length === 0 && canReset) {
        if (!resetBtn) {
          resetBtn = document.createElement("button");
          resetBtn.type = "button";
          resetBtn.className = "button-secondary button-compact empty-reset-btn";
          resetBtn.textContent = "フィルタをリセット";
          resetBtn.addEventListener("click", () => {
            currentTab = "all";
            currentGame = "all";
            currentYear = "all";
            if (galleryYearFilter) galleryYearFilter.value = "all";
            galleryTabs.forEach((t) => {
              const active = t.getAttribute("data-gallery-tab") === "all";
              t.classList.toggle("is-active", active);
              t.setAttribute("aria-selected", active ? "true" : "false");
            });
            gameSubTabs.forEach((t) => {
              t.classList.toggle("is-active", t.getAttribute("data-game-filter") === "all");
            });
            applyGalleryFilter();
          });
          galleryEmpty.appendChild(resetBtn);
        }
        resetBtn.hidden = false;
      } else if (resetBtn) {
        resetBtn.hidden = true;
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

  momentumCarousel =
    typeof S.createGallery3D === "function"
      ? S.createGallery3D({
          getShots: () => currentShots,
          getFilterState: () => ({ tab: currentTab, game: currentGame }),
          isPreviewMode,
          openLightbox,
          lightbox,
          carouselStage,
          carouselViewport,
          carouselTrack,
          carouselNumEl,
          carouselMetaEl,
          carouselPrevBtn,
          carouselNextBtn,
          carouselAutoBtn,
          carouselAutoLabel,
          carouselSpeedInput,
          carouselSpeedValue,
          carouselScrubInput,
        })
      : null;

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

    filtered.sort((a, b) => {
      const keyA = a.takenAt || a.date || "";
      const keyB = b.takenAt || b.date || "";
      const cmp =
        currentSort === "oldest"
          ? keyA.localeCompare(keyB)
          : keyB.localeCompare(keyA);
      if (cmp !== 0) return cmp;
      return currentSort === "oldest"
        ? (a.image || "").localeCompare(b.image || "")
        : (b.image || "").localeCompare(a.image || "");
    });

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
    let shareCopiedTimer = null;
    lightboxShare.addEventListener("click", async () => {
      try {
        await copyTextWithFallback(window.location.href);
        lightboxShare.classList.add("is-copied");
        if (shareCopiedTimer) clearTimeout(shareCopiedTimer);
        shareCopiedTimer = setTimeout(() => {
          lightboxShare.classList.remove("is-copied");
          shareCopiedTimer = null;
        }, 1400);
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
      lightboxMedia.classList.remove("is-img-fallback", "is-zoomed");
      if (lightboxRetry) lightboxRetry.hidden = true;
      updateLightboxAmbientColor(lightboxImg);
    });
    lightboxImg.addEventListener("dblclick", () => {
      lightboxMedia.classList.toggle("is-zoomed");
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
    if (document.querySelector(".cmd-palette-overlay:not([hidden])")) return;
    if (e.key === "Escape") {
      e.stopImmediatePropagation();
      if (lightboxMedia) lightboxMedia.classList.remove("is-zoomed");
      closeLightbox();
    }
    if (e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (lightboxMedia) lightboxMedia.classList.toggle("is-zoomed");
    }
    if (e.key === " " && document.activeElement && document.activeElement.tagName !== "BUTTON" && document.activeElement.tagName !== "A") {
      e.preventDefault();
      toggleSlideshow();
    }
    if (e.key === "ArrowLeft") {
      stopSlideshow();
      if (lightboxMedia) lightboxMedia.classList.remove("is-zoomed");
      stepLightbox(-1);
    }
    if (e.key === "ArrowRight") {
      stopSlideshow();
      if (lightboxMedia) lightboxMedia.classList.remove("is-zoomed");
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


  initGalleryYearPill();
})();
