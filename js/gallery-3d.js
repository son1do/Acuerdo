(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;

  S.createGallery3D = function createGallery3D(ctx) {
    const {
      getShots,
      getFilterState,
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
    } = ctx || {};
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
      const shot = getShots()[shotIdx];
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
        const fs = typeof getFilterState === "function" ? getFilterState() : { tab: "all", game: "all" };
        const label =
          fs.tab === "game" && fs.game !== "all"
            ? fs.game
            : String(fs.tab || "all").toUpperCase();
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
        const shot = getShots()[centerShotIdx];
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
      const total = getShots().length;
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
        const isCenterGlare = absDist < 0.35 && !isDragging && (Math.abs(tiltY) > 0.02 || Math.abs(tiltX) > 0.02);
        if (isCenterGlare) {
          slot.el.style.setProperty("--glare-x", `${(50 + tiltY * 32).toFixed(1)}%`);
          slot.el.style.setProperty("--glare-y", `${(50 - tiltX * 32).toFixed(1)}%`);
          slot.el.style.setProperty("--glare-op", "1");
        } else if (slot.lastGlare !== "0") {
          slot.el.style.setProperty("--glare-op", "0");
        }
        slot.lastGlare = isCenterGlare ? "1" : "0";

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
      document.body.classList.add("is-dragging-view");
    }

    function moveDrag(clientX, clientY, isTouch) {
      if (!isDragging) return false;
      if (isTouch && touchAxis === null) {
        const dx0 = Math.abs(clientX - dragStartX);
        const dy0 = Math.abs(clientY - dragStartY);
        if (dx0 < 6 && dy0 < 6) return false;
        touchAxis = dx0 > dy0 * 1.05 ? "h" : "v";
        if (touchAxis === "v") {
          isDragging = false;
          carouselViewport.classList.remove("is-dragging");
      document.body.classList.remove("is-dragging-view");
          return false;
        }
      }
      if (isTouch && touchAxis === "v") return false;

      const now = performance.now();
      const dt = Math.max(8, now - dragLastTime);
      const dx = clientX - dragLastX;
      const gain = isTouch ? 1.22 : 1;
      scrollX -= dx * gain;
      dragVelocity = ((-dx * gain) / dt) * 16;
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
      document.body.classList.remove("is-dragging-view");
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
      if (!isActive || getShots().length === 0) return;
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
      let scrubPill = null;
      const scrubWrap = carouselScrubInput.parentElement;
      if (scrubWrap) {
        scrubWrap.classList.add("gallery-scrub-wrap");
        scrubPill = document.createElement("span");
        scrubPill.className = "gallery-scrub-pill";
        scrubPill.setAttribute("aria-hidden", "true");
        scrubWrap.appendChild(scrubPill);
      }
      const updateScrubPill = (idx, total) => {
        if (!scrubPill || total <= 0) return;
        const shot = getShots()[idx];
        const pct = total > 1 ? idx / (total - 1) : 0;
        const label = `#${String(idx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}${shot && shot.date ? ` · ${shot.date}` : ""}`;
        scrubPill.textContent = label;
        scrubPill.style.left = `${(pct * 100).toFixed(2)}%`;
      };
      const showScrubPill = () => {
        if (!scrubPill) return;
        const total = getShots().length;
        const idx = Math.max(0, Math.min(total - 1, Number(carouselScrubInput.value) || 0));
        updateScrubPill(idx, total);
        scrubPill.classList.add("is-visible");
      };
      const hideScrubPill = () => {
        if (scrubPill) scrubPill.classList.remove("is-visible");
      };

      carouselScrubInput.addEventListener("pointerdown", () => {
        isScrubbing = true;
        showScrubPill();
      });
      carouselScrubInput.addEventListener("pointerup", () => {
        isScrubbing = false;
        hideScrubPill();
      });
      carouselScrubInput.addEventListener("pointercancel", () => {
        isScrubbing = false;
        hideScrubPill();
      });
      carouselScrubInput.addEventListener("change", () => {
        isScrubbing = false;
        hideScrubPill();
      });
      carouselScrubInput.addEventListener("input", (e) => {
        const total = getShots().length;
        if (!isActive || total === 0) return;
        const targetIdx = Math.max(0, Math.min(total - 1, Number(e.target.value) || 0));
        const baseCycle = Math.floor(Math.round(scrollX / stride) / total) * total;
        scrollTarget = (baseCycle + targetIdx) * stride;
        lastInteractionAt = performance.now();
        updateScrubPill(targetIdx, total);
        if (scrubPill) scrubPill.classList.add("is-visible");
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
          getShots().length > 0
        ) {
          const clamped = Math.max(
            0,
            Math.min(getShots().length - 1, window.__sonidoInitialCarouselShot)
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
        if (isActive && getShots().length > 0) {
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
        const total = getShots().length;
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
  };
})();
