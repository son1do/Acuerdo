(function () {
  "use strict";

  const root = document.getElementById("vis-root");
  if (!root) return;

  const bgWrap = document.getElementById("vis-bgwrap");
  const glowEl = document.getElementById("vis-glow");
  const orbitRingEl = document.getElementById("vis-orbit-ring");
  const orbitEl = document.getElementById("vis-orbit");
  const titleWrap = document.getElementById("vis-title");
  const autoToggleBtn = document.getElementById("vis-auto-toggle");
  const autoToggleLabel = document.getElementById("vis-auto-label");
  const counterCurrentEl = document.getElementById("vis-counter-current");
  const counterTotalEl = document.getElementById("vis-counter-total");
  const inspectCard = document.getElementById("vis-inspect-card");
  const inspectIndexEl = document.getElementById("vis-inspect-index");
  const inspectTitleEl = document.getElementById("vis-inspect-title");
  const inspectSubEl = document.getElementById("vis-inspect-sub");
  const inspectPrevBtn = document.getElementById("vis-inspect-prev");
  const inspectNextBtn = document.getElementById("vis-inspect-next");
  const inspectCloseBtn = document.getElementById("vis-inspect-close");
  const chevLeft = document.getElementById("vis-chev-left");
  const chevRight = document.getElementById("vis-chev-right");
  const glassMapEl = document.getElementById("vis-glass-map");
  const dispR = document.getElementById("vis-disp-r");
  const dispG = document.getElementById("vis-disp-g");
  const dispB = document.getElementById("vis-disp-b");

  const data = window.SONIDO_DATA || {};
  if (data.site && data.site.name) {
    const brandName = document.getElementById("brand-name");
    if (brandName) brandName.textContent = data.site.name;
  }

  // Tuning constants (exact Visionaries spec)
  const RING_R_DESKTOP = 0.34;
  const RING_R_PHONE = 0.38;
  const RING_CY = 0.055;
  const CARD_FACTOR_DESKTOP = 0.17;
  const CARD_FACTOR_PHONE = 0.21;
  const BASE_SCALE = 0.86;
  const TOP_EMPHASIS = 0.32;
  const LIFT = 7;

  const BEZEL_RATIO = 0.16;
  const THICKNESS = 34;
  const CHROMA = 2.2;
  const WOBBLE = 0.38;

  const ENTER_DELAY = 150;
  const ENTER_BG_DUR = 2000;
  const ENTER_DUR = 2700;
  const ENTER_SPIN = 2.4;
  const STEP_DUR = 1000;

  const DRAG_PER_STEP_DESKTOP = 260;
  const WHEEL_THRESHOLD = 88;
  const WHEEL_GAP = 140;
  const AUTO_INTERVAL = 3600;
  const USER_IDLE = 4400;

  const DEFAULT_ACCENTS = [
    "#9bcf6a",
    "#a9b6a0",
    "#cdbf86",
    "#e0903a",
    "#d98a7a",
    "#7fa6cf",
    "#cda86a",
    "#e8702f",
    "#cf9ab0",
  ];

  function buildScenes() {
    const rawWorlds = Array.isArray(data.worlds) ? data.worlds : [];
    if (rawWorlds.length > 0) {
      const targetLen = rawWorlds.length < 9 ? 9 : rawWorlds.length;
      const out = [];
      for (let i = 0; i < targetLen; i++) {
        const src = rawWorlds[i % rawWorlds.length];
        out.push({
          title: src.title || String(i + 1).padStart(2, "0"),
          caption: src.caption || "A scene from the archive",
          image: src.image,
          thumb: src.thumb || src.image,
          bgFocus: src.bgFocus || "50% 50%",
          thumbFocus: src.thumbFocus || "50% 50%",
          thumbScale: Number(src.thumbScale || 1.25),
          tone: src.tone || "paint",
          accent: src.accent || DEFAULT_ACCENTS[i % DEFAULT_ACCENTS.length],
        });
      }
      return out;
    }

    // Fallback preview scenes from existing screenshots until assets/worlds/ is populated
    const shots = Array.isArray(data.screenshots) ? data.screenshots : [];
    const fallbackNames = [
      ["01", "Add images to assets/worlds/"],
      ["02", "Add images to assets/worlds/"],
      ["03", "Add images to assets/worlds/"],
      ["04", "Add images to assets/worlds/"],
      ["05", "Add images to assets/worlds/"],
      ["06", "Add images to assets/worlds/"],
      ["07", "Add images to assets/worlds/"],
      ["08", "Add images to assets/worlds/"],
      ["09", "Add images to assets/worlds/"],
    ];
    if (shots.length === 0) {
      return fallbackNames.map(([title, caption], i) => ({
        title,
        caption,
        image: "./assets/ogp.png",
        thumb: "./assets/ogp.png",
        bgFocus: "50% 50%",
        thumbFocus: "50% 50%",
        thumbScale: 1.2,
        tone: "paint",
        accent: DEFAULT_ACCENTS[i % DEFAULT_ACCENTS.length],
      }));
    }
    const step = Math.max(1, Math.floor(shots.length / 9));
    const picked = [];
    for (let i = 0; i < 9; i++) {
      const s = shots[(i * step) % shots.length];
      picked.push({
        title: s.title || `${s.game || "World"} · ${String(i + 1).padStart(2, "0")}`,
        caption: "Add images to assets/worlds/",
        image: s.image,
        thumb: s.thumb || s.image,
        bgFocus: "50% 50%",
        thumbFocus: "50% 50%",
        thumbScale: 1.25,
        tone: "photo",
        accent: DEFAULT_ACCENTS[i % DEFAULT_ACCENTS.length],
      });
    }
    return picked;
  }

  const scenes = buildScenes();
  const N = scenes.length;
  const STEP_ANGLE = (Math.PI * 2) / N;

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isChromium =
    /Chrome|Chromium|Edg/i.test(navigator.userAgent) &&
    !/Firefox/i.test(navigator.userAgent);

  if (isChromium) {
    root.classList.add("vis-native-glass");
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function smoothstep(t) {
    return t * t * (3 - 2 * t);
  }

  function easeOutPower3(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutPower4(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  function easeInOutExpo(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t < 0.5
      ? Math.pow(2, 20 * t - 10) / 2
      : (2 - Math.pow(2, -20 * t + 10)) / 2;
  }

  function wrapOff(d) {
    let o = (((d % N) + N + N / 2) % N) - N / 2;
    if (o === -N / 2) o = N / 2;
    return o;
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "#e5d6b8").replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16) || 229;
    const g = parseInt(clean.slice(2, 4), 16) || 214;
    const b = parseInt(clean.slice(4, 6), 16) || 184;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // Build Backdrop & Disc DOM (#1 on-demand background image loading)
  const bgEls = [];
  const bgLoaded = new Array(N).fill(false);

  function ensureBgLoaded(idx) {
    const i = ((idx % N) + N) % N;
    if (bgLoaded[i]) return;
    bgLoaded[i] = true;
    const scene = scenes[i];
    if (!scene || !bgEls[i]) return;
    bgEls[i].style.backgroundImage = `url("${scene.image.replace(/"/g, '\\"')}")`;
  }

  const bgFrag = document.createDocumentFragment();
  scenes.forEach((scene, i) => {
    const div = document.createElement("div");
    div.className = i === 0 ? "vis-bg" : "vis-bg is-hidden";
    div.style.backgroundPosition = scene.bgFocus;
    div.style.opacity = i === 0 ? "1" : "0";
    bgFrag.appendChild(div);
    bgEls.push(div);
  });
  bgWrap.innerHTML = "";
  bgWrap.appendChild(bgFrag);

  // Preload focal and immediate neighbors only
  ensureBgLoaded(0);
  ensureBgLoaded(1);
  ensureBgLoaded(N - 1);

  if (counterTotalEl) {
    counterTotalEl.textContent = String(N).padStart(2, "0");
  }

  const discEls = [];
  const discImgs = [];
  const discRims = [];
  const discFrag = document.createDocumentFragment();
  scenes.forEach((scene, i) => {
    const med = document.createElement("div");
    med.className = "vis-med";
    med.dataset.index = String(i);
    med.setAttribute("role", "button");
    med.setAttribute("tabindex", "0");
    med.setAttribute("aria-label", scene.title);

    const face = document.createElement("div");
    face.className = "vis-med-face";

    const img = document.createElement("img");
    img.className = "vis-med-img";
    img.src = scene.thumb || scene.image;
    img.alt = scene.title;
    img.draggable = false;
    img.decoding = "async";
    img.style.objectPosition = scene.thumbFocus;
    img.style.transform = `scale(${scene.thumbScale})`;

    const rim = document.createElement("div");
    rim.className = "vis-med-rim";

    face.appendChild(img);
    med.appendChild(face);
    med.appendChild(rim);
    discFrag.appendChild(med);

    discEls.push(med);
    discImgs.push(img);
    discRims.push(rim);
  });
  orbitEl.innerHTML = "";
  orbitEl.appendChild(discFrag);

  // Snell's-law convex squircle displacement map baker (Chromium native glass)
  let baseDispScale = 18;
  let lastBakedBox = 0;

  function bakeGlassMap(boxSize) {
    if (!isChromium || !glassMapEl || boxSize <= 0 || boxSize === lastBakedBox) return;
    lastBakedBox = boxSize;

    const d = Math.round(boxSize);
    const canvas = document.createElement("canvas");
    canvas.width = d;
    canvas.height = d;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const imgData = ctx.createImageData(d, d);
    const buf = imgData.data;
    const cx = d / 2;
    const cy = d / 2;
    const radius = d / 2;
    const bezel = Math.max(4, d * BEZEL_RATIO);
    const n1 = 1.0;
    const n2 = 1.5;

    const profile = (t) => Math.pow(1 - Math.pow(1 - clamp(t, 0, 1), 4), 0.25);

    const dxArr = new Float32Array(d * d);
    const dyArr = new Float32Array(d * d);
    let maxDisp = 0.0001;

    for (let y = 0; y < d; y++) {
      for (let x = 0; x < d; x++) {
        const vx = x + 0.5 - cx;
        const vy = y + 0.5 - cy;
        const dist = Math.hypot(vx, vy);
        const idx = y * d + x;
        if (dist >= radius || dist <= radius - bezel || dist < 0.001) {
          continue;
        }
        const t = (radius - dist) / bezel;
        const eps = 0.005;
        const y0 = profile(t);
        const y1 = profile(Math.min(1, t + eps));
        const slope = ((y1 - y0) / eps) * (THICKNESS / bezel);

        // Refract straight-down ray via Snell's law
        const sinT1 = slope / Math.hypot(1, slope);
        const sinT2 = clamp((n1 / n2) * sinT1, -0.99, 0.99);
        const tanT2 = sinT2 / Math.sqrt(1 - sinT2 * sinT2);
        const h = y0 * THICKNESS;
        const disp = h * (slope - tanT2) * 0.42;

        const nx = vx / dist;
        const ny = vy / dist;
        const ox = -nx * disp;
        const oy = -ny * disp;
        dxArr[idx] = ox;
        dyArr[idx] = oy;
        const mag = Math.max(Math.abs(ox), Math.abs(oy));
        if (mag > maxDisp) maxDisp = mag;
      }
    }

    for (let i = 0; i < d * d; i++) {
      const p = i * 4;
      buf[p] = clamp(Math.round(128 + (dxArr[i] / maxDisp) * 127), 0, 255);
      buf[p + 1] = clamp(Math.round(128 + (dyArr[i] / maxDisp) * 127), 0, 255);
      buf[p + 2] = 128;
      buf[p + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    baseDispScale = clamp(maxDisp * 1.15, 10, 34);
    glassMapEl.setAttribute("width", String(d));
    glassMapEl.setAttribute("height", String(d));
    glassMapEl.setAttribute("href", canvas.toDataURL("image/png"));
  }

  // Geometry state
  let stageW = window.innerWidth;
  let stageH = window.innerHeight;
  let isPhone = false;
  let ringRadius = 260;
  let ringCY = 48;
  let cardBox = 150;
  let lastRenderedPos = NaN;
  let lastRenderedEnter = -1;

  function computeLayout() {
    const rect = root.getBoundingClientRect();
    stageW = Math.max(320, rect.width || window.innerWidth);
    stageH = Math.max(320, rect.height || window.innerHeight);
    const S = Math.min(stageW, stageH);
    isPhone = S < 640;
    const densityBoost = N > 9 ? Math.min(0.035, (N - 9) * 0.008) : 0;
    ringRadius = S * ((isPhone ? RING_R_PHONE : RING_R_DESKTOP) + densityBoost);
    ringCY = stageH * RING_CY;

    const baseBox = clamp(S * (isPhone ? CARD_FACTOR_PHONE : CARD_FACTOR_DESKTOP), 60, 184);
    // Guarantee clean visual clearance between the 1.18x focal disc and its 0.86x neighbors for any N
    const chord = 2 * ringRadius * Math.sin(Math.PI / N);
    const maxSafeBox = chord / (isPhone ? 1.18 : 1.24);
    cardBox = Math.round(clamp(Math.min(baseBox, maxSafeBox), 48, 184));

    for (let i = 0; i < discEls.length; i++) {
      discEls[i].style.width = `${cardBox}px`;
      discEls[i].style.height = `${cardBox}px`;
    }
    if (orbitRingEl) {
      const diameter = Math.round(ringRadius * 2);
      orbitRingEl.style.width = `${diameter}px`;
      orbitRingEl.style.height = `${diameter}px`;
      orbitRingEl.style.transform = `translate(-50%, -50%) translateY(${ringCY.toFixed(1)}px)`;
    }
    bakeGlassMap(cardBox);
    lastRenderedPos = NaN;
  }

  // Motion & interaction state (support ?world=N 1-indexed permalink)
  const initialWorldParam = Number(new URLSearchParams(window.location.search).get("world") || 0);
  let pos = Number.isInteger(initialWorldParam) && initialWorldParam >= 1 && initialWorldParam <= N
    ? initialWorldParam - 1
    : 0;
  let tweenFrom = 0;
  let tweenTo = 0;
  let tweenStart = 0;
  let isTweening = false;
  let focalIndex = -1;
  let entranceDone = reducedMotionQuery.matches;
  const startTime = performance.now();
  let lastInputAt = 0;
  let lastAdvanceAt = performance.now();
  let isHovered = false;
  let isInView = true;
  let isInspecting = false;
  let autoRotateEnabled = !reducedMotionQuery.matches;

  function syncAutoToggleUI() {
    if (!autoToggleBtn) return;
    autoToggleBtn.setAttribute("aria-pressed", autoRotateEnabled ? "true" : "false");
    if (autoToggleLabel) {
      autoToggleLabel.textContent = autoRotateEnabled ? "Auto" : "Paused";
    }
  }
  syncAutoToggleUI();

  if (autoToggleBtn) {
    autoToggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      autoRotateEnabled = !autoRotateEnabled;
      syncAutoToggleUI();
      if (autoRotateEnabled) {
        lastInputAt = performance.now() - USER_IDLE;
      }
    });
  }

  function formatCounter(idx) {
    return String(idx + 1).padStart(2, "0");
  }

  function updateInspectCard(idx) {
    const scene = scenes[idx];
    if (!scene) return;
    if (inspectIndexEl) {
      inspectIndexEl.textContent = `${formatCounter(idx)} / ${String(N).padStart(2, "0")}`;
    }
    if (inspectTitleEl) inspectTitleEl.textContent = scene.title;
    if (inspectSubEl) inspectSubEl.textContent = scene.caption;
  }

  function openInspect() {
    if (isInspecting) return;
    isInspecting = true;
    root.classList.add("is-inspect");
    if (inspectCard) inspectCard.hidden = false;
    updateInspectCard(focalIndex >= 0 ? focalIndex : 0);
    markInput();
  }

  function closeInspect() {
    if (!isInspecting) return;
    isInspecting = false;
    root.classList.remove("is-inspect");
    if (inspectCard) inspectCard.hidden = true;
    markInput();
  }

  function publishFocal(idx) {
    if (idx === focalIndex) return;
    focalIndex = idx;
    const scene = scenes[idx];
    if (!scene || !titleWrap) return;

    // On-demand preload focal + immediate neighbors
    ensureBgLoaded(idx);
    ensureBgLoaded(idx + 1);
    ensureBgLoaded(idx - 1);

    // Remount title + caption so CSS entrance animations replay cleanly
    titleWrap.innerHTML = "";
    const h1 = document.createElement("span");
    h1.className = "vis-title-name";
    h1.textContent = scene.title;
    const p = document.createElement("span");
    p.className = "vis-title-sub";
    p.textContent = scene.caption;
    titleWrap.appendChild(h1);
    titleWrap.appendChild(p);

    if (counterCurrentEl) {
      counterCurrentEl.textContent = formatCounter(idx);
    }
    updateInspectCard(idx);

    if (glowEl && scene.accent) {
      glowEl.style.background = `radial-gradient(circle, ${hexToRgba(scene.accent, 0.34)} 0%, ${hexToRgba(scene.accent, 0.12)} 42%, transparent 72%)`;
      if (!reducedMotionQuery.matches) {
        glowEl.classList.remove("is-pulsing");
        void glowEl.offsetWidth;
        glowEl.classList.add("is-pulsing");
      }
    }

    for (let i = 0; i < discEls.length; i++) {
      discEls[i].classList.toggle("is-focal", i === idx);
    }
  }

  function markInput() {
    lastInputAt = performance.now();
  }

  function rotateTo(target) {
    if (reducedMotionQuery.matches) {
      pos = target;
      isTweening = false;
      lastAdvanceAt = performance.now();
      return;
    }
    tweenFrom = pos;
    tweenTo = target;
    tweenStart = performance.now();
    isTweening = true;
    lastAdvanceAt = tweenStart;
  }

  function goTo(index) {
    markInput();
    rotateTo(pos + wrapOff(index - pos));
  }

  function step(dir) {
    markInput();
    rotateTo(Math.round(pos) + dir);
  }

  // Pointer drag + tap-to-focus
  let dragging = false;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragStartPos = 0;
  let dragLastX = 0;
  let dragLastT = 0;
  let dragVel = 0;
  let dragDownIndex = -1;

  root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (
      e.target.closest(".vis-chev") ||
      e.target.closest(".vis-title") ||
      e.target.closest(".vis-corner-bar") ||
      e.target.closest(".vis-inspect-card") ||
      e.target.closest(".site-header") ||
      e.target.closest(".mobile-drawer") ||
      e.target.closest(".cmd-palette-overlay")
    ) {
      return;
    }
    dragging = true;
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartPos = pos;
    dragLastX = e.clientX;
    dragLastT = performance.now();
    dragVel = 0;
    isTweening = false;
    const med = e.target.closest(".vis-med");
    dragDownIndex = med ? Number(med.dataset.index) : -1;
    markInput();
    try {
      root.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  });

  root.addEventListener("pointermove", (e) => {
    if (!dragging || e.pointerId !== dragPointerId) return;
    const now = performance.now();
    const dx = e.clientX - dragStartX;
    const perStep = isPhone
      ? clamp(stageW * 0.38, 130, DRAG_PER_STEP_DESKTOP)
      : DRAG_PER_STEP_DESKTOP;
    const nextPos = dragStartPos - dx / perStep;
    const dt = Math.max(8, now - dragLastT);
    const stepDx = e.clientX - dragLastX;
    dragVel = (-stepDx / perStep / dt) * 16.67;
    pos = nextPos;
    dragLastX = e.clientX;
    dragLastT = now;
    markInput();
  });

  function finishDrag(e) {
    if (!dragging || (e && e.pointerId !== undefined && e.pointerId !== dragPointerId)) return;
    dragging = false;
    const totalDx = e ? e.clientX - dragStartX : 0;
    try {
      if (dragPointerId !== null) root.releasePointerCapture(dragPointerId);
    } catch {
      // Ignore release errors
    }
    dragPointerId = null;
    markInput();

    if (Math.abs(totalDx) <= 4 && dragDownIndex >= 0) {
      if (dragDownIndex === focalIndex) {
        openInspect();
      } else {
        goTo(dragDownIndex);
      }
      return;
    }
    const projection = isPhone
      ? clamp(dragVel * 2.4, -0.5, 0.5)
      : clamp(dragVel * 6, -1.2, 1.2);
    rotateTo(Math.round(pos + projection));
  }

  root.addEventListener("pointerup", finishDrag);
  root.addEventListener("pointercancel", finishDrag);

  function cancelStuckDrag() {
    if (!dragging) return;
    dragging = false;
    try {
      if (dragPointerId !== null) root.releasePointerCapture(dragPointerId);
    } catch {
      // Ignore release errors
    }
    dragPointerId = null;
    rotateTo(Math.round(pos));
  }

  window.addEventListener("blur", cancelStuckDrag);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelStuckDrag();
  });

  // Keyboard accessibility on discs
  orbitEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const med = e.target.closest(".vis-med");
    if (!med) return;
    e.preventDefault();
    const idx = Number(med.dataset.index);
    if (!Number.isNaN(idx)) goTo(idx);
  });

  // Hover-gated wheel (exact Mac inertia tail absorption)
  let wheelAcc = 0;
  let wheelLastMag = 0;
  let wheelLastTime = 0;
  let wheelLocked = false;
  let wheelPeaked = false;

  root.addEventListener("pointerenter", () => {
    isHovered = true;
  });
  root.addEventListener("pointerleave", () => {
    isHovered = false;
  });

  root.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const dy = e.deltaY + e.deltaX;
      const now = performance.now();
      const mag = Math.abs(dy);
      const prev = wheelLastMag;
      wheelLastMag = mag;

      if (now - wheelLastTime > WHEEL_GAP) {
        wheelAcc = 0;
        wheelLocked = false;
        wheelPeaked = false;
      }
      wheelLastTime = now;

      if (wheelLocked) {
        if (mag < prev) wheelPeaked = true;
        if (!(wheelPeaked && mag > prev + 10)) return;
        wheelLocked = false;
        wheelPeaked = false;
        wheelAcc = 0;
      }

      wheelAcc += dy;
      if (Math.abs(wheelAcc) >= WHEEL_THRESHOLD) {
        step(wheelAcc > 0 ? 1 : -1);
        wheelAcc = 0;
        wheelLocked = true;
        wheelPeaked = false;
      }
    },
    { passive: false }
  );

  function isOverlayModalOpen() {
    if (window.SONIDO && typeof window.SONIDO.isModalOpen === "function") {
      return window.SONIDO.isModalOpen();
    }
    return Boolean(
      (document.body && document.body.classList.contains("is-drawer-open")) ||
        document.querySelector(".cmd-palette-overlay:not([hidden])")
    );
  }

  // Keyboard navigation (always active on dedicated World page when not in inputs or command palette)
  window.addEventListener("keydown", (e) => {
    if (isOverlayModalOpen()) return;
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      step(-1);
    } else if (e.key === " ") {
      if (isInspecting) return;
      if (tag === "BUTTON" && document.activeElement) document.activeElement.blur();
      e.preventDefault();
      autoRotateEnabled = !autoRotateEnabled;
      syncAutoToggleUI();
      if (autoRotateEnabled) {
        lastInputAt = performance.now() - USER_IDLE;
      }
    }
  });

  if (chevLeft) chevLeft.addEventListener("click", () => step(-1));
  if (chevRight) chevRight.addEventListener("click", () => step(1));

  if (titleWrap) {
    titleWrap.addEventListener("click", (e) => {
      e.stopPropagation();
      openInspect();
    });
  }
  if (inspectCloseBtn) {
    inspectCloseBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeInspect();
    });
  }
  if (inspectPrevBtn) {
    inspectPrevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      markInput();
      step(-1);
    });
  }
  if (inspectNextBtn) {
    inspectNextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      markInput();
      step(1);
    });
  }
  const inspectCopyBtn = document.getElementById("vis-inspect-copy");
  if (inspectCopyBtn) {
    let copyTimer = null;
    inspectCopyBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const idx = focalIndex >= 0 ? focalIndex : 0;
      const shareUrl = new URL(window.location.href);
      shareUrl.searchParams.set("world", String(idx + 1));
      const S = window.SONIDO;
      const ok = S && S.copyTextWithFallback
        ? await S.copyTextWithFallback(shareUrl.toString())
        : false;
      inspectCopyBtn.classList.toggle("is-copied", ok);
      inspectCopyBtn.title = ok ? "URL をコピーしました" : "コピー失敗";
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        inspectCopyBtn.classList.remove("is-copied");
        inspectCopyBtn.title = "この情景の URL をコピー";
        copyTimer = null;
      }, 1500);
    });
  }
  root.addEventListener("click", (e) => {
    if (!isInspecting) return;
    if (e.target.closest(".vis-inspect-card") || e.target.closest(".vis-title") || e.target.closest(".vis-med")) {
      return;
    }
    closeInspect();
  });
  window.addEventListener("keydown", (e) => {
    if (isOverlayModalOpen()) return;
    if (e.key === "Escape" && isInspecting) {
      closeInspect();
    }
  });

  // Auto-rotate (360ms check interval, dwells ~3.6s, pauses 4.4s after user input)
  setInterval(() => {
    if (reducedMotionQuery.matches || !autoRotateEnabled) return;
    if (!entranceDone || !isInView || document.hidden || dragging || isTweening || isInspecting) return;
    const now = performance.now();
    if (now - lastInputAt < USER_IDLE) return;
    if (now - lastAdvanceAt < AUTO_INTERVAL) return;
    rotateTo(Math.round(pos) + 1);
  }, 360);

  // ResizeObserver (debounced glass map re-bake) & IntersectionObserver
  let resizeTimer = null;
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(computeLayout, 100);
    });
    ro.observe(root);
  } else {
    window.addEventListener("resize", computeLayout, { passive: true });
  }

  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver(
      (entries) => {
        isInView = Boolean(entries[0] && entries[0].isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(root);
  }

  computeLayout();
  publishFocal(0);

  let bgWrapSettled = false;
  let lastWobbleAt = 0;
  let rafId = null;
  const lastBgOp = scenes.map((_, i) => (i === 0 ? "1" : "0"));
  const lastBgHidden = scenes.map((_, i) => i !== 0);
  const lastImgOp = new Array(N).fill("");
  const lastRimOp = new Array(N).fill("");
  const lastDiscZ = new Array(N).fill("");

  function startLoop() {
    if (rafId === null && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      startLoop();
    }
  });

  // Single rAF engine driving everything per frame
  function tick(now) {
    if (document.hidden) {
      rafId = null;
      return;
    }
    if (isInView) {
      // 1. Advance pos tween
      if (isTweening) {
        const elapsed = now - tweenStart;
        const t = clamp(elapsed / STEP_DUR, 0, 1);
        pos = tweenFrom + (tweenTo - tweenFrom) * easeInOutExpo(t);
        if (t >= 1) {
          pos = tweenTo;
          isTweening = false;
        }
      }

      // 2. Entrance progress
      let bgProgress = 1;
      let enter = 1;
      if (!reducedMotionQuery.matches && !entranceDone) {
        const sinceStart = Math.max(0, now - startTime - ENTER_DELAY);
        bgProgress = easeOutPower3(clamp(sinceStart / ENTER_BG_DUR, 0, 1));
        enter = easeOutPower4(clamp(sinceStart / ENTER_DUR, 0, 1));
        if (sinceStart >= ENTER_DUR + 200) {
          entranceDone = true;
          bgProgress = 1;
          enter = 1;
        }
      }

      if (bgWrap && !bgWrapSettled) {
        const bgScale = 1 + (1 - bgProgress) * 0.08;
        bgWrap.style.opacity = bgProgress.toFixed(3);
        bgWrap.style.transform = `scale(${bgScale.toFixed(4)})`;
        if (bgProgress >= 1) {
          bgWrapSettled = true;
          bgWrap.style.willChange = "auto";
        }
      }
      if (glowEl && !bgWrapSettled) {
        glowEl.style.opacity = (0.32 * bgProgress).toFixed(3);
      } else if (glowEl && glowEl.style.opacity !== "0.320") {
        glowEl.style.opacity = "0.320";
      }

      // 3. Publish focal index at midpoint of transition
      const nearestIdx = ((Math.round(pos) % N) + N) % N;
      publishFocal(nearestIdx);

      // 4. Living liquid-glass wobble on focal disc only (~18fps, paused during drag/tween/inspect)
      if (
        isChromium &&
        !reducedMotionQuery.matches &&
        !dragging &&
        !isTweening &&
        !isInspecting &&
        dispR &&
        dispG &&
        dispB &&
        now - lastWobbleAt >= 55
      ) {
        lastWobbleAt = now;
        const wob =
          1 +
          WOBBLE *
            (Math.sin(now * 0.0015) +
              0.38 * Math.sin(now * 0.0034 + 1.2) +
              0.22 * Math.sin(now * 0.0061 + 2.4));
        const sR = baseDispScale * (1 + 0.05 * CHROMA) * wob;
        const sG = baseDispScale * wob;
        const sB = baseDispScale * (1 - 0.05 * CHROMA) * wob;
        dispR.setAttribute("scale", sR.toFixed(2));
        dispG.setAttribute("scale", sG.toFixed(2));
        dispB.setAttribute("scale", sB.toFixed(2));
      }

      // 5. Cross-fade backdrops & position all N discs (skip DOM writes when fully idle)
      const needsSceneUpdate =
        !entranceDone ||
        Math.abs(pos - lastRenderedPos) > 0.0001 ||
        enter !== lastRenderedEnter;

      if (needsSceneUpdate) {
        lastRenderedPos = pos;
        lastRenderedEnter = enter;

        const enterEased = smoothstep(enter);
        const spin = (1 - enterEased) * ENTER_SPIN;
        const er = 0.5 + 0.5 * enterEased;

        for (let i = 0; i < N; i++) {
          const off = wrapOff(i - pos);
          const absOff = Math.abs(off);

          // Backdrop cross-fade (hide & pause Ken Burns on fully transparent layers)
          const bgOp = clamp(1.05 - absOff, 0, 1);
          const isHiddenBg = bgOp <= 0.002;
          if (!isHiddenBg) {
            ensureBgLoaded(i);
          }
          if (lastBgHidden[i] !== isHiddenBg) {
            lastBgHidden[i] = isHiddenBg;
            bgEls[i].classList.toggle("is-hidden", isHiddenBg);
          }
          const bgOpStr = isHiddenBg ? "0" : bgOp.toFixed(3);
          if (lastBgOp[i] !== bgOpStr) {
            lastBgOp[i] = bgOpStr;
            bgEls[i].style.opacity = bgOpStr;
          }

          // Ring geometry
          const ang = -Math.PI / 2 + off * STEP_ANGLE + spin;
          const bx = Math.cos(ang) * ringRadius * er;
          const by = ringCY + Math.sin(ang) * ringRadius * er;

          // Per-disc entrance stagger (top-first)
          let le = 1;
          if (!reducedMotionQuery.matches && enter < 1) {
            const stg = (clamp(absOff, 0, N / 2) / (N / 2)) * 0.5;
            le = smoothstep(clamp((enter - stg) / (1 - stg), 0, 1));
          }
          const eScale = 0.3 + 0.7 * le;

          const topness = smoothstep(clamp(1 - absOff, 0, 1));
          const s = BASE_SCALE + TOP_EMPHASIS * topness;
          const lift = LIFT * topness;
          const zStr = String(Math.round(100 + topness * 120 - by * 0.02));

          const el = discEls[i];
          el.style.transform = `translate(-50%, -50%) translate3d(${bx.toFixed(2)}px, ${(by - lift).toFixed(2)}px, 0) scale(${(s * eScale).toFixed(4)})`;
          el.style.opacity = le.toFixed(3);
          el.style.visibility = le < 0.02 ? "hidden" : "visible";
          if (lastDiscZ[i] !== zStr) {
            lastDiscZ[i] = zStr;
            el.style.zIndex = zStr;
          }

          const nextImgOp = (0.58 + 0.42 * topness).toFixed(2);
          if (lastImgOp[i] !== nextImgOp) {
            lastImgOp[i] = nextImgOp;
            discImgs[i].style.opacity = nextImgOp;
          }
          const nextRimOp = (0.42 + 0.4 * topness).toFixed(2);
          if (lastRimOp[i] !== nextRimOp) {
            lastRimOp[i] = nextRimOp;
            discRims[i].style.opacity = nextRimOp;
          }
        }
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  startLoop();
})();
