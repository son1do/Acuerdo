(function () {
  "use strict";

  const data = window.SONIDO_DATA;
  if (!data) return;

  const ICONS = {
    x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 4l16 16" />
      <path d="M20 4 4 20" />
    </svg>`,
    github: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>`,
    note: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </svg>`,
    bluesky: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 11.5C9.5 6.8 5.2 4 3.5 5.2c-1.5 1-.8 5.8.6 7.5 1.3 1.5 3.4 1.8 5.1 1.4-2.3.5-3.9 2.2-2.8 4.1 1 1.7 3.7 1.2 5.6-2.2 1.9 3.4 4.6 3.9 5.6 2.2 1.1-1.9-.5-3.6-2.8-4.1 1.7.4 3.8.1 5.1-1.4 1.4-1.7 2.1-6.5.6-7.5-1.7-1.2-6 1.6-8.5 6.3Z" />
    </svg>`,
    youtube: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <polygon points="10 9 15 12 10 15 10 9" />
    </svg>`,
    twitch: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 3h17v11l-4 4h-4l-3 3v-3H6l-2-2V3Z" />
      <path d="M11 7v4" />
      <path d="M16 7v4" />
    </svg>`,
    letterboxd: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="6.5" cy="12" r="3.5" />
      <circle cx="12" cy="12" r="3.5" />
      <circle cx="17.5" cy="12" r="3.5" />
    </svg>`,
    vrchat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2.5" y="6.5" width="19" height="10" rx="3" />
      <path d="M9.5 16.5l2.5-3 2.5 3" />
      <circle cx="8" cy="11.5" r="1.2" />
      <circle cx="16" cy="11.5" r="1.2" />
    </svg>`,
    arrowUpRight: `<svg class="work-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M7 17 17 7" />
      <path d="M7 7h10v10" />
    </svg>`,
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function legacyCopyText(text) {
    return new Promise((resolve, reject) => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      ta.style.pointerEvents = "none";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      document.body.removeChild(ta);
      if (ok) resolve();
      else reject(new Error("Copy failed"));
    });
  }

  function copyTextWithFallback(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).catch(() => legacyCopyText(text));
    }
    return legacyCopyText(text);
  }

  function normalizeSearchText(str) {
    return String(str || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, (ch) =>
        String.fromCharCode(ch.charCodeAt(0) - 0x60)
      )
      .replace(/[/-]/g, ".");
  }

  function syncQueryParams(updates) {
    if (!window.history || !window.history.replaceState) return;
    const url = new URL(window.location.href);
    Object.entries(updates).forEach(([key, val]) => {
      if (val === null || val === undefined || val === "") {
        url.searchParams.delete(key);
      } else {
        url.searchParams.set(key, String(val));
      }
    });
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  /* --------------------------------------------------------------------------
     #21 Sliding Tab Indicator Helper
     -------------------------------------------------------------------------- */
  function attachTabIndicator(container, selector) {
    if (!container) return () => {};
    let indicator = container.querySelector(".tab-indicator");
    if (!indicator) {
      indicator = document.createElement("span");
      indicator.className = "tab-indicator";
      indicator.setAttribute("aria-hidden", "true");
      container.prepend(indicator);
    }

    function update() {
      const active = container.querySelector(`${selector}.is-active`);
      if (!active) return;
      container.classList.add("has-indicator");
      indicator.style.opacity = "1";
      indicator.style.width = `${active.offsetWidth}px`;
      indicator.style.height = `${active.offsetHeight}px`;
      indicator.style.borderRadius = getComputedStyle(active).borderRadius;
      indicator.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
    }

    requestAnimationFrame(update);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => requestAnimationFrame(update)).catch(() => {});
    }
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => requestAnimationFrame(update));
      ro.observe(container);
    }
    window.addEventListener("resize", update, { passive: true });
    return update;
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function createModalController({ backdrop, closeBtn = null, lockScroll = true, closeDelay = 180 }) {
    if (!backdrop) {
      return { open() {}, close() {}, isOpen: () => false };
    }
    let closeTimer = null;
    let lastTrigger = null;

    function open() {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      lastTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      backdrop.hidden = false;
      if (lockScroll && document.body) document.body.classList.add("is-modal-open");
      requestAnimationFrame(() => backdrop.classList.add("is-open"));
      if (closeBtn && typeof closeBtn.focus === "function") closeBtn.focus();
    }

    function close() {
      backdrop.classList.remove("is-open");
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (!backdrop.classList.contains("is-open")) backdrop.hidden = true;
        if (
          lockScroll &&
          document.body &&
          !document.querySelector(
            ".work-modal-backdrop:not([hidden]), #links-qr-modal:not([hidden]), .lightbox-backdrop:not([hidden])"
          )
        ) {
          document.body.classList.remove("is-modal-open");
        }
      }, closeDelay);
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
        lastTrigger = null;
      }
    }

    if (closeBtn) closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) close();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || backdrop.hidden) return;
      if (document.querySelector(".cmd-palette-overlay:not([hidden])")) return;
      e.stopImmediatePropagation();
      close();
    });

    return {
      open,
      close,
      isOpen: () => !backdrop.hidden && backdrop.classList.contains("is-open"),
    };
  }

  function isModalOpen() {
    if (document.body && document.body.classList.contains("is-drawer-open")) return true;
    return Boolean(
      document.querySelector(
        ".cmd-palette-overlay:not([hidden]), .work-modal-backdrop:not([hidden]), #links-qr-modal:not([hidden]), .lightbox-backdrop:not([hidden]), .about-portrait-lightbox:not([hidden])"
      )
    );
  }

  /* --------------------------------------------------------------------------
     #29 Precision SVG Star Rating Helper (unique clipPath IDs per call)
     -------------------------------------------------------------------------- */
  let starClipSeq = 0;

  function renderStarIcons(ratingValue) {
    const num = Number(ratingValue);
    if (!Number.isFinite(num) || num <= 0) return "";
    const full = Math.floor(num);
    const hasHalf = num - full >= 0.5;
    const total = 5;
    const uid = ++starClipSeq;
    const starPath =
      "M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z";
    let html = "";
    for (let i = 0; i < total; i++) {
      if (i < full) {
        html += `<svg class="star-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${starPath}"/></svg>`;
      } else if (i === full && hasHalf) {
        const cid = `halfStarClip-${uid}-${i}`;
        html += `<svg class="star-svg" viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${cid}"><rect x="0" y="0" width="12" height="24"/></clipPath></defs><path d="${starPath}" fill="rgba(255,255,255,0.16)"/><path d="${starPath}" fill="currentColor" clip-path="url(#${cid})"/></svg>`;
      } else {
        html += `<svg class="star-svg star-svg-empty" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${starPath}"/></svg>`;
      }
    }
    html += `<span class="star-score">${num.toFixed(1)}</span>`;
    return html;
  }


  function storageGet(key, fallback = null) {
    try {
      const val = localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch {
      return fallback;
    }
  }

  function storageSet(key, value) {
    try {
      localStorage.setItem(key, String(value));
      return true;
    } catch {
      return false;
    }
  }

  function storageGetJson(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && typeof parsed === "object" ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function storageSetJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function isConstrainedNetwork() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return false;
    return Boolean(conn.saveData) || /^(?:slow-2g|2g)$/i.test(String(conn.effectiveType || ""));
  }

  window.SONIDO = {
    data,
    ICONS,
    escapeHtml,
    isConstrainedNetwork,
    storageGet,
    storageSet,
    storageGetJson,
    storageSetJson,
    copyTextWithFallback,
    normalizeSearchText,
    syncQueryParams,
    attachTabIndicator,
    prefersReducedMotion,
    createModalController,
    isModalOpen,
    renderStarIcons,
  };

  function renderCoreChrome() {
    const { site, platforms = [] } = data;
    const pageTitle = document.body ? document.body.getAttribute("data-page-title") : "";
    document.title = pageTitle ? `${pageTitle} | ${site.name}` : site.name;

    const brandEl = document.getElementById("brand-name");
    const heroTitleEl = document.getElementById("hero-title");
    const heroTitleDimEl = document.getElementById("hero-title-dim");
    const heroSubtitleEl = document.getElementById("hero-subtitle");
    const footerCopyEl = document.getElementById("footer-copy");

    if (brandEl) brandEl.textContent = site.name;
    if (heroTitleEl && heroTitleDimEl && site.name.includes("/")) {
      const slashIdx = site.name.indexOf("/");
      heroTitleEl.textContent = site.name.slice(0, slashIdx);
      heroTitleDimEl.textContent = site.name.slice(slashIdx);
    } else if (heroTitleEl) {
      heroTitleEl.textContent = site.name;
    }
    if (heroSubtitleEl && site.subtitle) heroSubtitleEl.textContent = site.subtitle;
    if (footerCopyEl) {
      const nowYear = new Date().getFullYear();
      const baseCopy = String(site.copyright || "© 2026 Sonido/Acuerdo");
      const formattedCopy =
        nowYear > 2026 && /\b2026\b/.test(baseCopy) && !baseCopy.includes(String(nowYear))
          ? baseCopy.replace(/\b2026\b/, `2026–${nowYear}`)
          : baseCopy;
      footerCopyEl.textContent = site.syncedAt
        ? `${formattedCopy} · Last synced ${site.syncedAt}`
        : formattedCopy;
    }

    // Footer links (+ #23 RSS link)
    const footerLinks = document.getElementById("footer-links");
    if (footerLinks) {
      const platformHtml = platforms
        .map(
          (p) => `
            <a class="footer-link" data-platform-id="${escapeHtml(p.id || "")}" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer me" title="${escapeHtml(`${p.name}${p.handle ? ` (${p.handle})` : ""}`)}">
              ${escapeHtml(p.name)}
            </a>
          `
        )
        .join("");
      const rssLinkHtml = `
        <a class="footer-link footer-rss-link" href="./feed.xml" target="_blank" rel="noopener noreferrer" aria-label="RSS フィード">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 11a9 9 0 0 1 9 9" />
            <path d="M4 4a16 16 0 0 1 16 16" />
            <circle cx="5" cy="19" r="1" fill="currentColor" />
          </svg>
          <span>RSS</span>
        </a>
        <button type="button" class="footer-link footer-rss-copy" id="footer-rss-copy" title="RSS フィード URL をコピー">RSS URL コピー</button>
      `;
      footerLinks.innerHTML = platformHtml + rssLinkHtml;
      const rssCopyBtn = document.getElementById("footer-rss-copy");
      if (rssCopyBtn) {
        let rssTimer = null;
        rssCopyBtn.addEventListener("click", async () => {
          const feedUrl = new URL("./feed.xml", window.location.href).href;
          try {
            await copyTextWithFallback(feedUrl);
            rssCopyBtn.textContent = "コピー済み";
            if (rssTimer) clearTimeout(rssTimer);
            rssTimer = setTimeout(() => {
              rssCopyBtn.textContent = "RSS URL コピー";
            }, 1600);
          } catch {
            // Ignore clipboard errors
          }
        });
      }
    }

    // List-Detail for Note Articles
  }

  /* --------------------------------------------------------------------------
     Scrolled Header Separation & #22 Scroll Progress Hairline
     -------------------------------------------------------------------------- */
  function initHeaderScroll() {
    if (document.body && document.body.classList.contains("world-page-body")) return;
    const header = document.getElementById("site-header");
    if (!header) return;

    let progressBar = header.querySelector(".scroll-progress-bar");
    if (!progressBar) {
      progressBar = document.createElement("span");
      progressBar.className = "scroll-progress-bar";
      progressBar.setAttribute("aria-hidden", "true");
      header.appendChild(progressBar);
    }

    let maxScroll = 1;
    let rafPending = false;

    const recalcMaxScroll = () => {
      maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
    };

    const heroScrollCue = document.querySelector(".hero-scroll-hairline");
    const update = () => {
      rafPending = false;
      const y = window.scrollY;
      header.classList.toggle("is-scrolled", y > 24);
      if (heroScrollCue) heroScrollCue.classList.toggle("is-scrolled", y > 40);
      const ratio = Math.min(1, Math.max(0, y / maxScroll));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const scheduleUpdate = () => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(update);
    };

    recalcMaxScroll();
    update();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener(
      "resize",
      () => {
        recalcMaxScroll();
        scheduleUpdate();
      },
      { passive: true }
    );
    window.addEventListener("load", () => {
      recalcMaxScroll();
      scheduleUpdate();
    });
    if (typeof ResizeObserver !== "undefined" && document.body) {
      const bodyResizeObserver = new ResizeObserver(() => {
        recalcMaxScroll();
        scheduleUpdate();
      });
      bodyResizeObserver.observe(document.body);
    }
  }


  /* --------------------------------------------------------------------------
     Subtle Scroll Reveal for Below-the-Fold Sections
     -------------------------------------------------------------------------- */
  function initScrollReveal() {
    if (
      prefersReducedMotion() ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const targets = document.querySelectorAll(
      ".content-tabs-section, .gallery-section, .supporting-pane > section"
    );
    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove("is-pending");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" }
    );

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      el.classList.add("section-reveal");
      if (rect.top > window.innerHeight * 0.92) {
        el.classList.add("is-pending");
        observer.observe(el);
      }
    });
  }

  /* --------------------------------------------------------------------------
     #23 Warm Ivory Cursor Spotlight on Cards (scoped to card containers)
     -------------------------------------------------------------------------- */
  function initCardSpotlights() {
    if (prefersReducedMotion()) return;
    document
      .querySelectorAll(".works-grid, .platform-list, .gallery-grid, .movie-grid, .films-grid")
      .forEach((container) => {
        let pendingCard = null;
        let pendingX = 0;
        let pendingY = 0;
        let rafScheduled = false;
        container.addEventListener(
          "pointermove",
          (e) => {
            const card = e.target.closest(".work-card, .platform-item, .gallery-card, .movie-card, .film-card");
            if (!card) return;
            pendingCard = card;
          pendingX = e.clientX;
          pendingY = e.clientY;
          if (rafScheduled) return;
          rafScheduled = true;
          requestAnimationFrame(() => {
            rafScheduled = false;
            if (!pendingCard) return;
            const rect = pendingCard.getBoundingClientRect();
            pendingCard.style.setProperty("--mx", `${pendingX - rect.left}px`);
            pendingCard.style.setProperty("--my", `${pendingY - rect.top}px`);
          });
        },
        { passive: true }
      );
    });
  }

  /* --------------------------------------------------------------------------
     #3 Back to Top Floating Button
     -------------------------------------------------------------------------- */
  function initBackToTop() {
    if (document.body && document.body.classList.contains("world-page-body")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "back-to-top";
    btn.setAttribute("aria-label", "ページ上部へ戻る");
    btn.title = "ページ上部へ戻る";
    btn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`;
    document.body.appendChild(btn);

    let rafPending = false;
    const update = () => {
      rafPending = false;
      btn.classList.toggle("is-visible", window.scrollY > 420);
    };
    update();
    window.addEventListener(
      "scroll",
      () => {
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(update);
      },
      { passive: true }
    );
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }


  /* --------------------------------------------------------------------------
     #6 Nav Link Hover Prefetch + Speculation Rules Prerender
     -------------------------------------------------------------------------- */
  function initNavPrefetch() {
    if (
      typeof HTMLScriptElement !== "undefined" &&
      typeof HTMLScriptElement.supports === "function" &&
      HTMLScriptElement.supports("speculationrules")
    ) {
      const rules = {
        prerender: [
          {
            where: {
              selector_matches:
                ".site-nav a[href$='.html']:not([href*='world.html']), .notfound-chip:not([href*='world.html'])",
            },
            eagerness: "moderate",
          },
        ],
        prefetch: [
          {
            where: { selector_matches: "a[href$='world.html']" },
            eagerness: "moderate",
          },
        ],
      };
      const specScript = document.createElement("script");
      specScript.type = "speculationrules";
      specScript.textContent = JSON.stringify(rules);
      document.head.appendChild(specScript);
      return;
    }

    const prefetched = new Set();
    document.querySelectorAll('.site-nav a[href$=".html"]').forEach((link) => {
      link.addEventListener(
        "pointerenter",
        () => {
          const href = link.getAttribute("href");
          if (!href || prefetched.has(href)) return;
          prefetched.add(href);
          const el = document.createElement("link");
          el.rel = "prefetch";
          el.href = href;
          document.head.appendChild(el);
        },
        { passive: true, once: true }
      );
    });
  }


  /* --------------------------------------------------------------------------
     #2 Mobile Slide Drawer Navigation (<= 768px)
     -------------------------------------------------------------------------- */
  function initMobileNavDrawer() {
    const headerInner = document.querySelector(".site-header .header-inner");
    const siteNav = document.querySelector(".site-header .site-nav");
    if (!headerInner || !siteNav) return;

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "mobile-nav-toggle";
    toggleBtn.setAttribute("aria-label", "メニューを開く");
    toggleBtn.setAttribute("aria-expanded", "false");
    toggleBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`;
    headerInner.appendChild(toggleBtn);

    const backdrop = document.createElement("div");
    backdrop.className = "mobile-drawer-backdrop";
    backdrop.hidden = true;

    const drawer = document.createElement("aside");
    drawer.className = "mobile-drawer";
    drawer.setAttribute("aria-label", "モバイルナビゲーション");
    drawer.setAttribute("aria-hidden", "true");
    drawer.inert = true;

    const linksHtml = Array.from(siteNav.querySelectorAll("a"))
      .map((a) => {
        const href = a.getAttribute("href") || "#";
        const label = a.textContent || "";
        const isCurrent = a.classList.contains("is-current");
        return `<a href="${escapeHtml(href)}" class="mobile-drawer-link${isCurrent ? " is-current" : ""}"${isCurrent ? ' aria-current="page"' : ""}><span>${escapeHtml(label)}</span><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></a>`;
      })
      .join("");

    drawer.innerHTML = `
      <div class="mobile-drawer-head">
        <span class="mobile-drawer-title">Navigation</span>
        <button type="button" class="mobile-drawer-close" aria-label="メニューを閉じる">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
        </button>
      </div>
      <nav class="mobile-drawer-nav">${linksHtml}</nav>
      <div class="mobile-drawer-foot">
        <button type="button" class="mobile-drawer-cmd-btn" data-open-cmd>
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <span>サイト内を横断検索</span>
        </button>
      </div>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    const closeBtn = drawer.querySelector(".mobile-drawer-close");
    const cmdBtn = drawer.querySelector("[data-open-cmd]");

    function openDrawer() {
      backdrop.hidden = false;
      drawer.inert = false;
      requestAnimationFrame(() => {
        backdrop.classList.add("is-open");
        drawer.classList.add("is-open");
      });
      drawer.setAttribute("aria-hidden", "false");
      toggleBtn.setAttribute("aria-expanded", "true");
      document.body.classList.add("is-drawer-open");
    }

    function closeDrawer() {
      backdrop.classList.remove("is-open");
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      drawer.inert = true;
      toggleBtn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("is-drawer-open");
      setTimeout(() => {
        if (!drawer.classList.contains("is-open")) backdrop.hidden = true;
      }, 240);
    }

    toggleBtn.addEventListener("click", () => {
      if (drawer.classList.contains("is-open")) closeDrawer();
      else openDrawer();
    });
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    backdrop.addEventListener("click", closeDrawer);
    if (cmdBtn) {
      cmdBtn.addEventListener("click", () => {
        closeDrawer();
        window.dispatchEvent(new Event("sonido:open-cmd"));
      });
    }
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !drawer.classList.contains("is-open")) return;
      if (document.querySelector(".cmd-palette-overlay:not([hidden])")) return;
      e.stopImmediatePropagation();
      closeDrawer();
    });
  }

  /* --------------------------------------------------------------------------
     #3 Command Palette (Ctrl+K / Cmd+K) Cross-Site Search & Jump
     -------------------------------------------------------------------------- */
  function initCommandPalette() {
    const items = [
      { type: "Page", title: "Home", sub: "トップページ", href: "./index.html" },
      { type: "Page", title: "Works", sub: "GitHub 制作物・リポジトリ一覧", href: "./works.html" },
      { type: "Page", title: "Note", sub: "Note 記事アーカイブ", href: "./notes.html" },
      { type: "Page", title: "Films", sub: "Letterboxd 映画視聴ログ", href: "./films.html" },
      { type: "Page", title: "Music", sub: "Spotify / YouTube プレイリスト", href: "./music.html" },
      { type: "Page", title: "Movie", sub: "YouTube (@sonido333) 動画アーカイブ", href: "./movie.html" },
      { type: "Page", title: "Gallery", sub: "スクリーンショット & 3D ビュー", href: "./gallery.html" },
      { type: "Page", title: "World", sub: "リキッドガラスリングのワールド鑑賞", href: "./world.html" },
      { type: "Page", title: "Links", sub: "SNS・外部プラットフォーム一覧", href: "./links.html" },
      { type: "Page", title: "About — Profile", sub: "プロフィール・Favorites・使用機材 (Environment)", href: "./about.html" },
      { type: "Page", title: "About — FinalFantasy XIV", sub: "FF14 キャラクター · Sonido Noob · Elemental / Kujata · 黒魔道士", href: "./about.html#ff14" },
      { type: "Page", title: "About — VRChat", sub: "VRChat プロフィール · sonido3 · 真央 しなの ルルネ りりか にゃもあ さなしろ ムルル", href: "./about.html#vrchat" },
      { type: "Page", title: "Contact", sub: "お問い合わせ・ミニゲーム", href: "./contact.html" },
    ];

    (data.allWorks || data.works || []).forEach((w) => {
      items.push({
        type: "Work",
        title: w.title || w.name || "Untitled",
        sub: [w.stack || w.language, w.description].filter(Boolean).join(" · "),
        href: w.url || "./works.html",
        external: Boolean(w.url),
      });
    });

    (data.notes || []).forEach((n) => {
      const slugMatch = String(n.url || "").match(/\/n\/([a-zA-Z0-9_-]+)/);
      const slugVal = n.slug || (slugMatch ? slugMatch[1] : "");
      const slug = slugVal ? `?note=${encodeURIComponent(slugVal)}` : "";
      items.push({
        type: "Note",
        title: n.title || "Note",
        sub: [n.date, (n.tags || []).join(" ")].filter(Boolean).join(" · "),
        href: `./notes.html${slug}`,
      });
    });

    (data.films || []).forEach((f) => {
      items.push({
        type: "Film",
        title: f.title || "Film",
        sub: [f.rating ? `★${f.rating}` : "", f.year, f.watchedDate].filter(Boolean).join(" · "),
        href: f.url || "./films.html",
        external: Boolean(f.url),
      });
    });

    (data.movies || []).forEach((m) => {
      items.push({
        type: "Movie",
        title: m.title || "Movie",
        sub: [m.category, m.publishedAt].filter(Boolean).join(" · "),
        href: `./movie.html?v=${encodeURIComponent(m.id)}`,
      });
    });

    (data.worlds || []).forEach((w) => {
      items.push({
        type: "World",
        title: w.title || "World",
        sub: w.caption || "VRChat World",
        href: "./world.html",
      });
    });

    const overlay = document.createElement("div");
    overlay.className = "cmd-palette-overlay";
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="cmd-palette-dialog" role="dialog" aria-modal="true" aria-label="サイト内クイック検索">
        <div class="cmd-palette-input-row">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="search" id="cmd-palette-input" name="cmd-palette-search" class="cmd-palette-input" placeholder="ページ・Works・Note・映画・Movie・World を検索..." autocomplete="off" spellcheck="false" />
          <kbd class="cmd-esc-hint">ESC</kbd>
        </div>
        <div class="cmd-palette-list" role="listbox"></div>
        <div class="cmd-palette-foot">
          <span>↑↓ で選択 · Enter で開く</span>
          <span class="cmd-palette-count"></span>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const inputEl = overlay.querySelector(".cmd-palette-input");
    const listEl = overlay.querySelector(".cmd-palette-list");
    const countEl = overlay.querySelector(".cmd-palette-count");
    let filtered = items.slice(0, 12);
    let activeIdx = 0;

    function renderResults() {
      if (countEl) countEl.textContent = `${filtered.length} 件`;
      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="cmd-palette-empty">一致する項目が見つかりませんでした。</div>`;
        return;
      }
      listEl.innerHTML = filtered
        .map(
          (item, i) => `
          <button type="button" class="cmd-palette-item${i === activeIdx ? " is-active" : ""}" role="option" aria-selected="${i === activeIdx ? "true" : "false"}" data-cmd-idx="${i}">
            <span class="cmd-palette-badge">${escapeHtml(item.type)}</span>
            <span class="cmd-palette-text">
              <span class="cmd-palette-title">${escapeHtml(item.title)}</span>
              ${item.sub ? `<span class="cmd-palette-sub">${escapeHtml(item.sub)}</span>` : ""}
            </span>
          </button>
        `
        )
        .join("");
    }

    let deferredInstallPrompt = null;
    const installItem = {
      type: "App",
      title: "アプリとしてインストール（PWA）",
      sub: "ホーム画面やデスクトップからアプリのように開けます",
      action: async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice.catch(() => {});
        deferredInstallPrompt = null;
        const idx = items.indexOf(installItem);
        if (idx >= 0) items.splice(idx, 1);
      },
    };
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (!items.includes(installItem)) {
        items.unshift(installItem);
      }
    });
    window.addEventListener("appinstalled", () => {
      deferredInstallPrompt = null;
      const idx = items.indexOf(installItem);
      if (idx >= 0) items.splice(idx, 1);
    });

    function executeItem(item) {
      if (!item) return;
      closePalette();
      if (typeof item.action === "function") {
        item.action();
        return;
      }
      if (item.external) {
        window.open(item.href, "_blank", "noopener,noreferrer");
      } else {
        window.location.href = item.href;
      }
    }

    function openPalette() {
      overlay.hidden = false;
      requestAnimationFrame(() => overlay.classList.add("is-open"));
      inputEl.value = "";
      filtered = items.slice(0, 12);
      activeIdx = 0;
      renderResults();
      setTimeout(() => inputEl.focus(), 10);
    }

    function closePalette() {
      overlay.classList.remove("is-open");
      setTimeout(() => {
        if (!overlay.classList.contains("is-open")) overlay.hidden = true;
      }, 160);
    }

    inputEl.addEventListener("input", () => {
      const tokens = normalizeSearchText(inputEl.value).trim().split(/\s+/).filter(Boolean);
      if (tokens.length === 0) {
        filtered = items.slice(0, 12);
      } else {
        filtered = items
          .filter((it) => {
            const hay = normalizeSearchText(`${it.title} ${it.sub} ${it.type}`);
            return tokens.every((t) => hay.includes(t));
          })
          .slice(0, 20);
      }
      activeIdx = 0;
      renderResults();
    });

    listEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cmd-idx]");
      if (!btn) return;
      const idx = Number(btn.dataset.cmdIdx);
      executeItem(filtered[idx]);
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closePalette();
    });

    window.addEventListener("sonido:open-cmd", openPalette);

    // #2 OpenSearch (?q=...) auto-open Command Palette on home page
    const isHomePage = /(?:^|\/)(?:index\.html)?$/.test(window.location.pathname);
    if (isHomePage) {
      const initQ = (new URLSearchParams(window.location.search).get("q") || "").trim();
      if (initQ) {
        openPalette();
        inputEl.value = initQ;
        inputEl.dispatchEvent(new Event("input"));
      }
    }

    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (overlay.hidden) openPalette();
        else closePalette();
        return;
      }
      if (overlay.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        closePalette();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filtered.length > 0) {
          activeIdx = (activeIdx + 1) % filtered.length;
          renderResults();
          const activeEl = listEl.querySelector(".cmd-palette-item.is-active");
          if (activeEl) activeEl.scrollIntoView({ block: "nearest" });
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filtered.length > 0) {
          activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
          renderResults();
          const activeEl = listEl.querySelector(".cmd-palette-item.is-active");
          if (activeEl) activeEl.scrollIntoView({ block: "nearest" });
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        executeItem(filtered[activeIdx]);
      }
    });
  }

  /* --------------------------------------------------------------------------
     #9 Unified Image Load Error Fallback with Retry
     -------------------------------------------------------------------------- */
  function initImageErrorFallback() {
    const SHIMMER_SEL =
      ".gallery-card img, .film-poster, .movie-card-thumb, .note-thumb, .note-card-thumb";

    const markImageState = (img) => {
      if (!img || img.tagName !== "IMG" || !img.matches(SHIMMER_SEL)) return;
      const host = img.parentElement;
      if (img.complete && img.naturalWidth > 0) {
        img.classList.remove("is-img-loading");
        img.classList.add("is-img-loaded");
        if (host) host.classList.remove("is-media-shimmer");
      } else {
        img.classList.add("is-img-loading");
        img.classList.remove("is-img-loaded");
        if (host) host.classList.add("is-media-shimmer");
      }
    };

    document.querySelectorAll(SHIMMER_SEL).forEach(markImageState);

    if (typeof MutationObserver !== "undefined") {
      const observeTargets = document.querySelectorAll(
        ".gallery-grid, .films-grid, .movie-grid, .notes-list, .notes-cards-grid"
      );
      if (observeTargets.length > 0) {
        const mo = new MutationObserver((mutations) => {
          for (const m of mutations) {
            m.addedNodes.forEach((node) => {
              if (!node || node.nodeType !== 1) return;
              if (node.tagName === "IMG") markImageState(node);
              else if (node.querySelectorAll) node.querySelectorAll(SHIMMER_SEL).forEach(markImageState);
            });
          }
        });
        observeTargets.forEach((el) => mo.observe(el, { childList: true, subtree: true }));
      }
    }

    document.addEventListener(
      "load",
      (e) => {
        const img = e.target;
        if (!img || img.tagName !== "IMG") return;
        if (img.matches(SHIMMER_SEL)) {
          img.classList.remove("is-img-loading");
          img.classList.add("is-img-loaded");
          if (img.parentElement) img.parentElement.classList.remove("is-media-shimmer");
        }
        if (img.classList.contains("is-img-broken") || img.dataset.fallbackApplied === "1") {
          img.classList.remove("is-img-broken");
          img.dataset.fallbackApplied = "";
          const host = img.parentElement;
          const existing = host && host.querySelector(".img-error-fallback");
          if (existing) existing.remove();
        }
      },
      true
    );

    document.addEventListener(
      "error",
      (e) => {
        const img = e.target;
        if (!img || img.tagName !== "IMG") return;
        const origSrc = (img.getAttribute("src") || "").trim();
        if (!origSrc || img.classList.contains("brand-icon") || img.dataset.fallbackApplied === "1") {
          return;
        }
        const host = img.parentElement;
        if (!host) return;
        img.dataset.fallbackApplied = "1";
        img.classList.remove("is-img-loading");
        img.classList.add("is-img-broken");
        host.classList.remove("is-media-shimmer");

        if (host.querySelector(".img-error-fallback")) return;
        if (getComputedStyle(host).position === "static") {
          host.style.position = "relative";
        }
        const overlay = document.createElement("div");
        overlay.className = "img-error-fallback";
        overlay.innerHTML = `
          <span class="img-error-label">画像を読み込めませんでした</span>
          <button type="button" class="img-error-retry">再試行</button>
        `;
        const retryBtn = overlay.querySelector(".img-error-retry");
        if (retryBtn) {
          retryBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const currentSrc = (img.getAttribute("src") || origSrc).trim();
            if (!currentSrc) return;
            overlay.remove();
            img.dataset.fallbackApplied = "";
            img.classList.remove("is-img-broken");
            const sep = currentSrc.includes("?") ? "&" : "?";
            img.src = `${currentSrc}${sep}retry=${Date.now()}`;
          });
        }
        host.appendChild(overlay);
      },
      true
    );
  }

  /* --------------------------------------------------------------------------
     #7 + #16 PWA Service Worker Registration, Offline Banner & Update Toast
     -------------------------------------------------------------------------- */
  function initServiceWorker() {
    // Offline status banner
    let offlineBanner = null;
    function syncOfflineBanner() {
      const isOffline = navigator.onLine === false;
      if (isOffline) {
        if (!offlineBanner) {
          offlineBanner = document.createElement("div");
          offlineBanner.className = "offline-status-banner";
          offlineBanner.setAttribute("role", "status");
          offlineBanner.textContent = "オフライン表示中 — キャッシュ済みのコンテンツを表示しています";
          document.body.appendChild(offlineBanner);
        }
        requestAnimationFrame(() => offlineBanner.classList.add("is-visible"));
      } else if (offlineBanner) {
        offlineBanner.classList.remove("is-visible");
      }
    }
    syncOfflineBanner();
    window.addEventListener("online", syncOfflineBanner);
    window.addEventListener("offline", syncOfflineBanner);

    if (
      !("serviceWorker" in navigator) ||
      (window.location.protocol !== "https:" &&
        window.location.hostname !== "127.0.0.1" &&
        window.location.hostname !== "localhost")
    ) {
      return;
    }

    const SW_DISMISS_KEY = "sonido_sw_toast_dismissed";
    function showUpdateToast() {
      try {
        if (sessionStorage.getItem(SW_DISMISS_KEY) === "1") return;
      } catch {
        // Ignore storage errors
      }
      if (document.querySelector(".sw-update-toast")) return;
      const toast = document.createElement("div");
      toast.className = "sw-update-toast";
      toast.setAttribute("role", "status");
      toast.innerHTML = `
        <span>新しいバージョンが利用可能です</span>
        <button type="button" class="sw-update-btn">再読み込み</button>
        <button type="button" class="sw-update-dismiss" aria-label="閉じる">×</button>
      `;
      const reloadBtn = toast.querySelector(".sw-update-btn");
      const dismissBtn = toast.querySelector(".sw-update-dismiss");
      if (reloadBtn) reloadBtn.addEventListener("click", () => window.location.reload());
      if (dismissBtn) {
        dismissBtn.addEventListener("click", () => {
          try {
            sessionStorage.setItem(SW_DISMISS_KEY, "1");
          } catch {
            // Ignore storage errors
          }
          toast.remove();
        });
      }
      document.body.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add("is-visible"));
    }

    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .then((reg) => {
          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                showUpdateToast();
              }
            });
          });
        })
        .catch(() => {});
    });
  }

  /* --------------------------------------------------------------------------
     #23 Magnetic Hover Micro-interaction on Hero Hairline & Primary CTAs
     -------------------------------------------------------------------------- */
  function initMagneticElements() {
    if (
      prefersReducedMotion() ||
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return;
    }
    const targets = document.querySelectorAll(
      ".hero-scroll-hairline, .button-primary, .page-head-actions .button-secondary"
    );
    targets.forEach((el) => {
      let rafId = null;
      let tx = 0;
      let ty = 0;
      el.classList.add("is-magnetic");

      el.addEventListener(
        "pointermove",
        (e) => {
          const rect = el.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
          const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
          const strength = el.classList.contains("hero-scroll-hairline") ? 6 : 4;
          tx = nx * strength;
          ty = ny * strength;
          if (rafId !== null) return;
          rafId = requestAnimationFrame(() => {
            rafId = null;
            el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
          });
        },
        { passive: true }
      );

      el.addEventListener("pointerleave", () => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        el.style.transform = "";
      });
    });
  }

  function initCloudflareAnalytics() {
    const token =
      data.site && typeof data.site.cloudflareAnalyticsToken === "string"
        ? data.site.cloudflareAnalyticsToken.trim()
        : "";
    if (!token) return;
    const host = window.location.hostname;
    if (
      window.location.protocol !== "https:" ||
      host === "localhost" ||
      host === "127.0.0.1"
    ) {
      return;
    }
    if (document.querySelector('script[src*="cloudflareinsights.com/beacon.min.js"]')) {
      return;
    }
    const script = document.createElement("script");
    script.type = "module";
    script.src = "https://static.cloudflareinsights.com/beacon.min.js";
    script.setAttribute("data-cf-beacon", JSON.stringify({ token }));
    document.head.appendChild(script);
  }

  function initNotFoundActions() {
    const randomBtn = document.getElementById("notfound-random-btn");
    const cmdBtn = document.getElementById("notfound-cmd-btn");
    const worldBg = document.getElementById("notfound-world-bg");
    const triviaEl = document.getElementById("notfound-trivia");
    const suggestEl = document.getElementById("notfound-suggest");
    if (suggestEl) {
      const ROUTES = [
        { slug: "works", label: "Works", href: "./works.html" },
        { slug: "notes", label: "Note", href: "./notes.html" },
        { slug: "films", label: "Films", href: "./films.html" },
        { slug: "music", label: "Music", href: "./music.html" },
        { slug: "movie", label: "Movie", href: "./movie.html" },
        { slug: "gallery", label: "Gallery", href: "./gallery.html" },
        { slug: "world", label: "World", href: "./world.html" },
        { slug: "links", label: "Links", href: "./links.html" },
        { slug: "about", label: "About", href: "./about.html" },
        { slug: "contact", label: "Contact", href: "./contact.html" },
      ];
      const seg = (window.location.pathname.split("/").filter(Boolean).pop() || "")
        .replace(/\.html?$/i, "")
        .toLowerCase();
      if (seg && seg !== "404" && seg !== "acuerdo") {
        const lev = (a, b) => {
          const dp = Array.from({ length: a.length + 1 }, (_, i) => i);
          for (let j = 1; j <= b.length; j += 1) {
            let prev = dp[0];
            dp[0] = j;
            for (let i = 1; i <= a.length; i += 1) {
              const tmp = dp[i];
              dp[i] =
                a[i - 1] === b[j - 1]
                  ? prev
                  : 1 + Math.min(prev, dp[i], dp[i - 1]);
              prev = tmp;
            }
          }
          return dp[a.length];
        };
        let best = null;
        let bestDist = Infinity;
        for (const r of ROUTES) {
          const d = r.slug.includes(seg) || seg.includes(r.slug) ? 0.5 : lev(seg, r.slug);
          if (d < bestDist) {
            bestDist = d;
            best = r;
          }
        }
        if (best && bestDist <= 3) {
          suggestEl.innerHTML = `もしかして <a href="${best.href}" class="notfound-suggest-link">${best.label}</a> をお探しですか？`;
          suggestEl.hidden = false;
        }
      }
    }
    if (worldBg && Array.isArray(data.worlds) && data.worlds.length > 0) {
      const picked = data.worlds[Math.floor(Math.random() * data.worlds.length)];
      if (picked && picked.image) {
        worldBg.style.backgroundImage = `url("${encodeURI(picked.image)}")`;
        worldBg.classList.add("is-ready");
      }
      if (triviaEl) {
        const totalItems =
          (data.allWorks || data.works || []).length +
          (data.notes || []).length +
          (data.films || []).length +
          (data.movies || []).length +
          (data.screenshots || []).length +
          (data.photos || []).length +
          (data.art || []).length +
          (data.worlds || []).length;
        triviaEl.textContent = `Archive · 現在 ${totalItems} 件の記録を収蔵中（背景: World ${picked.title || ""}）`;
        triviaEl.hidden = false;
      }
    }
    if (randomBtn) {
      const targets = [
        "./works.html",
        "./notes.html",
        "./films.html",
        "./music.html",
        "./movie.html",
        "./gallery.html",
        "./world.html",
        "./links.html",
        "./about.html",
        "./contact.html",
      ];
      randomBtn.addEventListener("click", () => {
        const dest = targets[Math.floor(Math.random() * targets.length)];
        window.location.href = dest;
      });
    }
    const backBtn = document.getElementById("notfound-back-btn");
    if (backBtn && window.history.length > 1) {
      backBtn.hidden = false;
      backBtn.addEventListener("click", () => {
        window.history.back();
      });
    }
    if (cmdBtn) {
      cmdBtn.addEventListener("click", () => {
        window.dispatchEvent(new Event("sonido:open-cmd"));
      });
    }
  }

  // #14 Fail-safe when external GSAP CDN is unavailable
  function initGsapFallback() {
    window.addEventListener("load", () => {
      if (typeof window.gsap === "undefined") {
        document.querySelectorAll("[data-reveal]").forEach((el) => {
          el.style.opacity = "1";
          el.style.transform = "none";
          el.style.filter = "none";
        });
      }
    });
  }

  renderCoreChrome();
  initGsapFallback();
  initHeaderScroll();
  initMobileNavDrawer();
  initCommandPalette();

  /* --------------------------------------------------------------------------
     Floating Scroll-to-Top Button with Circular Progress Ring
     -------------------------------------------------------------------------- */
  if (!document.body.classList.contains("world-page") && document.querySelector("main")) {
    const RING_R = 18;
    const RING_CIRC = 2 * Math.PI * RING_R;
    const topBtn = document.createElement("button");
    topBtn.type = "button";
    topBtn.className = "scroll-top-fab";
    topBtn.setAttribute("aria-label", "ページ上部へ戻る");
    topBtn.title = "ページ上部へ戻る";
    topBtn.innerHTML = `
      <svg class="scroll-top-ring" viewBox="0 0 40 40" aria-hidden="true">
        <circle class="scroll-top-ring-track" cx="20" cy="20" r="${RING_R}" />
        <circle class="scroll-top-ring-fill" cx="20" cy="20" r="${RING_R}" stroke-dasharray="${RING_CIRC.toFixed(2)}" stroke-dashoffset="${RING_CIRC.toFixed(2)}" />
      </svg>
      <svg class="scroll-top-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>
    `;
    document.body.appendChild(topBtn);
    const ringFill = topBtn.querySelector(".scroll-top-ring-fill");

    let scrollTopTicking = false;
    const syncScrollTopVisibility = () => {
      scrollTopTicking = false;
      const y = window.scrollY;
      topBtn.classList.toggle("is-visible", y > 420);
      if (ringFill) {
        const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.max(0, Math.min(1, y / docH));
        ringFill.style.strokeDashoffset = (RING_CIRC * (1 - pct)).toFixed(2);
      }
    };
    window.addEventListener(
      "scroll",
      () => {
        if (scrollTopTicking) return;
        scrollTopTicking = true;
        window.requestAnimationFrame(syncScrollTopVisibility);
      },
      { passive: true }
    );
    syncScrollTopVisibility();
    topBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });
  }
  initNotFoundActions();
  initImageErrorFallback();
  initScrollReveal();
  initCardSpotlights();
  initMagneticElements();
  initBackToTop();
  initNavPrefetch();
  initServiceWorker();
  initCloudflareAnalytics();
})();
