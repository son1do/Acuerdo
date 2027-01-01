(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;
  const {
    data,
    ICONS,
    escapeHtml,
    copyTextWithFallback,
    normalizeSearchText,
    attachTabIndicator,
  } = S;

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

  const aboutTextEl = document.getElementById("about-text");
  if (aboutTextEl) {
    const escapedAbout = escapeHtml(site.about || "");
    aboutTextEl.innerHTML = escapedAbout
      .replace(/Sonido/g, '<em class="about-word-accent">Sonido</em>')
      .replace(/Acuerdo/g, '<em class="about-word-accent">Acuerdo</em>');
  }


  const GEAR_ICONS = {
    Music: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    Movies: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5"/></svg>`,
    Games: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4"/><circle cx="15.5" cy="11" r="0.8" fill="currentColor"/><circle cx="18" cy="13" r="0.8" fill="currentColor"/></svg>`,
    Activities: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 14.9 8.6 22 9.3 16.6 14 18.2 21 12 17.3 5.8 21 7.4 14 2 9.3 9.1 8.6 12 2"/></svg>`,
    Food: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M16 3v18M16 3a4 4 0 0 1 4 4v5h-4"/></svg>`,
    "IDE/Editor": `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
    Languages: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3"/><path d="M13 15h4"/></svg>`,
    VR: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="10" rx="3"/><path d="M9.5 17l2.5-3 2.5 3"/></svg>`,
    Avatar: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>`,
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
    Name: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>`,
    Server: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a13.5 13.5 0 0 1 0 18"/><path d="M12 3a13.5 13.5 0 0 0 0 18"/></svg>`,
    MainJob: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2c1.5 3 4 5.5 4 9a4 4 0 1 1-8 0c0-1.6.7-3.2 1.6-4.5.3 1.2 1 2 2 2.2C11.4 6.7 11.4 4.3 12 2z"/></svg>`,
    Started: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>`,
    Rank: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l7 4v6c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-4z"/><polyline points="9 12 11 14 15 10"/></svg>`,
    "Play Style": `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
    "Raid Team": `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    Lodestone: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
    Profile: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
    X: `<svg class="about-meta-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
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
  renderMetaRows(document.getElementById("about-ff14-list"), site.aboutFf14, true);
  renderMetaRows(document.getElementById("about-vrchat-list"), site.aboutVrchat, true);

  // About Page Tabs (Profile / FF14 / VRChat) + Hash Sync
  const aboutTabBar = document.querySelector(".about-tab-bar");
  const aboutTabs = Array.from(document.querySelectorAll("[data-about-tab]"));
  const aboutPanels = Array.from(document.querySelectorAll("[data-about-panel]"));
  const preloadedVrchatSrcs = new Set();
  const preloadVrchatNeighbors = (centerIdx = 0) => {
    const thumbs = document.querySelectorAll("[data-vrchat-avatar-src]");
    const len = thumbs.length;
    if (len === 0) return;
    [centerIdx - 1, centerIdx + 1, centerIdx + 2].forEach((offset) => {
      const idx = ((offset % len) + len) % len;
      const src = thumbs[idx] ? thumbs[idx].getAttribute("data-vrchat-avatar-src") : "";
      if (!src || preloadedVrchatSrcs.has(src)) return;
      preloadedVrchatSrcs.add(src);
      const img = new Image();
      img.decoding = "async";
      img.src = src;
    });
  };

  if (aboutTabs.length > 0 && aboutPanels.length > 0) {
    const updateAboutIndicator = attachTabIndicator(aboutTabBar, ".about-tab");
    const activateAboutTab = (tabKey, updateHash = false) => {
      const valid = aboutTabs.some((t) => t.getAttribute("data-about-tab") === tabKey);
      const key = valid ? tabKey : "profile";
      aboutTabs.forEach((btn) => {
        const active = btn.getAttribute("data-about-tab") === key;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      aboutPanels.forEach((panel) => {
        const active = panel.getAttribute("data-about-panel") === key;
        panel.hidden = !active;
        if (active) {
          panel.classList.remove("is-entering");
          void panel.offsetWidth;
          panel.classList.add("is-entering");
        }
      });
      if (key === "vrchat") {
        preloadVrchatNeighbors(0);
      }
      try {
        sessionStorage.setItem("sonido_about_tab_v1", key);
      } catch {
        // Ignore storage restrictions
      }
      updateAboutIndicator();
      if (updateHash) {
        window.dispatchEvent(new CustomEvent("sonido:ripple"));
      }
      if (updateHash && window.history && window.history.replaceState) {
        const nextHash = key === "profile" ? "" : `#${key}`;
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${nextHash}`);
      }
    };

    aboutTabs.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        activateAboutTab(btn.getAttribute("data-about-tab"), true);
      });
      btn.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const nextBtn = aboutTabs[(idx + dir + aboutTabs.length) % aboutTabs.length];
        if (nextBtn) {
          nextBtn.focus();
          activateAboutTab(nextBtn.getAttribute("data-about-tab"), true);
        }
      });
    });

    const syncAboutFromLocation = () => {
      const hashTab = window.location.hash.replace(/^#/, "").toLowerCase();
      const queryTab = (new URLSearchParams(window.location.search).get("tab") || "").toLowerCase();
      let savedTab = "";
      try {
        savedTab = (sessionStorage.getItem("sonido_about_tab_v1") || "").toLowerCase();
      } catch {
        // Ignore storage restrictions
      }
      activateAboutTab(hashTab || queryTab || savedTab || "profile", false);
    };

    window.addEventListener("hashchange", syncAboutFromLocation);
    syncAboutFromLocation();
  }

  // About VRChat Avatar Switcher (Data-Driven from site.aboutVrchatPortraits)
  const vrchatMainImg = document.getElementById("about-vrchat-main-img");
  const vrchatStage = document.getElementById("about-vrchat-stage");
  const vrchatName = document.getElementById("about-vrchat-name");
  const vrchatCounter = document.getElementById("about-vrchat-counter");
  const vrchatPrevBtn = document.getElementById("about-vrchat-prev");
  const vrchatNextBtn = document.getElementById("about-vrchat-next");
  const vrchatThumbsContainer = document.getElementById("about-avatar-thumbs");
  const vrchatPortraits = Array.isArray(site.aboutVrchatPortraits) ? site.aboutVrchatPortraits : [];

  if (vrchatThumbsContainer && vrchatPortraits.length > 0) {
    vrchatThumbsContainer.innerHTML = vrchatPortraits
      .map((av, idx) => {
        const active = idx === 0;
        const accent = av.accent || "rgba(245, 235, 210, 0.24)";
        return `
          <button type="button" class="about-avatar-thumb${active ? " is-active" : ""}" data-vrchat-avatar-idx="${idx}" data-vrchat-avatar-name="${escapeHtml(av.name)}" data-vrchat-avatar-accent="${escapeHtml(accent)}" data-vrchat-avatar-src="${escapeHtml(av.src)}" aria-label="${escapeHtml(av.name)} を表示" aria-pressed="${active ? "true" : "false"}">
            <img src="${escapeHtml(av.src)}" alt="" loading="lazy" decoding="async" />
            <span class="about-avatar-thumb-label">${escapeHtml(av.name)}</span>
          </button>
        `;
      })
      .join("");
    const first = vrchatPortraits[0];
    if (vrchatMainImg && first.src) {
      vrchatMainImg.src = first.src;
      vrchatMainImg.alt = `VRChat アバター ${first.name}`;
    }
    if (vrchatName) vrchatName.textContent = first.name || "";
    if (vrchatCounter) vrchatCounter.textContent = `01 / ${String(vrchatPortraits.length).padStart(2, "0")}`;
    if (vrchatStage && first.accent) vrchatStage.style.setProperty("--avatar-glow", first.accent);
  }

  const vrchatThumbs = Array.from(document.querySelectorAll("[data-vrchat-avatar-idx]"));
  if (vrchatMainImg && vrchatThumbs.length > 0) {
    let activeVrchatIdx = 0;
    let switchToken = 0;

    // Map avatar name -> index for bi-directional tag sync + apply per-thumb accent glow
    const avatarIndexByName = new Map();
    vrchatThumbs.forEach((btn, i) => {
      const name = (btn.getAttribute("data-vrchat-avatar-name") || "").trim();
      const accent = btn.getAttribute("data-vrchat-avatar-accent");
      if (name) avatarIndexByName.set(name, i);
      if (accent) btn.style.setProperty("--thumb-glow", accent);
    });

    const vrchatMetaBadge = document.getElementById("about-vrchat-meta-badge");
    if (vrchatMetaBadge) {
      const avatarRow = (site.aboutVrchat || []).find((r) => r && r.label === "Avatar");
      const totalAvatars = avatarRow
        ? String(avatarRow.value || "").split("·").map((s) => s.trim()).filter(Boolean).length
        : vrchatThumbs.length;
      vrchatMetaBadge.textContent = `${totalAvatars} Avatars · ${vrchatThumbs.length} Portraits`;
    }

    const vrchatListEl = document.getElementById("about-vrchat-list");
    const linkedAvatarTags = [];
    if (vrchatListEl) {
      vrchatListEl.querySelectorAll(".about-tag").forEach((tag) => {
        const label = (tag.textContent || "").trim();
        if (!avatarIndexByName.has(label)) return;
        const idx = avatarIndexByName.get(label);
        tag.classList.add("is-avatar-linked");
        tag.setAttribute("role", "button");
        tag.setAttribute("tabindex", "0");
        tag.setAttribute("title", `${label} の立ち絵を表示`);
        tag.dataset.vrchatTagIdx = String(idx);
        linkedAvatarTags.push(tag);
      });
    }

    const syncAvatarAccentAndTags = (idx) => {
      const btn = vrchatThumbs[idx];
      const accent = btn ? btn.getAttribute("data-vrchat-avatar-accent") : "";
      if (vrchatStage && accent) {
        vrchatStage.style.setProperty("--avatar-glow", accent);
      }
      linkedAvatarTags.forEach((tag) => {
        tag.classList.toggle("is-avatar-active", Number(tag.dataset.vrchatTagIdx) === idx);
      });
    };

    const selectVrchatAvatar = (idx, dirHint = 0) => {
      const len = vrchatThumbs.length;
      const nextIdx = ((idx % len) + len) % len;
      const btn = vrchatThumbs[nextIdx];
      const src = btn ? btn.getAttribute("data-vrchat-avatar-src") : "";
      if (!src) return;
      const direction =
        dirHint !== 0
          ? dirHint
          : nextIdx === activeVrchatIdx
            ? 0
            : nextIdx > activeVrchatIdx
              ? 1
              : -1;
      const avatarName = btn.getAttribute("data-vrchat-avatar-name") || `アバター ${nextIdx + 1}`;
      activeVrchatIdx = nextIdx;
      const token = ++switchToken;

      if (vrchatName) {
        vrchatName.textContent = avatarName;
      }
      if (vrchatCounter) {
        vrchatCounter.textContent = `${String(nextIdx + 1).padStart(2, "0")} / ${String(len).padStart(2, "0")}`;
      }
      vrchatThumbs.forEach((t, i) => {
        const active = i === nextIdx;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-pressed", active ? "true" : "false");
      });
      syncAvatarAccentAndTags(nextIdx);
      preloadVrchatNeighbors(nextIdx);
      if (btn && typeof btn.scrollIntoView === "function") {
        btn.scrollIntoView({ block: "nearest", inline: "center", behavior: S.prefersReducedMotion && S.prefersReducedMotion() ? "auto" : "smooth" });
      }

      const applyImage = () => {
        if (token !== switchToken) return;
        vrchatMainImg.classList.remove("is-switching-next", "is-switching-prev");
        void vrchatMainImg.offsetWidth;
        vrchatMainImg.src = src;
        vrchatMainImg.alt = `VRChat アバター ${avatarName}`;
        vrchatMainImg.classList.add(direction < 0 ? "is-switching-prev" : "is-switching-next");
      };

      const loader = new Image();
      loader.src = src;
      if (typeof loader.decode === "function") {
        loader.decode().then(applyImage, applyImage);
      } else if (loader.complete) {
        applyImage();
      } else {
        loader.onload = applyImage;
        loader.onerror = applyImage;
      }
    };

    vrchatThumbs.forEach((btn, i) => {
      btn.addEventListener("click", () => selectVrchatAvatar(i));
    });
    linkedAvatarTags.forEach((tag) => {
      const idx = Number(tag.dataset.vrchatTagIdx);
      tag.addEventListener("click", () => selectVrchatAvatar(idx));
      tag.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectVrchatAvatar(idx);
        }
      });
    });

    if (vrchatPrevBtn) {
      vrchatPrevBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        selectVrchatAvatar(activeVrchatIdx - 1, -1);
      });
    }
    if (vrchatNextBtn) {
      vrchatNextBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        selectVrchatAvatar(activeVrchatIdx + 1, 1);
      });
    }
    if (vrchatStage) {
      let touchStartX = 0;
      let touchStartY = 0;
      let touchSwiped = false;
      vrchatStage.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchSwiped = false;
      }, { passive: true });
      vrchatStage.addEventListener("touchend", (e) => {
        if (e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          touchSwiped = true;
          selectVrchatAvatar(activeVrchatIdx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        }
      }, { passive: true });
      vrchatStage.addEventListener("click", () => {
        if (touchSwiped) {
          touchSwiped = false;
          return;
        }
        selectVrchatAvatar(activeVrchatIdx + 1, 1);
      });
      vrchatStage.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectVrchatAvatar(activeVrchatIdx + 1, 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          selectVrchatAvatar(activeVrchatIdx - 1, -1);
        }
      });
    }

    syncAvatarAccentAndTags(0);
  }

  // About Portrait Fullscreen Lightbox (FF14 / VRChat + Prev/Next + Swipe + Focus Trap)
  const portraitModal = document.getElementById("about-portrait-lightbox");
  const portraitImg = document.getElementById("about-portrait-lightbox-img");
  const portraitCaption = document.getElementById("about-portrait-lightbox-caption");
  const portraitClose = document.getElementById("about-portrait-lightbox-close");
  const portraitPrev = document.getElementById("about-portrait-lightbox-prev");
  const portraitNext = document.getElementById("about-portrait-lightbox-next");
  if (portraitModal && portraitImg) {
    let prevFocus = null;
    let restoreFocusOnClose = false;
    let portraitMode = "ff14";
    let portraitVrchatIdx = 0;
    let portraitSwitchToken = 0;

    const renderPortraitVrchat = (idx) => {
      const len = vrchatThumbs.length;
      if (len === 0) return;
      const nextIdx = ((idx % len) + len) % len;
      portraitVrchatIdx = nextIdx;
      const token = ++portraitSwitchToken;
      const btn = vrchatThumbs[nextIdx];
      const src = btn ? btn.getAttribute("data-vrchat-avatar-src") : "";
      const name = btn ? btn.getAttribute("data-vrchat-avatar-name") || `アバター ${nextIdx + 1}` : "VRChat";
      const glow = btn ? btn.getAttribute("data-vrchat-avatar-accent") || "rgba(245, 235, 210, 0.24)" : "rgba(245, 235, 210, 0.24)";
      const countStr = `${String(nextIdx + 1).padStart(2, "0")} / ${String(len).padStart(2, "0")}`;
      if (portraitCaption) portraitCaption.textContent = `VRChat · ${name} · ${countStr}`;
      portraitModal.style.setProperty("--portrait-glow", glow);
      if (src) {
        const applyImg = () => {
          if (token !== portraitSwitchToken) return;
          portraitImg.src = src;
          portraitImg.alt = `VRChat アバター ${name}`;
        };
        const loader = new Image();
        loader.src = src;
        if (typeof loader.decode === "function") {
          loader.decode().then(applyImg, applyImg);
        } else if (loader.complete) {
          applyImg();
        } else {
          loader.onload = applyImg;
          loader.onerror = applyImg;
        }
      }
      // Sync underlying VRChat showcase silently
      if (btn && !btn.classList.contains("is-active")) {
        btn.click();
      }
    };

    const openPortraitLightbox = (mode, triggeredByKeyboard = false) => {
      portraitMode = mode;
      restoreFocusOnClose = triggeredByKeyboard;
      prevFocus = document.activeElement;
      const showNav = mode === "vrchat" && vrchatThumbs.length > 1;
      if (portraitPrev) portraitPrev.hidden = !showNav;
      if (portraitNext) portraitNext.hidden = !showNav;

      if (mode === "ff14") {
        const img = document.getElementById("about-ff14-main-img");
        const src = img ? img.getAttribute("src") : "";
        if (!src) return;
        portraitImg.src = src;
        portraitImg.alt = "FINAL FANTASY XIV — Sonido Noob";
        if (portraitCaption) portraitCaption.textContent = "FINAL FANTASY XIV · Sonido Noob";
        portraitModal.style.setProperty("--portrait-glow", "rgba(245, 235, 210, 0.24)");
      } else {
        const activeIdx = Math.max(0, vrchatThumbs.findIndex((t) => t.classList.contains("is-active")));
        renderPortraitVrchat(activeIdx);
      }

      portraitModal.hidden = false;
      document.body.style.overflow = "hidden";
      if (portraitClose) portraitClose.focus({ preventScroll: true });
    };

    const closePortraitLightbox = () => {
      if (portraitModal.hidden) return;
      portraitModal.hidden = true;
      document.body.style.overflow = "";
      if (restoreFocusOnClose && prevFocus && typeof prevFocus.focus === "function") {
        prevFocus.focus({ preventScroll: true });
      } else if (document.activeElement && typeof document.activeElement.blur === "function") {
        document.activeElement.blur();
      }
    };

    document.querySelectorAll("[data-portrait-zoom]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const kind = btn.getAttribute("data-portrait-zoom") === "vrchat" ? "vrchat" : "ff14";
        openPortraitLightbox(kind, e.detail === 0);
      });
    });

    if (portraitPrev) {
      portraitPrev.addEventListener("click", (e) => {
        e.stopPropagation();
        renderPortraitVrchat(portraitVrchatIdx - 1);
      });
    }
    if (portraitNext) {
      portraitNext.addEventListener("click", (e) => {
        e.stopPropagation();
        renderPortraitVrchat(portraitVrchatIdx + 1);
      });
    }
    if (portraitClose) portraitClose.addEventListener("click", closePortraitLightbox);
    portraitModal.addEventListener("click", (e) => {
      if (e.target === portraitModal) closePortraitLightbox();
    });

    let lbTouchX = 0;
    let lbTouchY = 0;
    portraitModal.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      lbTouchX = e.touches[0].clientX;
      lbTouchY = e.touches[0].clientY;
    }, { passive: true });
    portraitModal.addEventListener("touchend", (e) => {
      if (portraitMode !== "vrchat" || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - lbTouchX;
      const dy = e.changedTouches[0].clientY - lbTouchY;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        renderPortraitVrchat(portraitVrchatIdx + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });

    window.addEventListener("keydown", (e) => {
      if (portraitModal.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closePortraitLightbox();
      } else if (portraitMode === "vrchat" && e.key === "ArrowRight") {
        e.preventDefault();
        renderPortraitVrchat(portraitVrchatIdx + 1);
      } else if (portraitMode === "vrchat" && e.key === "ArrowLeft") {
        e.preventDefault();
        renderPortraitVrchat(portraitVrchatIdx - 1);
      } else if (e.key === "Tab") {
        const focusables = Array.from(
          portraitModal.querySelectorAll('button:not([hidden]):not([disabled])')
        );
        if (focusables.length > 0) {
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
      }
    });
  }

  // Subtle Pointer Parallax on About Character Stages
  const reducedMotion = typeof S.prefersReducedMotion === "function" ? S.prefersReducedMotion() : false;
  if (!reducedMotion) {
    document.querySelectorAll("[data-parallax-stage]").forEach((stage) => {
      stage.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const rect = stage.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        stage.style.setProperty("--px", `${(nx * 10).toFixed(2)}px`);
        stage.style.setProperty("--py", `${(ny * 8).toFixed(2)}px`);
      });
      stage.addEventListener("pointerleave", () => {
        stage.style.setProperty("--px", "0px");
        stage.style.setProperty("--py", "0px");
      });
    });
  }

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
              <a class="platform-card-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer me">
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
          <a class="platform-item" data-platform-id="${escapeHtml(p.id)}" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer me">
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
      const qrModalCtrl = S.createModalController({
        backdrop: qrModal,
        closeBtn: qrCloseBtn,
        lockScroll: true,
      });

      const openQr = (url = defaultShareUrl, title = "Links QR Code") => {
        activeQrUrl = url;
        if (qrTitleEl) qrTitleEl.textContent = title;
        if (qrUrlEl) qrUrlEl.textContent = url;
        qrSvgHost.innerHTML = generateQrSvg(url);
        qrModalCtrl.open();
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
      .sort((a, b) => (b.takenAt || b.date || "").localeCompare(a.takenAt || a.date || ""))[0];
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
      .sort((a, b) => (b.takenAt || b.date || "").localeCompare(a.takenAt || a.date || ""))[0];
    if (latestArt) {
      activityItems.push({
        kind: "Art",
        title: latestArt.title || "イラストを追加",
        date: latestArt.date,
        url: "./gallery.html?tab=art",
        external: false,
      });
    }

    (data.movies || []).slice(0, 4).forEach((m) => {
      if (!m || !m.publishedAt || !m.id) return;
      activityItems.push({
        kind: "Movie",
        title: m.title || "YouTube 動画",
        date: m.publishedAt,
        url: `./movie.html?v=${encodeURIComponent(m.id)}`,
        external: false,
      });
    });

    activityItems.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    let currentActivityKind = "all";
    const activityFilterBtns = document.querySelectorAll("[data-activity-filter]");

    function renderRecentActivity() {
      let visible;
      if (currentActivityKind === "all") {
        const balanced = [];
        const overflow = [];
        const perKind = new Map();
        for (const item of activityItems) {
          const cnt = perKind.get(item.kind) || 0;
          if (cnt < 2 && balanced.length < 5) {
            balanced.push(item);
            perKind.set(item.kind, cnt + 1);
          } else {
            overflow.push(item);
          }
        }
        visible = balanced.length >= 5 ? balanced : [...balanced, ...overflow].slice(0, 5);
      } else {
        visible = activityItems
          .filter((item) => item.kind === currentActivityKind)
          .slice(0, 5);
      }
      recentActivityList.innerHTML = visible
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

  // Home World Preview Banner (#15)
  const worldPreviewCard = document.getElementById("home-world-preview");
  const worldsSource = Array.isArray(data.worlds) ? data.worlds : [];
  if (worldPreviewCard && worldsSource.length > 0) {
    const wImg = document.getElementById("home-world-img");
    const wTitle = document.getElementById("home-world-title");
    const wCaption = document.getElementById("home-world-caption");
    const wCount = document.getElementById("home-world-count");
    const wShuffle = document.getElementById("home-world-shuffle");

    let currentWorldIdx = Math.floor(Math.random() * worldsSource.length);

    function renderWorldPreview(idx, animate = false) {
      const item = worldsSource[idx];
      if (!item) return;
      const applyContent = () => {
        if (wImg) {
          wImg.src = item.thumb || item.image || "";
          wImg.alt = item.title ? `World ${item.title}` : "World preview";
        }
        if (wTitle) wTitle.textContent = item.title || String(idx + 1).padStart(2, "0");
        if (wCaption) wCaption.textContent = item.caption || "VRChat World Archive";
        if (wCount) wCount.textContent = `${worldsSource.length} scenes · Liquid Glass Ring`;
      };
      if (animate && wImg && !S.prefersReducedMotion()) {
        wImg.classList.add("is-fading");
        setTimeout(() => {
          applyContent();
          requestAnimationFrame(() => wImg.classList.remove("is-fading"));
        }, 140);
      } else {
        applyContent();
      }
    }

    renderWorldPreview(currentWorldIdx, false);
    worldPreviewCard.hidden = false;

    let worldAutoTimer = null;
    let worldPaused = false;
    const resetWorldAutoTimer = () => {
      if (worldAutoTimer) clearInterval(worldAutoTimer);
      if (worldsSource.length <= 1 || S.prefersReducedMotion()) return;
      worldAutoTimer = setInterval(() => {
        if (worldPaused || document.hidden) return;
        currentWorldIdx = (currentWorldIdx + 1) % worldsSource.length;
        renderWorldPreview(currentWorldIdx, true);
      }, 6500);
    };

    if (worldsSource.length > 1 && !S.prefersReducedMotion()) {
      worldPreviewCard.addEventListener("pointerenter", () => { worldPaused = true; });
      worldPreviewCard.addEventListener("pointerleave", () => { worldPaused = false; });
      worldPreviewCard.addEventListener("focusin", () => { worldPaused = true; });
      worldPreviewCard.addEventListener("focusout", () => { worldPaused = false; });
      resetWorldAutoTimer();
    }

    if (wShuffle && worldsSource.length > 1) {
      wShuffle.addEventListener("click", () => {
        let nextIdx = currentWorldIdx;
        while (nextIdx === currentWorldIdx) {
          nextIdx = Math.floor(Math.random() * worldsSource.length);
        }
        currentWorldIdx = nextIdx;
        wShuffle.classList.remove("is-spinning");
        void wShuffle.offsetWidth;
        wShuffle.classList.add("is-spinning");
        renderWorldPreview(currentWorldIdx, true);
        resetWorldAutoTimer();
      });
    }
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
    let lastTabIndex = 0;
    function activateContentTab(tabKey, shouldScroll) {
      if (!TAB_KEYS.includes(tabKey)) return;
      const nextIndex = TAB_KEYS.indexOf(tabKey);
      const slideDir = nextIndex === lastTabIndex ? 0 : nextIndex > lastTabIndex ? 1 : -1;
      lastTabIndex = nextIndex;
      contentTabs.forEach((btn) => {
        const active = btn.getAttribute("data-content-tab") === tabKey;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      contentPanels.forEach((panel) => {
        const active = panel.getAttribute("data-content-panel") === tabKey;
        panel.hidden = !active;
        if (active) {
          panel.style.setProperty("--panel-slide-x", `${slideDir * 8}px`);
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

})();
