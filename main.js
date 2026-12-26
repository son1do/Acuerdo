(function () {
  "use strict";

  const data = window.SONIDO_DATA;
  if (!data) return;

  const ICONS = {
    x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 4l16 16" />
      <path d="M20 4 4 20" />
    </svg>`,
    github: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>`,
    note: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </svg>`,
    arrowUpRight: `<svg class="platform-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M7 17 17 7" />
      <path d="M7 7h10v10" />
    </svg>`,
    noteArrow: `<svg class="note-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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

  /* --------------------------------------------------------------------------
     Render Site Content
     -------------------------------------------------------------------------- */
  function renderSite() {
    const { site, platforms, notes } = data;

    document.title = site.name;
    const brandEl = document.getElementById("brand-name");
    const heroTitleEl = document.getElementById("hero-title");
    const heroSubtitleEl = document.getElementById("hero-subtitle");
    const aboutTextEl = document.getElementById("about-text");
    const footerCopyEl = document.getElementById("footer-copy");

    if (brandEl) brandEl.textContent = site.name;
    if (heroTitleEl) heroTitleEl.textContent = site.name;
    if (heroSubtitleEl) heroSubtitleEl.textContent = site.subtitle;
    if (aboutTextEl) aboutTextEl.textContent = site.about;
    if (footerCopyEl) footerCopyEl.textContent = site.copyright;

    // Platform cards
    const platformGrid = document.getElementById("platform-grid");
    if (platformGrid) {
      platformGrid.innerHTML = platforms
        .map((p) => {
          const icon = ICONS[p.id] || ICONS.note;
          return `
            <a class="platform-card" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
              <div class="platform-card-top">
                <span class="platform-icon-wrap">${icon}</span>
                ${ICONS.arrowUpRight}
              </div>
              <div>
                <h2 class="platform-name">${escapeHtml(p.name)}</h2>
                <p class="platform-handle">${escapeHtml(p.handle)}</p>
                <p class="platform-desc">${escapeHtml(p.description)}</p>
              </div>
            </a>
          `;
        })
        .join("");
    }

    // Note profile button link
    const notePlatform = platforms.find((p) => p.id === "note");
    const noteProfileLink = document.getElementById("note-profile-link");
    if (noteProfileLink && notePlatform) {
      noteProfileLink.href = notePlatform.url;
    }

    // About quick links
    const aboutLinks = document.getElementById("about-links");
    if (aboutLinks) {
      aboutLinks.innerHTML = platforms
        .map(
          (p) => `
            <a class="about-link-item" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
              <span class="about-link-label">${escapeHtml(p.name)}</span>
              <span class="about-link-handle">${escapeHtml(p.handle)}</span>
            </a>
          `
        )
        .join("");
    }

    // Footer links
    const footerLinks = document.getElementById("footer-links");
    if (footerLinks) {
      footerLinks.innerHTML = platforms
        .map(
          (p) => `
            <a class="footer-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
              ${escapeHtml(p.name)}
            </a>
          `
        )
        .join("");
    }

    // Notes list + live search
    const notesList = document.getElementById("notes-list");
    const notesCount = document.getElementById("notes-count");
    const notesEmpty = document.getElementById("notes-empty");
    const searchInput = document.getElementById("note-search");

    function renderNotes(query) {
      if (!notesList) return;
      const q = (query || "").trim().toLowerCase();
      const filtered = q
        ? notes.filter(
            (n) =>
              n.title.toLowerCase().includes(q) ||
              (n.summary && n.summary.toLowerCase().includes(q)) ||
              (n.date && n.date.toLowerCase().includes(q))
          )
        : notes;

      if (notesCount) {
        notesCount.textContent = `${filtered.length} / ${notes.length} 件`;
      }

      if (notesEmpty) {
        notesEmpty.hidden = filtered.length > 0;
      }

      notesList.innerHTML = filtered
        .map(
          (item) => `
            <li class="note-item">
              <a class="note-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
                <time class="note-date">${escapeHtml(item.date)}</time>
                <div class="note-content">
                  <h3 class="note-title">${escapeHtml(item.title)}</h3>
                  <p class="note-summary">${escapeHtml(item.summary)}</p>
                </div>
                ${ICONS.noteArrow}
              </a>
            </li>
          `
        )
        .join("");
    }

    renderNotes("");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        renderNotes(e.target.value);
      });
    }
  }

  /* --------------------------------------------------------------------------
     Scrolled Header Separation
     -------------------------------------------------------------------------- */
  function initHeaderScroll() {
    const header = document.getElementById("site-header");
    if (!header) return;

    const update = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 24);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  /* --------------------------------------------------------------------------
     Dynamic Atmospheric Mesh Gradient Canvas
     -------------------------------------------------------------------------- */
  function initAmbientCanvas() {
    const canvas = document.getElementById("ambient-canvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const pointer = {
      x: 0.5,
      y: 0.4,
      targetX: 0.5,
      targetY: 0.4,
    };

    // Orbs using DESIGN.md palette: Deep Blue (#1E3A8A), Vivid Purple (#7E22CE), Soft Pink (#DB2777)
    const orbs = [
      {
        color: [30, 58, 138],
        alpha: 0.92,
        baseX: 0.18,
        baseY: 0.22,
        radius: 0.58,
        speedX: 0.00022,
        speedY: 0.00018,
        ampX: 0.14,
        ampY: 0.12,
        phase: 0.4,
      },
      {
        color: [126, 34, 206],
        alpha: 0.82,
        baseX: 0.8,
        baseY: 0.28,
        radius: 0.54,
        speedX: 0.00019,
        speedY: 0.00025,
        ampX: 0.15,
        ampY: 0.14,
        phase: 2.1,
      },
      {
        color: [219, 39, 119],
        alpha: 0.72,
        baseX: 0.62,
        baseY: 0.82,
        radius: 0.52,
        speedX: 0.00024,
        speedY: 0.00016,
        ampX: 0.16,
        ampY: 0.12,
        phase: 4.0,
      },
      {
        color: [56, 108, 226],
        alpha: 0.55,
        baseX: 0.28,
        baseY: 0.78,
        radius: 0.46,
        speedX: 0.00015,
        speedY: 0.00021,
        ampX: 0.12,
        ampY: 0.13,
        phase: 5.2,
      },
    ];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame(time) {
      // Base canvas surface (#0b1326)
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#0b1326";
      ctx.fillRect(0, 0, width, height);

      // Smooth pointer interpolation
      pointer.x += (pointer.targetX - pointer.x) * 0.04;
      pointer.y += (pointer.targetY - pointer.y) * 0.04;

      const maxDim = Math.max(width, height);
      ctx.globalCompositeOperation = "screen";

      for (const orb of orbs) {
        const ox =
          (orb.baseX + Math.sin(time * orb.speedX + orb.phase) * orb.ampX) * width;
        const oy =
          (orb.baseY + Math.cos(time * orb.speedY + orb.phase * 1.3) * orb.ampY) * height;
        const r = orb.radius * maxDim;

        const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
        const [cr, cg, cb] = orb.color;
        grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${orb.alpha})`);
        grad.addColorStop(0.5, `rgba(${cr}, ${cg}, ${cb}, ${orb.alpha * 0.42})`);
        grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // Subtle interactive cursor glow
      const px = pointer.x * width;
      const py = pointer.y * height;
      const pr = 0.34 * maxDim;
      const pGrad = ctx.createRadialGradient(px, py, 0, px, py, pr);
      pGrad.addColorStop(0, "rgba(173, 201, 235, 0.24)");
      pGrad.addColorStop(0.45, "rgba(219, 39, 119, 0.12)");
      pGrad.addColorStop(1, "rgba(11, 19, 38, 0)");
      ctx.fillStyle = pGrad;
      ctx.fillRect(0, 0, width, height);
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });

    if (reducedMotion) {
      drawFrame(0);
      return;
    }

    window.addEventListener(
      "pointermove",
      (e) => {
        pointer.targetX = e.clientX / Math.max(window.innerWidth, 1);
        pointer.targetY = e.clientY / Math.max(window.innerHeight, 1);
      },
      { passive: true }
    );

    function loop(now) {
      drawFrame(now);
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  renderSite();
  initHeaderScroll();
  initAmbientCanvas();
})();
