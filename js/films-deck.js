(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;
  const { escapeHtml } = S;

  S.createFilmsDeck = function createFilmsDeck(filmsDeckStage) {
    if (!filmsDeckStage) return null;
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
      if (!isActive || deckItems.length === 0 || document.hidden) {
        rafId = null;
        return;
      }
      const dtNorm = lastFrameAt > 0 ? Math.min(2.2, Math.max(0.35, (now - lastFrameAt) / 16.6667)) : 1;
      lastFrameAt = now;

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
      rafId = requestAnimationFrame(tick);
    }

    function startLoop() {
      if (rafId === null && isActive && deckItems.length > 0 && !document.hidden) {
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
      document.body.classList.add("is-dragging-view");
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
      document.body.classList.remove("is-dragging-view");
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
        if (document.hidden) {
          endDrag();
          stopLoop();
        } else {
          startLoop();
        }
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
      } else if ((e.key === "Enter" || e.key === " ") && tag !== "BUTTON" && tag !== "A") {
        const centerCard = viewport ? viewport.querySelector(".films-deck-card.is-center") : null;
        if (centerCard) {
          e.preventDefault();
          const toggle = centerCard.querySelector(".film-review-toggle");
          if (toggle) toggle.click();
          else activateDeckCard(centerCard);
        }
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
  };
})();
