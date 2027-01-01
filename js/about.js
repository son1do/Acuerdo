(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;
  const { data, escapeHtml, attachTabIndicator } = S;
  const { site = {} } = data;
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

  // Render VRChat Portrait Thumbnails before initial tab activation so neighbor preloading works on #vrchat direct loads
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
      vrchatMetaBadge.hidden = false;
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
      if (btn && vrchatThumbsContainer && typeof vrchatThumbsContainer.scrollTo === "function") {
        const targetLeft = Math.max(
          0,
          btn.offsetLeft - (vrchatThumbsContainer.clientWidth - btn.offsetWidth) / 2
        );
        vrchatThumbsContainer.scrollTo({
          left: targetLeft,
          behavior: S.prefersReducedMotion && S.prefersReducedMotion() ? "auto" : "smooth",
        });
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
})();
