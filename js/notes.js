(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;
  const {
    data,
    escapeHtml,
    copyTextWithFallback,
    normalizeSearchText,
    syncQueryParams,
  } = S;

  const {
    platforms = [],
    notes = [],
  } = data;

  // Note profile CTA
  const notePlatform = platforms.find((p) => p.id === "note");
  const noteProfileLink = document.getElementById("note-profile-link");
  if (noteProfileLink && notePlatform) {
    noteProfileLink.href = notePlatform.url;
  }

  const pageTitle = document.body ? document.body.getAttribute("data-page-title") : "";
  const notesList = document.getElementById("notes-list");
  const notesCount = document.getElementById("notes-count");
  const notesEmpty = document.getElementById("notes-empty");
  const searchInput = document.getElementById("note-search");
  const detailPanel = document.getElementById("note-detail");
  const detailDate = document.getElementById("detail-date");
  const detailNewBadge = document.getElementById("detail-new-badge");
  const detailReadTime = document.getElementById("detail-read-time");
  const detailTitle = document.getElementById("detail-title");
  const detailTagsEl = document.getElementById("detail-tags");
  const detailSummary = document.getElementById("detail-summary");
  const detailUrl = document.getElementById("detail-url");
  const detailCopyUrl = document.getElementById("detail-copy-url");
  const detailCoverWrap = document.getElementById("detail-cover-wrap");
  const detailCoverImg = document.getElementById("detail-cover");
  const detailPager = document.getElementById("detail-pager");
  const detailPrevBtn = document.getElementById("detail-prev");
  const detailNextBtn = document.getElementById("detail-next");
  const detailPagerPos = document.getElementById("detail-pager-pos");
  const notesSortSelect = document.getElementById("notes-sort");
  const notesYearWrap = document.getElementById("notes-year-wrap");
  const notesYearSelect = document.getElementById("notes-year");
  const notesTagsBar = document.getElementById("notes-tags");
  const notesViewBtns = document.querySelectorAll("[data-notes-view]");
  const notesListDetail = document.getElementById("notes-list-detail");
  const notesCardsGrid = document.getElementById("notes-cards");
  const notesCardsEmpty = document.getElementById("notes-cards-empty");
  const isDedicatedNotesPage = pageTitle === "Note";
  const NOTES_VIEW_STORAGE_KEY = "sonido_notes_view_v1";
  let activeNoteUrl = "";

  const NOTE_TAG_RULES = [
    { tag: "Windows", re: /windows|win32|スクショ|画面録画/i },
    { tag: "SNS", re: /sns|tweetdeck|マルチカラム|bluesky|mastodon|misskey/i },
    { tag: "Spotify", re: /spotify|音楽|ミニプレイヤー/i },
    { tag: "AI", re: /\bai\b|gemini|背景透過/i },
    { tag: "ゲーム", re: /ゲーム|vrchat|ff14/i },
    { tag: "個人開発", re: /自作|作りました|アプリ|開発/i },
  ];

  function extractNoteTags(item) {
    if (Array.isArray(item.tags) && item.tags.length > 0) {
      return item.tags
        .map((t) => String(t || "").replace(/^#/, "").trim())
        .filter(Boolean);
    }
    const text = `${item.title || ""} ${item.summary || ""}`;
    const matched = [];
    NOTE_TAG_RULES.forEach((rule) => {
      if (rule.re.test(text)) matched.push(rule.tag);
    });
    return matched.length > 0 ? matched.slice(0, 4) : ["記事"];
  }

  function getNoteSlug(url) {
    const m = String(url || "").match(/\/n\/([a-zA-Z0-9_-]+)/);
    return m ? m[1] : "";
  }

  function isRecentNoteDate(dateStr) {
    const m = String(dateStr || "").match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
    if (!m) return false;
    const pubMs = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const diffDays = (Date.now() - pubMs) / (1000 * 60 * 60 * 24);
    return diffDays >= -1 && diffDays <= 14;
  }

  const indexedNotes = notes.map((item, idx) => {
    const tags = extractNoteTags(item);
    return {
      ...item,
      _id: idx,
      _slug: getNoteSlug(item.url),
      _tags: tags,
      _isNew: isRecentNoteDate(item.date),
      _searchHaystack: normalizeSearchText(
        `${item.title || ""} ${item.summary || ""} ${item.date || ""} ${tags.join(" ")}`
      ),
    };
  });

  let filteredNotes = [...indexedNotes];
  let selectedId = indexedNotes.length > 0 ? indexedNotes[0]._id : -1;
  let activeTokens = [];
  let currentNoteSort = "newest";
  let currentNoteYear = "all";
  let currentNoteTag = "all";
  let currentNoteView = "list";
  let lastRenderedDetailId = -1;

  function syncNotesPageQuery() {
    if (!isDedicatedNotesPage) return;
    const activeItem = filteredNotes.find((n) => n._id === selectedId);
    const qVal = searchInput ? searchInput.value.trim() : "";
    syncQueryParams({
      q: qVal || null,
      tag: currentNoteTag !== "all" ? currentNoteTag : null,
      year: currentNoteYear !== "all" ? currentNoteYear : null,
      sort: currentNoteSort !== "newest" ? currentNoteSort : null,
      view: currentNoteView === "cards" ? "cards" : null,
      note: activeItem && activeItem._slug && indexedNotes[0] && selectedId !== indexedNotes[0]._id ? activeItem._slug : null,
    });
  }

  function applyNotesViewMode() {
    if (!isDedicatedNotesPage) return;
    const isCards = currentNoteView === "cards";
    notesViewBtns.forEach((btn) => {
      const active = btn.getAttribute("data-notes-view") === currentNoteView;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    if (notesListDetail) notesListDetail.hidden = isCards;
    if (notesCardsGrid) notesCardsGrid.hidden = !isCards || filteredNotes.length === 0;
    if (notesCardsEmpty) notesCardsEmpty.hidden = !isCards || filteredNotes.length > 0;
  }

  function highlightText(raw, tokens) {
    const text = String(raw || "");
    if (!tokens || tokens.length === 0) return escapeHtml(text);

    // Build normalized string with index mapping back to original characters
    const normChars = [];
    const origIndices = [];
    for (let i = 0; i < text.length; i++) {
      const n = normalizeSearchText(text[i]);
      for (let j = 0; j < n.length; j++) {
        normChars.push(n[j]);
        origIndices.push(i);
      }
    }
    const normStr = normChars.join("");
    const marks = new Array(text.length).fill(false);

    for (const token of tokens) {
      if (!token) continue;
      let pos = normStr.indexOf(token);
      while (pos !== -1) {
        const startOrig = origIndices[pos];
        const endOrig = origIndices[pos + token.length - 1];
        for (let k = startOrig; k <= endOrig; k++) marks[k] = true;
        pos = normStr.indexOf(token, pos + 1);
      }
    }

    let out = "";
    let inMark = false;
    for (let i = 0; i < text.length; i++) {
      if (marks[i] && !inMark) {
        out += '<mark class="search-hit">';
        inMark = true;
      } else if (!marks[i] && inMark) {
        out += "</mark>";
        inMark = false;
      }
      out += escapeHtml(text[i]);
    }
    if (inMark) out += "</mark>";
    return out;
  }

  function renderDetail(item) {
    if (!detailPanel) return;
    if (!item) {
      detailPanel.hidden = true;
      activeNoteUrl = "";
      return;
    }
    detailPanel.hidden = false;
    activeNoteUrl = item.url || "";
    if (lastRenderedDetailId !== item._id) {
      lastRenderedDetailId = item._id;
      detailPanel.classList.remove("is-switching");
      void detailPanel.offsetWidth;
      detailPanel.classList.add("is-switching");
    }
    if (detailCoverWrap && detailCoverImg) {
      if (item.thumbnail) {
        detailCoverImg.src = item.thumbnail;
        detailCoverImg.alt = `${item.title} アイキャッチ`;
        detailCoverWrap.style.setProperty("--note-cover", `url("${item.thumbnail.replace(/"/g, '\\"')}")`);
        detailCoverWrap.hidden = false;
      } else {
        detailCoverWrap.hidden = true;
        detailCoverImg.src = "";
      }
    }
    if (detailNewBadge) detailNewBadge.hidden = !item._isNew;
    if (detailDate) detailDate.innerHTML = highlightText(item.date, activeTokens);
    if (detailReadTime) {
      const chars = String(item.summary || "").length + String(item.title || "").length;
      const mins = Math.max(2, Math.round(chars / 45));
      detailReadTime.textContent = `Note 記事 · 読了目安 約 ${mins} 分（抜粋 ${chars} 字）`;
    }
    if (detailTitle) detailTitle.innerHTML = highlightText(item.title, activeTokens);
    if (detailTagsEl) {
      if (item._tags && item._tags.length > 0) {
        detailTagsEl.hidden = false;
        detailTagsEl.innerHTML = item._tags
          .map((t) => {
            const active = currentNoteTag === t;
            return `<button type="button" class="detail-tag-chip${active ? " is-active" : ""}" data-note-tag="${escapeHtml(t)}" aria-pressed="${active ? "true" : "false"}">#${escapeHtml(t)}</button>`;
          })
          .join("");
      } else {
        detailTagsEl.hidden = true;
      }
    }
    if (detailSummary) detailSummary.innerHTML = highlightText(item.summary, activeTokens);
    if (detailUrl) detailUrl.href = item.url;
    if (detailPager && detailPrevBtn && detailNextBtn) {
      const curIdx = filteredNotes.findIndex((n) => n._id === item._id);
      const showPager = filteredNotes.length > 1 && curIdx >= 0;
      detailPager.hidden = !showPager;
      if (showPager) {
        detailPrevBtn.disabled = curIdx <= 0;
        detailNextBtn.disabled = curIdx >= filteredNotes.length - 1;
        if (detailPagerPos) {
          detailPagerPos.textContent = `${curIdx + 1} / ${filteredNotes.length}`;
        }
      }
    }
  }

  function renderNotes(query) {
    if (!notesList) return;
    const tokens = normalizeSearchText(query)
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    activeTokens = tokens;

    filteredNotes = indexedNotes.filter((n) => {
      if (currentNoteTag !== "all" && !(n._tags || []).includes(currentNoteTag)) return false;
      if (currentNoteYear !== "all" && !(n.date || "").startsWith(currentNoteYear)) return false;
      if (tokens.length > 0 && !tokens.every((token) => n._searchHaystack.includes(token))) {
        return false;
      }
      return true;
    });

    filteredNotes.sort((a, b) =>
      currentNoteSort === "oldest"
        ? (a.date || "").localeCompare(b.date || "")
        : (b.date || "").localeCompare(a.date || "")
    );

    if (notesCount) {
      notesCount.textContent = `${filteredNotes.length} / ${indexedNotes.length} 件`;
    }

    if (notesEmpty) {
      notesEmpty.hidden = filteredNotes.length > 0;
    }

    if (filteredNotes.length === 0) {
      selectedId = -1;
    } else if (!filteredNotes.some((item) => item._id === selectedId)) {
      selectedId = filteredNotes[0]._id;
    }

    notesList.innerHTML = filteredNotes
      .map((item) => {
        const isSelected = item._id === selectedId;
        const thumbHtml = item.thumbnail
          ? `<img class="note-row-thumb" src="${escapeHtml(item.thumbnail)}" alt="" loading="lazy" decoding="async" />`
          : "";
        const newHtml = item._isNew ? `<span class="note-new-badge note-new-badge-sm">NEW</span>` : "";
        const estChars = String(item.summary || "").length + String(item.title || "").length;
        const estMins = Math.max(2, Math.round(estChars / 45));
        return `
          <li>
            <button
              type="button"
              class="note-row-btn${isSelected ? " is-selected" : ""}${item.thumbnail ? " has-thumb" : ""}"
              data-note-id="${item._id}"
              role="option"
              aria-selected="${isSelected ? "true" : "false"}"
            >
              ${thumbHtml}
              <div class="note-row-body">
                <div class="note-row-meta">
                  <span class="note-row-date">${highlightText(item.date, activeTokens)}</span>
                  <span class="note-reading-meta">約${estMins}分</span>
                  ${newHtml}
                </div>
                <span class="note-row-title">${highlightText(item.title, activeTokens)}</span>
              </div>
            </button>
          </li>
        `;
      })
      .join("");

    if (notesCardsGrid) {
      notesCardsGrid.innerHTML = filteredNotes
        .map((item) => {
          const thumbHtml = item.thumbnail
            ? `<div class="note-grid-thumb-wrap"><img class="note-grid-thumb" src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async" /></div>`
            : "";
          const newHtml = item._isNew ? `<span class="note-new-badge note-new-badge-sm">NEW</span>` : "";
          const estChars = String(item.summary || "").length + String(item.title || "").length;
          const estMins = Math.max(2, Math.round(estChars / 45));
          const tagsHtml = (item._tags || [])
            .slice(0, 4)
            .map((t) => {
              const active = currentNoteTag === t;
              return `<button type="button" class="detail-tag-chip${active ? " is-active" : ""}" data-note-tag="${escapeHtml(t)}" aria-pressed="${active ? "true" : "false"}">#${escapeHtml(t)}</button>`;
            })
            .join("");
          return `
            <article class="surface-card note-grid-card">
              <a class="note-grid-cover-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
                ${thumbHtml}
              </a>
              <div class="note-grid-body">
                <div class="note-row-meta">
                  <time class="note-row-date">${highlightText(item.date, activeTokens)}</time>
                  <span class="note-reading-meta">約${estMins}分</span>
                  ${newHtml}
                </div>
                <h3 class="note-grid-title">
                  <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${highlightText(item.title, activeTokens)}</a>
                </h3>
                <p class="note-grid-summary">${highlightText(item.summary, activeTokens)}</p>
                <div class="note-grid-footer">
                  <div class="detail-tags">${tagsHtml}</div>
                  <button type="button" class="note-grid-detail-btn" data-open-note-detail="${item._id}">詳細を見る →</button>
                </div>
              </div>
            </article>
          `;
        })
        .join("");
    }

    const activeItem =
      filteredNotes.find((item) => item._id === selectedId) || null;
    renderDetail(activeItem);
    applyNotesViewMode();
  }

  if (detailCopyUrl) {
    detailCopyUrl.addEventListener("click", async () => {
      if (!activeNoteUrl) return;
      try {
        await copyTextWithFallback(activeNoteUrl);
        const span = detailCopyUrl.querySelector("span");
        detailCopyUrl.classList.add("is-copied");
        if (span) span.textContent = "コピーしました";
        setTimeout(() => {
          detailCopyUrl.classList.remove("is-copied");
          if (span) span.textContent = "リンクをコピー";
        }, 1500);
      } catch {
        // Clipboard copy unavailable
      }
    });
  }

  if (notesList) {
    notesList.addEventListener("click", (e) => {
      const btn = e.target.closest(".note-row-btn");
      if (!btn) return;
      const parsedId = Number(btn.getAttribute("data-note-id"));
      if (Number.isNaN(parsedId)) return;
      selectedId = parsedId;
      renderNotes(searchInput ? searchInput.value : "");
      syncNotesPageQuery();
      if (
        detailPanel &&
        window.matchMedia("(max-width: 720px)").matches
      ) {
        detailPanel.scrollIntoView({
          behavior: S.prefersReducedMotion() ? "auto" : "smooth",
          block: "nearest",
        });
      }
    });

    // #12 Keyboard Up/Down navigation for Note list
    notesList.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      if (filteredNotes.length === 0) return;
      e.preventDefault();
      const curIdx = filteredNotes.findIndex((item) => item._id === selectedId);
      const delta = e.key === "ArrowDown" ? 1 : -1;
      const nextIdx =
        curIdx < 0
          ? 0
          : (curIdx + delta + filteredNotes.length) % filteredNotes.length;
      selectedId = filteredNotes[nextIdx]._id;
      renderNotes(searchInput ? searchInput.value : "");
      const nextBtn = notesList.querySelector(`[data-note-id="${selectedId}"]`);
      if (nextBtn) nextBtn.focus();
    });
  }

  if (detailPrevBtn) {
    detailPrevBtn.addEventListener("click", () => {
      const curIdx = filteredNotes.findIndex((n) => n._id === selectedId);
      if (curIdx > 0) {
        selectedId = filteredNotes[curIdx - 1]._id;
        renderNotes(searchInput ? searchInput.value : "");
        syncNotesPageQuery();
      }
    });
  }
  if (detailNextBtn) {
    detailNextBtn.addEventListener("click", () => {
      const curIdx = filteredNotes.findIndex((n) => n._id === selectedId);
      if (curIdx >= 0 && curIdx < filteredNotes.length - 1) {
        selectedId = filteredNotes[curIdx + 1]._id;
        renderNotes(searchInput ? searchInput.value : "");
        syncNotesPageQuery();
      }
    });
  }

  let renderTagBar = null;

  function selectNoteTag(nextTag) {
    currentNoteTag = currentNoteTag === nextTag && nextTag !== "all" ? "all" : nextTag;
    if (renderTagBar) renderTagBar();
    renderNotes(searchInput ? searchInput.value : "");
    syncNotesPageQuery();
  }

  if (detailTagsEl) {
    detailTagsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-note-tag]");
      if (!btn) return;
      const tag = btn.getAttribute("data-note-tag");
      if (tag) selectNoteTag(tag);
    });
  }

  if (notesCardsGrid) {
    notesCardsGrid.addEventListener("click", (e) => {
      const tagBtn = e.target.closest("[data-note-tag]");
      if (tagBtn) {
        const tag = tagBtn.getAttribute("data-note-tag");
        if (tag) selectNoteTag(tag);
        return;
      }
      const btn = e.target.closest("[data-open-note-detail]");
      if (!btn) return;
      const id = Number(btn.getAttribute("data-open-note-detail"));
      if (Number.isNaN(id)) return;
      selectedId = id;
      currentNoteView = "list";
      try {
        sessionStorage.setItem(NOTES_VIEW_STORAGE_KEY, "list");
      } catch {
        // Ignore storage restrictions
      }
      renderNotes(searchInput ? searchInput.value : "");
      syncNotesPageQuery();
    });
  }

  if (isDedicatedNotesPage) {
    // Tag filter pills (#2 click-to-filter, #3 collapsible tag bar, #19 # prefix)
    if (notesTagsBar && indexedNotes.length > 0) {
      const tagCounts = new Map();
      indexedNotes.forEach((n) => {
        (n._tags || []).forEach((t) => {
          tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
        });
      });
      const sortedTags = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]);
      const MAX_VISIBLE_TAGS = 10;
      let tagsExpanded = false;

      if (sortedTags.length > 1) {
        notesTagsBar.hidden = false;
        renderTagBar = () => {
          const activeIndex = sortedTags.findIndex(([t]) => t === currentNoteTag);
          if (activeIndex >= MAX_VISIBLE_TAGS) tagsExpanded = true;
          const visibleList = tagsExpanded ? sortedTags : sortedTags.slice(0, MAX_VISIBLE_TAGS);
          const hiddenCount = sortedTags.length - visibleList.length;

          notesTagsBar.innerHTML = [
            `<button type="button" class="notes-tag-pill${currentNoteTag === "all" ? " is-active" : ""}" data-note-tag="all" aria-pressed="${currentNoteTag === "all" ? "true" : "false"}">すべて</button>`,
            ...visibleList.map(([tag, cnt]) => {
              const active = currentNoteTag === tag;
              return `<button type="button" class="notes-tag-pill${active ? " is-active" : ""}" data-note-tag="${escapeHtml(tag)}" aria-pressed="${active ? "true" : "false"}">#${escapeHtml(tag)} <span>${cnt}</span></button>`;
            }),
            ...(sortedTags.length > MAX_VISIBLE_TAGS
              ? [
                  `<button type="button" class="notes-tag-pill notes-tag-more-btn" data-toggle-more-tags="1">${
                    tagsExpanded ? "折りたたむ" : `＋すべて表示（残り ${hiddenCount}）`
                  }</button>`,
                ]
              : []),
          ].join("");
        };
        renderTagBar();

        notesTagsBar.addEventListener("click", (e) => {
          const moreBtn = e.target.closest("[data-toggle-more-tags]");
          if (moreBtn) {
            tagsExpanded = !tagsExpanded;
            renderTagBar();
            return;
          }
          const btn = e.target.closest("[data-note-tag]");
          if (!btn) return;
          selectNoteTag(btn.getAttribute("data-note-tag") || "all");
        });
      }
    }

    // Year filter (#7)
    if (notesYearSelect && notesYearWrap) {
      const noteYears = Array.from(
        new Set(
          indexedNotes
            .map((n) => (n.date || "").slice(0, 4))
            .filter((y) => /^20\d{2}$/.test(y))
        )
      ).sort((a, b) => b.localeCompare(a));
      if (noteYears.length > 1) {
        notesYearWrap.hidden = false;
        notesYearSelect.innerHTML = [
          `<option value="all">すべての年</option>`,
          ...noteYears.map((y) => `<option value="${y}">${y} 年</option>`),
        ].join("");
        notesYearSelect.addEventListener("change", (e) => {
          currentNoteYear = e.target.value;
          renderNotes(searchInput ? searchInput.value : "");
          syncNotesPageQuery();
        });
      }
    }

    // Sort (#7)
    if (notesSortSelect) {
      notesSortSelect.addEventListener("change", (e) => {
        currentNoteSort = e.target.value;
        renderNotes(searchInput ? searchInput.value : "");
        syncNotesPageQuery();
      });
    }

    // View mode switch (#3)
    notesViewBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-notes-view");
        if (!next || next === currentNoteView) return;
        currentNoteView = next;
        try {
          sessionStorage.setItem(NOTES_VIEW_STORAGE_KEY, next);
        } catch {
          // Ignore storage restrictions
        }
        applyNotesViewMode();
        syncNotesPageQuery();
      });
    });

    // Restore initial state from URL & sessionStorage (#3, #5, #6, #7)
    const np = new URLSearchParams(window.location.search);
    const savedView = (() => {
      try {
        return sessionStorage.getItem(NOTES_VIEW_STORAGE_KEY) || "";
      } catch {
        return "";
      }
    })();
    if (np.get("view") === "cards" || (!np.has("view") && savedView === "cards")) {
      currentNoteView = "cards";
    }
    if (np.get("sort") === "oldest" && notesSortSelect) {
      currentNoteSort = "oldest";
      notesSortSelect.value = "oldest";
    }
    const tagParam = np.get("tag");
    if (tagParam && indexedNotes.some((n) => (n._tags || []).includes(tagParam))) {
      currentNoteTag = tagParam;
      if (renderTagBar) renderTagBar();
    }
    const yearParam = np.get("year");
    if (yearParam && notesYearSelect && Array.from(notesYearSelect.options).some((o) => o.value === yearParam)) {
      currentNoteYear = yearParam;
      notesYearSelect.value = yearParam;
    }
    const noteSlugParam = np.get("note");
    if (noteSlugParam) {
      const matched = indexedNotes.find((n) => n._slug === noteSlugParam);
      if (matched) selectedId = matched._id;
    }
    if (searchInput) {
      const initialQ = (np.get("q") || "").trim();
      if (initialQ) searchInput.value = initialQ;
    }
  }

  renderNotes(searchInput ? searchInput.value : "");
  if (searchInput) {
    const handleSearch = (e) => {
      const val = e.target.value;
      renderNotes(val);
      syncNotesPageQuery();
    };
    searchInput.addEventListener("input", handleSearch);
    searchInput.addEventListener("search", handleSearch);
  }

})();
