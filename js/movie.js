(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;
  const {
    data,
    escapeHtml,
    normalizeSearchText,
    copyTextWithFallback,
    syncQueryParams,
    storageGet,
    storageSet,
    storageGetJson,
    storageSetJson,
  } = S;

  const movies = Array.isArray(data.movies) ? data.movies : [];
  const theaterEl = document.getElementById("movie-theater");
  const playerFrame = document.getElementById("movie-player-frame");
  const activeCatEl = document.getElementById("movie-active-cat");
  const activeDateEl = document.getElementById("movie-active-date");
  const activeIndexEl = document.getElementById("movie-active-index");
  const activeTitleEl = document.getElementById("movie-active-title");
  const prevBtn = document.getElementById("movie-prev-btn");
  const nextBtn = document.getElementById("movie-next-btn");
  const copyBtn = document.getElementById("movie-copy-btn");
  const ytLink = document.getElementById("movie-yt-link");
  const muteBtn = document.getElementById("movie-mute-btn");
  const volumeSlider = document.getElementById("movie-volume-slider");
  const volumeValueEl = document.getElementById("movie-volume-value");
  const rateSelect = document.getElementById("movie-rate-select");
  const resumeBtn = document.getElementById("movie-resume-btn");
  const autoNextBtn = document.getElementById("movie-autonext-btn");
  const wideBtn = document.getElementById("movie-wide-btn");
  const catPillsEl = document.getElementById("movie-cat-pills");
  const searchInput = document.getElementById("movie-search");
  const sortSelect = document.getElementById("movie-sort");
  const countEl = document.getElementById("movie-count");
  const gridEl = document.getElementById("movie-grid");
  const emptyEl = document.getElementById("movie-empty");

  if (!playerFrame || !gridEl) return;

  if (movies.length === 0) {
    if (theaterEl) theaterEl.hidden = true;
    if (emptyEl) emptyEl.hidden = false;
    return;
  }

  let currentCat = "all";
  let currentQuery = "";
  let currentSort = "newest";
  let filteredList = [...movies];
  let activeId = movies[0].id;

  const VOLUME_KEY = "sonido_movie_volume_v1";
  const AUTONEXT_KEY = "sonido_movie_autonext_v1";
  const RATE_KEY = "sonido_movie_rate_v1";
  const RESUME_KEY = "sonido_movie_resume_v1";
  const ALLOWED_RATES = [0.75, 1, 1.25, 1.5, 2];
  const DEFAULT_VOLUME = 30;
  let currentVolume = DEFAULT_VOLUME;
  let lastNonZeroVolume = DEFAULT_VOLUME;
  let currentRate = 1;
  let autoNextEnabled = false;
  let isWideMode = false;
  let resumeMap = {};
  let pendingStartSec = 0;
  let lastResumeSavedAt = 0;
  const rawVol = storageGet(VOLUME_KEY);
  if (rawVol !== null && rawVol !== "") {
    const saved = Number(rawVol);
    if (Number.isFinite(saved) && saved >= 0 && saved <= 100) {
      currentVolume = saved;
      if (saved > 0) lastNonZeroVolume = saved;
    }
  }
  const savedRate = Number(storageGet(RATE_KEY));
  if (ALLOWED_RATES.includes(savedRate)) currentRate = savedRate;
  resumeMap = storageGetJson(RESUME_KEY, {});
  autoNextEnabled = storageGet(AUTONEXT_KEY) === "1";

  function formatTimeSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  function saveResumeMap() {
    const cutoff = Date.now() - 180 * 24 * 60 * 60 * 1000;
    const entries = Object.entries(resumeMap)
      .filter(([, v]) => v && Number.isFinite(v.t) && v.t >= 5 && (!v.u || v.u >= cutoff))
      .sort((a, b) => (b[1]?.u || 0) - (a[1]?.u || 0))
      .slice(0, 30);
    resumeMap = Object.fromEntries(entries);
    storageSetJson(RESUME_KEY, resumeMap);
  }

  function updateResumeButton(videoId) {
    if (!resumeBtn) return;
    const rec = resumeMap[videoId];
    const sec = rec && Number.isFinite(rec.t) ? Math.floor(rec.t) : 0;
    if (sec >= 5) {
      resumeBtn.hidden = false;
      const sp = resumeBtn.querySelector("span");
      if (sp) sp.textContent = `続きから再生 (${formatTimeSec(sec)})`;
    } else {
      resumeBtn.hidden = true;
    }
  }

  function applyPlaybackRate() {
    if (!ytPlayer || typeof ytPlayer.setPlaybackRate !== "function") return;
    try {
      ytPlayer.setPlaybackRate(currentRate);
    } catch {
      // Ignore player state errors
    }
  }

  if (rateSelect) {
    rateSelect.value = String(currentRate);
    rateSelect.addEventListener("change", () => {
      const next = Number(rateSelect.value);
      if (!ALLOWED_RATES.includes(next)) return;
      currentRate = next;
      applyPlaybackRate();
      storageSet(RATE_KEY, currentRate);
    });
  }

  function flushCurrentResume() {
    if (!ytPlayer || !activeId) return;
    if (typeof ytPlayer.getCurrentTime !== "function" || typeof ytPlayer.getDuration !== "function") return;
    try {
      const cur = Number(ytPlayer.getCurrentTime());
      const dur = Number(ytPlayer.getDuration());
      if (Number.isFinite(cur) && Number.isFinite(dur) && dur > 15) {
        if (cur >= 5 && dur - cur > 10) {
          resumeMap[activeId] = { t: Math.floor(cur), u: Date.now() };
          saveResumeMap();
        } else if (dur - cur <= 10 && resumeMap[activeId]) {
          delete resumeMap[activeId];
          saveResumeMap();
        }
      }
    } catch {
      // Ignore player state errors
    }
  }

  if (resumeBtn) {
    resumeBtn.addEventListener("click", () => {
      const video = movies.find((m) => m.id === activeId);
      const sec = resumeMap[activeId]?.t || 0;
      if (!video || sec < 5) return;
      if (ytPlayer && typeof ytPlayer.seekTo === "function") {
        try {
          ytPlayer.seekTo(sec, true);
          if (typeof ytPlayer.playVideo === "function") ytPlayer.playVideo();
          resumeBtn.hidden = true;
          return;
        } catch {
          // Fall back to full player load
        }
      }
      renderPlayer(video, true, true, sec);
    });
  }

  let ytPlayer = null;
  let ytApiPromise = null;
  let volumeSyncTimer = null;
  let isDraggingVolume = false;
  let volumeLockUntil = 0;

  function loadYouTubeIframeApi() {
    if (window.YT && typeof window.YT.Player === "function") {
      return Promise.resolve(window.YT);
    }
    if (ytApiPromise) return ytApiPromise;
    ytApiPromise = new Promise((resolve, reject) => {
      let settled = false;
      const done = (val, isErr = false) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (isErr) {
          ytApiPromise = null;
          reject(val);
        } else {
          resolve(val);
        }
      };
      const timer = setTimeout(() => done(new Error("YouTube API timeout"), true), 4000);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prev === "function") prev();
        done(window.YT);
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        tag.async = true;
        tag.onerror = () => done(new Error("YouTube API load error"), true);
        document.head.appendChild(tag);
      }
    });
    return ytApiPromise;
  }

  function getVolumeIconSvg(vol) {
    if (vol <= 0) {
      return `<svg class="icon movie-volume-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
    }
    if (vol <= 50) {
      return `<svg class="icon movie-volume-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`;
    }
    return `<svg class="icon movie-volume-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
  }

  function syncVolumeUI() {
    if (volumeSlider) volumeSlider.value = String(currentVolume);
    if (volumeValueEl) volumeValueEl.textContent = `${currentVolume}%`;
    if (muteBtn) {
      muteBtn.innerHTML = getVolumeIconSvg(currentVolume);
      muteBtn.setAttribute("aria-label", currentVolume === 0 ? "ミュート解除 (M)" : "ミュート (M)");
    }
  }
  syncVolumeUI();

  function toggleMute() {
    volumeLockUntil = performance.now() + 800;
    if (currentVolume > 0) {
      lastNonZeroVolume = currentVolume;
      currentVolume = 0;
    } else {
      currentVolume = lastNonZeroVolume > 0 ? lastNonZeroVolume : DEFAULT_VOLUME;
    }
    syncVolumeUI();
    applyPlayerVolume();
    storageSet(VOLUME_KEY, currentVolume);
  }

  if (muteBtn) {
    muteBtn.addEventListener("click", toggleMute);
  }

  function syncAutoNextUI() {
    if (!autoNextBtn) return;
    autoNextBtn.classList.toggle("is-active", autoNextEnabled);
    autoNextBtn.setAttribute("aria-pressed", autoNextEnabled ? "true" : "false");
  }
  syncAutoNextUI();
  if (autoNextBtn) {
    autoNextBtn.addEventListener("click", () => {
      autoNextEnabled = !autoNextEnabled;
      syncAutoNextUI();
      storageSet(AUTONEXT_KEY, autoNextEnabled ? "1" : "0");
    });
  }

  if (wideBtn && theaterEl) {
    wideBtn.addEventListener("click", () => {
      isWideMode = !isWideMode;
      theaterEl.classList.toggle("is-wide", isWideMode);
      document.body.classList.toggle("movie-wide-active", isWideMode);
      wideBtn.classList.toggle("is-active", isWideMode);
      wideBtn.setAttribute("aria-pressed", isWideMode ? "true" : "false");
    });
  }

  function pickMovieGlowRgb(video) {
    const cat = String((video && video.category) || "").toLowerCase();
    if (cat === "lol") return "125, 211, 252";
    if (cat === "vrchat") return "216, 180, 254";
    const t = String((video && video.title) || "");
    if (/絶|竜詩|バハムート|アレキ/.test(t)) return "245, 200, 130";
    if (/アルカディア|零式/.test(t)) return "165, 180, 252";
    return "245, 235, 210";
  }

  function applyPlayerVolume() {
    if (!ytPlayer || typeof ytPlayer.setVolume !== "function") return;
    try {
      if (currentVolume === 0) {
        ytPlayer.mute();
      } else {
        if (typeof ytPlayer.unMute === "function") ytPlayer.unMute();
        ytPlayer.setVolume(currentVolume);
      }
    } catch {
      // Ignore player state errors
    }
  }

  function startVolumePoll() {
    if (volumeSyncTimer) clearInterval(volumeSyncTimer);
    volumeSyncTimer = setInterval(() => {
      if (document.hidden || isDraggingVolume || performance.now() < volumeLockUntil) return;
      if (!ytPlayer || typeof ytPlayer.getVolume !== "function") return;
      try {
        const muted = typeof ytPlayer.isMuted === "function" && ytPlayer.isMuted();
        const ytVol = muted ? 0 : Math.round(Number(ytPlayer.getVolume()));
        if (Number.isFinite(ytVol) && ytVol !== currentVolume) {
          currentVolume = Math.max(0, Math.min(100, ytVol));
          syncVolumeUI();
          storageSet(VOLUME_KEY, currentVolume);
        }
        // Save playback progress every ~2s
        const now = performance.now();
        if (
          now - lastResumeSavedAt >= 2000 &&
          typeof ytPlayer.getCurrentTime === "function" &&
          typeof ytPlayer.getDuration === "function"
        ) {
          const cur = Number(ytPlayer.getCurrentTime());
          const dur = Number(ytPlayer.getDuration());
          if (Number.isFinite(cur) && Number.isFinite(dur) && dur > 15) {
            lastResumeSavedAt = now;
            if (cur >= 5 && dur - cur > 10) {
              resumeMap[activeId] = { t: Math.floor(cur), u: Date.now() };
              saveResumeMap();
            } else if (dur - cur <= 10 && resumeMap[activeId]) {
              delete resumeMap[activeId];
              saveResumeMap();
              updateResumeButton(activeId);
            }
          }
        }
      } catch {
        // Ignore transient API errors
      }
    }, 500);
  }

  function destroyPlayer() {
    if (volumeSyncTimer) {
      clearInterval(volumeSyncTimer);
      volumeSyncTimer = null;
    }
    if (ytPlayer && typeof ytPlayer.destroy === "function") {
      try {
        ytPlayer.destroy();
      } catch {
        // Ignore destroy errors
      }
    }
    ytPlayer = null;
  }

  if (volumeSlider) {
    volumeSlider.addEventListener("pointerdown", () => {
      isDraggingVolume = true;
    });
    const releaseDrag = () => {
      isDraggingVolume = false;
      volumeLockUntil = performance.now() + 800;
    };
    volumeSlider.addEventListener("pointerup", releaseDrag);
    volumeSlider.addEventListener("pointercancel", releaseDrag);
    volumeSlider.addEventListener("change", releaseDrag);
    volumeSlider.addEventListener("input", () => {
      volumeLockUntil = performance.now() + 800;
      currentVolume = Math.max(0, Math.min(100, Number(volumeSlider.value) || 0));
      if (currentVolume > 0) lastNonZeroVolume = currentVolume;
      syncVolumeUI();
      applyPlayerVolume();
      storageSet(VOLUME_KEY, currentVolume);
    });
  }

  function renderFallbackIframe(video) {
    const embedUrl = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}?autoplay=1&rel=0`;
    playerFrame.innerHTML = `<iframe src="${embedUrl}" title="${escapeHtml(video.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  }

  // Read initial ?v= query param
  const initParams = new URLSearchParams(window.location.search);
  const initVideoId = (initParams.get("v") || "").trim();
  if (initVideoId && movies.some((m) => m.id === initVideoId)) {
    activeId = initVideoId;
  }

  function renderPlayer(video, autoplay = false, syncUrl = true, startSec = 0, opts = {}) {
    if (!video) return;
    if (activeId && activeId !== video.id) {
      flushCurrentResume();
    }
    activeId = video.id;
    pendingStartSec = Math.max(0, Math.floor(Number(startSec) || 0));
    const idx = filteredList.findIndex((m) => m.id === video.id);
    if (activeCatEl) activeCatEl.textContent = video.category || "Video";
    if (activeDateEl) activeDateEl.textContent = video.publishedAt || "";
    if (activeIndexEl) {
      activeIndexEl.textContent = idx >= 0 ? `${idx + 1} / ${filteredList.length}` : "";
    }
    if (activeTitleEl) activeTitleEl.textContent = video.title || "";
    if (ytLink) ytLink.href = video.url || `https://www.youtube.com/watch?v=${video.id}`;
    if (theaterEl) {
      theaterEl.style.setProperty("--movie-glow-rgb", pickMovieGlowRgb(video));
    }
    updateResumeButton(video.id);

    if (autoplay) {
      if (resumeBtn && pendingStartSec > 0) resumeBtn.hidden = true;
      if (ytPlayer && typeof ytPlayer.loadVideoById === "function") {
        try {
          ytPlayer.loadVideoById({ videoId: video.id, startSeconds: pendingStartSec });
          applyPlayerVolume();
          applyPlaybackRate();
        } catch {
          destroyPlayer();
        }
      }
      if (!ytPlayer) {
        destroyPlayer();
        playerFrame.innerHTML = `<div id="movie-yt-player"></div>`;
        const targetId = video.id;
        const startAt = pendingStartSec;
        loadYouTubeIframeApi()
          .then((YT) => {
            if (activeId !== targetId) return;
            const hostEl = document.getElementById("movie-yt-player");
            if (!hostEl) return;
            ytPlayer = new YT.Player(hostEl, {
              host: "https://www.youtube-nocookie.com",
              videoId: targetId,
              playerVars: {
                autoplay: 1,
                rel: 0,
                modestbranding: 1,
                ...(startAt > 0 ? { start: startAt } : {}),
              },
              events: {
                onReady: (ev) => {
                  if (currentVolume === 0) {
                    ev.target.mute();
                  } else {
                    ev.target.unMute();
                    ev.target.setVolume(currentVolume);
                  }
                  applyPlaybackRate();
                  ev.target.playVideo();
                  startVolumePoll();
                },
                onStateChange: (ev) => {
                  if (window.YT && ev.data === window.YT.PlayerState.PLAYING) {
                    applyPlaybackRate();
                  }
                  if (window.YT && ev.data === window.YT.PlayerState.ENDED) {
                    if (resumeMap[activeId]) {
                      delete resumeMap[activeId];
                      saveResumeMap();
                      updateResumeButton(activeId);
                    }
                    if (autoNextEnabled) {
                      stepVideo(1);
                    }
                  }
                },
              },
            });
          })
          .catch(() => {
            if (activeId === targetId) renderFallbackIframe(video);
          });
      }
    } else {
      destroyPlayer();
      const thumbUrl = video.thumb || `https://i.ytimg.com/vi/${encodeURIComponent(video.id)}/hqdefault.jpg`;
      playerFrame.innerHTML = `
        <button type="button" class="movie-facade-btn" id="movie-play-trigger" aria-label="${escapeHtml(video.title)} を再生">
          <img class="movie-facade-img" src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(video.title)}" width="1280" height="720" fetchpriority="high" decoding="async" />
          <span class="movie-facade-scrim" aria-hidden="true"></span>
          <span class="movie-play-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><polygon points="7 5 19 12 7 19 7 5" /></svg>
          </span>
        </button>
      `;
      const trigger = document.getElementById("movie-play-trigger");
      if (trigger) {
        trigger.addEventListener("click", () => renderPlayer(video, true));
      }
    }

    if (syncUrl) {
      syncQueryParams({ v: video.id });
    }
    let activeCard = null;
    gridEl.querySelectorAll(".movie-card").forEach((card) => {
      const playing = card.getAttribute("data-video-id") === activeId;
      card.classList.toggle("is-playing", playing);
      card.classList.remove("is-just-focused");
      card.setAttribute("aria-current", playing ? "true" : "false");
      const badge = card.querySelector(".movie-playing-pill");
      if (badge) badge.hidden = !playing;
      if (playing) activeCard = card;
    });
    if (opts.scrollActiveCard && activeCard) {
      activeCard.classList.add("is-just-focused");
      activeCard.scrollIntoView({
        behavior: S.prefersReducedMotion() ? "auto" : "smooth",
        block: "nearest",
      });
    }
  }

  function renderCategoryPills() {
    if (!catPillsEl) return;
    const cats = ["all", ...Array.from(new Set(movies.map((m) => m.category || "Video")))];
    catPillsEl.innerHTML = cats
      .map((cat) => {
        const active = cat === currentCat;
        const label = cat === "all" ? `All (${movies.length})` : `${cat} (${movies.filter((m) => (m.category || "Video") === cat).length})`;
        return `<button type="button" class="movie-cat-pill${active ? " is-active" : ""}" data-movie-cat="${escapeHtml(cat)}" aria-pressed="${active ? "true" : "false"}">${escapeHtml(label)}</button>`;
      })
      .join("");
  }

  function renderGrid() {
    const tokens = normalizeSearchText(currentQuery).trim().split(/\s+/).filter(Boolean);
    filteredList = movies.filter((m) => {
      if (currentCat !== "all" && (m.category || "Video") !== currentCat) return false;
      if (tokens.length > 0) {
        const hay = normalizeSearchText(`${m.title} ${m.category} ${m.publishedAt}`);
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    filteredList.sort((a, b) =>
      currentSort === "oldest"
        ? (a.publishedAt || "").localeCompare(b.publishedAt || "")
        : (b.publishedAt || "").localeCompare(a.publishedAt || "")
    );

    if (countEl) countEl.textContent = `${filteredList.length} 本`;
    if (emptyEl) emptyEl.hidden = filteredList.length > 0;
    if (prevBtn) prevBtn.disabled = filteredList.length <= 1;
    if (nextBtn) nextBtn.disabled = filteredList.length <= 1;
    if (activeIndexEl) {
      const activePos = filteredList.findIndex((m) => m.id === activeId);
      activeIndexEl.textContent = activePos >= 0 ? `${activePos + 1} / ${filteredList.length}` : "";
    }

    gridEl.innerHTML = filteredList
      .map((m) => {
        const playing = m.id === activeId;
        return `
          <button
            type="button"
            class="movie-card${playing ? " is-playing" : ""}"
            data-video-id="${escapeHtml(m.id)}"
            aria-current="${playing ? "true" : "false"}"
          >
            <div class="movie-card-media">
              <img
                class="movie-card-thumb"
                src="${escapeHtml(m.thumb)}"
                alt="${escapeHtml(m.title)}"
                loading="lazy"
                decoding="async"
              />
              <span class="movie-playing-pill"${playing ? "" : " hidden"}><span class="movie-eq" aria-hidden="true"><i></i><i></i><i></i></span>Playing</span>
              <span class="movie-card-play" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor"><polygon points="7 5 19 12 7 19 7 5" /></svg>
              </span>
            </div>
            <div class="movie-card-body">
              <div class="movie-card-meta">
                <span class="work-meta">${escapeHtml(m.category || "Video")}</span>
                <time class="film-date">${escapeHtml(m.publishedAt || "")}</time>
              </div>
              <h3 class="movie-card-title">${escapeHtml(m.title)}</h3>
            </div>
          </button>
        `;
      })
      .join("");
  }

  function stepVideo(delta) {
    if (filteredList.length === 0) return;
    let idx = filteredList.findIndex((m) => m.id === activeId);
    if (idx < 0) idx = 0;
    const next = filteredList[(idx + delta + filteredList.length) % filteredList.length];
    if (next) renderPlayer(next, true, true, 0, { scrollActiveCard: true });
  }

  gridEl.addEventListener("click", (e) => {
    const card = e.target.closest("[data-video-id]");
    if (!card) return;
    const vid = card.getAttribute("data-video-id");
    const found = movies.find((m) => m.id === vid);
    if (!found) return;
    renderPlayer(found, true);
    if (theaterEl) {
      theaterEl.scrollIntoView({ behavior: S.prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    }
  });

  if (catPillsEl) {
    catPillsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-movie-cat]");
      if (!btn) return;
      currentCat = btn.getAttribute("data-movie-cat") || "all";
      renderCategoryPills();
      renderGrid();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      currentQuery = searchInput.value;
      renderGrid();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", () => {
      currentSort = sortSelect.value;
      renderGrid();
    });
  }

  if (prevBtn) prevBtn.addEventListener("click", () => stepVideo(-1));
  if (nextBtn) nextBtn.addEventListener("click", () => stepVideo(1));

  // #1 Keyboard shortcuts: ArrowLeft/Right, M mute, K/Space play/pause, J/L seek +-10s
  window.addEventListener("keydown", (e) => {
    if (S.isModalOpen && S.isModalOpen()) return;
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const lowerKey = e.key.toLowerCase();
    const togglePlayPause = () => {
      if (ytPlayer && typeof ytPlayer.getPlayerState === "function" && window.YT) {
        const st = ytPlayer.getPlayerState();
        if (st === window.YT.PlayerState.PLAYING) ytPlayer.pauseVideo();
        else ytPlayer.playVideo();
      } else {
        const active = movies.find((m) => m.id === activeId);
        if (active) renderPlayer(active, true);
      }
    };
    const seekBy = (deltaSec) => {
      if (!ytPlayer || typeof ytPlayer.getCurrentTime !== "function" || typeof ytPlayer.seekTo !== "function") return;
      try {
        const cur = Number(ytPlayer.getCurrentTime()) || 0;
        const dur = typeof ytPlayer.getDuration === "function" ? Number(ytPlayer.getDuration()) || 0 : 0;
        const next = Math.max(0, dur > 0 ? Math.min(dur, cur + deltaSec) : cur + deltaSec);
        ytPlayer.seekTo(next, true);
      } catch {
        // Ignore transient player errors
      }
    };
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepVideo(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepVideo(1);
    } else if (lowerKey === "m") {
      e.preventDefault();
      toggleMute();
    } else if (lowerKey === "k") {
      e.preventDefault();
      togglePlayPause();
    } else if (lowerKey === "j") {
      e.preventDefault();
      seekBy(-10);
    } else if (lowerKey === "l") {
      e.preventDefault();
      seekBy(10);
    } else if (e.key === " " && tag !== "BUTTON" && tag !== "A") {
      e.preventDefault();
      togglePlayPause();
    }
  });

  let copyResetTimer = null;
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const active = movies.find((m) => m.id === activeId);
      const shareUrl = active ? active.url : window.location.href;
      try {
        await copyTextWithFallback(shareUrl);
        const span = copyBtn.querySelector("span");
        if (span) {
          span.textContent = "コピーしました";
          if (copyResetTimer) clearTimeout(copyResetTimer);
          copyResetTimer = setTimeout(() => {
            copyResetTimer = null;
            span.textContent = "リンクをコピー";
          }, 1600);
        }
      } catch {
        // Ignore copy failure
      }
    });
  }

  renderCategoryPills();
  renderGrid();
  const initialVideo = movies.find((m) => m.id === activeId) || movies[0];
  renderPlayer(initialVideo, Boolean(initVideoId), Boolean(initVideoId));
})();
