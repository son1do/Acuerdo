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
      const reduced =
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
        <img class="momentum-card-img" alt="" decoding="async" />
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
      // Clear any previous error fallback before recycling this virtual slot
      slot.img.classList.remove("is-img-broken");
      slot.img.dataset.fallbackApplied = "";
      const staleFallback = slot.el.querySelector(".img-error-fallback");
      if (staleFallback) staleFallback.remove();

      slot.img.onerror = () => {
        if (shot.thumb && shot.image && slot.img.dataset.triedFull !== "1") {
          slot.img.dataset.triedFull = "1";
          slot.img.src = shot.image;
        }
      };
      slot.img.dataset.triedFull = "";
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
      if (S.isModalOpen && S.isModalOpen()) return;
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
