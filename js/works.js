(function () {
  "use strict";

  const S = window.SONIDO;
  if (!S) return;
  const {
    data,
    ICONS,
    escapeHtml,
    normalizeSearchText,
    syncQueryParams,
  } = S;

  const {
    platforms = [],
    works = [],
    allWorks = [],
  } = data;

  // Works Feed Grid (#15 live stars & updatedAt, #6 search & sort, #8 homepage link)
  const worksSection = document.getElementById("works");
  const worksMode = worksSection ? worksSection.getAttribute("data-works-mode") || "pinned" : "pinned";
  const worksSource = worksMode === "all" && allWorks.length > 0 ? allWorks : works;
  const worksGrid = document.getElementById("works-grid");
  const worksEmpty = document.getElementById("works-empty");
  const worksCount = document.getElementById("works-count");
  const worksLangWrap = document.getElementById("works-lang-wrap");
  const worksLangFilter = document.getElementById("works-lang-filter");
  const worksSearch = document.getElementById("works-search");
  const worksSort = document.getElementById("works-sort");
  const worksPageLinkLabel = document.getElementById("works-page-link-label");

  const LANG_COLORS = {
    TypeScript: "#3178c6",
    JavaScript: "#f1e05a",
    Python: "#3572a5",
    PowerShell: "#5391fe",
    "C#": "#4ec968",
    Batchfile: "#c1f12e",
    HTML: "#e34c26",
    CSS: "#663399",
  };

  function getLangDot(work) {
    const lang = work.language || (work.stack || "").split("·")[0].trim();
    const color = LANG_COLORS[lang];
    return color
      ? `<span class="lang-dot" style="background-color:${color}" aria-hidden="true"></span>`
      : "";
  }

  if (worksPageLinkLabel && allWorks.length > 0) {
    worksPageLinkLabel.textContent = `すべてのリポジトリを見る (${allWorks.length})`;
  }

  let currentWorkLang = "all";
  let currentWorkQuery = "";
  let currentWorkSort = "updated";

  function renderWorks() {
    if (!worksGrid) return;
    let list = [...worksSource];

    if (currentWorkLang && currentWorkLang !== "all") {
      list = list.filter((w) => (w.language || "Other") === currentWorkLang);
    }

    if (currentWorkQuery) {
      const q = currentWorkQuery.toLowerCase();
      list = list.filter(
        (w) =>
          (w.title || "").toLowerCase().includes(q) ||
          (w.description || "").toLowerCase().includes(q) ||
          (w.stack || "").toLowerCase().includes(q) ||
          (Array.isArray(w.topics) && w.topics.some((t) => String(t).toLowerCase().includes(q)))
      );
    }

    if (worksMode === "all") {
      if (currentWorkSort === "pinned") {
        list.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
      } else if (currentWorkSort === "created") {
        list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      } else if (currentWorkSort === "name") {
        list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
      } else {
        list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
      }
    }

    if (worksCount) {
      worksCount.textContent = `${list.length} リポジトリ`;
    }

    if (worksEmpty) {
      worksEmpty.hidden = list.length > 0;
      if (list.length === 0 && !worksEmpty.querySelector(".empty-reset-btn")) {
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "button-secondary button-compact empty-reset-btn";
        resetBtn.textContent = "フィルタをリセット";
        resetBtn.addEventListener("click", () => {
          currentWorkQuery = "";
          currentWorkLang = "all";
          if (worksSearch) worksSearch.value = "";
          if (worksLangFilter) worksLangFilter.value = "all";
          renderWorks();
          syncWorksQueryToUrl();
        });
        worksEmpty.appendChild(resetBtn);
      }
    }

    const isActiveWithinDays = (dateStr, days = 7) => {
      const m = String(dateStr || "").match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
      if (!m) return false;
      const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      const diff = (Date.now() - ms) / (1000 * 60 * 60 * 24);
      return diff >= -1 && diff <= days;
    };

    worksGrid.innerHTML = list
      .map((w) => {
        const statsParts = [];
        if (w.releaseTag) {
          const relHref = w.releaseUrl || `${w.url}/releases/latest`;
          statsParts.push(
            `<a class="work-release-badge" href="${escapeHtml(relHref)}" target="_blank" rel="noopener noreferrer" title="最新リリースを開く">${escapeHtml(w.releaseTag)}</a>`
          );
        }
        if (w.homepage) {
          statsParts.push(
            `<a class="work-live-link" href="${escapeHtml(w.homepage)}" target="_blank" rel="noopener noreferrer">Live ↗</a>`
          );
        }
        if (typeof w.stars === "number" && w.stars > 0) {
          statsParts.push(`<span class="work-star">★ ${w.stars}</span>`);
        }
        const dateParts = [];
        if (w.createdAt) {
          dateParts.push(
            `<span class="work-date-item"><span class="work-date-label">Created</span>${escapeHtml(w.createdAt)}</span>`
          );
        }
        if (w.updatedAt) {
          dateParts.push(
            `<span class="work-date-item"><span class="work-date-label">Updated</span>${escapeHtml(w.updatedAt)}</span>`
          );
        }
        if (dateParts.length > 0) {
          statsParts.push(`<span class="work-dates">${dateParts.join("")}</span>`);
        }
        const statsHtml = statsParts.length
          ? `<div class="work-stats">${statsParts.join("")}</div>`
          : "";
        const isPinnedAll = worksMode === "all" && Boolean(w.pinned);
        const isActiveNow = isActiveWithinDays(w.updatedAt, 7);
        const pinBadge = isPinnedAll
          ? `<span class="work-pin-badge">PINNED</span>`
          : "";
        const activeBadge = isActiveNow
          ? `<span class="work-active-badge" title="直近7日以内に更新"><span class="work-active-dot" aria-hidden="true"></span>Active</span>`
          : "";
        const topicsHtml =
          Array.isArray(w.topics) && w.topics.length > 0
            ? `<div class="work-topics">${w.topics
                .slice(0, 4)
                .map(
                  (t) =>
                    `<button type="button" class="work-topic-chip" data-work-topic="${escapeHtml(t)}">#${escapeHtml(t)}</button>`
                )
                .join("")}</div>`
            : "";
        const langDot = getLangDot(w);
        const hasNestedInteractive = worksMode === "all" || Boolean(w.homepage || w.releaseTag || topicsHtml);
        const detailBtnHtml =
          worksMode === "all"
            ? `<button type="button" class="work-detail-trigger" data-work-detail="${escapeHtml(w.title)}">詳細</button>`
            : "";

        const workLangAttr = escapeHtml(w.language || "Other");
        if (hasNestedInteractive) {
          return `
            <article class="work-card${isPinnedAll ? " is-pinned-work" : ""}" data-work-lang="${workLangAttr}">
              <div class="work-card-main">
                <div class="work-card-top">
                  <div class="work-meta-group">
                    <span class="work-meta">${escapeHtml(w.category)}</span>
                    ${pinBadge}
                    ${activeBadge}
                  </div>
                  <div class="work-card-top-actions">
                    ${detailBtnHtml}
                    <a class="work-ext-arrow" href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(w.title)} を GitHub で開く">${ICONS.arrowUpRight}</a>
                  </div>
                </div>
                <h3 class="work-title">
                  <a class="film-title-link" href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(w.title)}</a>
                </h3>
                <p class="work-desc">${escapeHtml(w.description)}</p>
                ${topicsHtml}
              </div>
              <div class="work-footer">
                <p class="work-stack">${langDot}<span>${escapeHtml(w.stack)}</span></p>
                ${statsHtml}
              </div>
            </article>
          `;
        }

        return `
          <a class="work-card${isPinnedAll ? " is-pinned-work" : ""}" data-work-lang="${workLangAttr}" href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer">
            <div class="work-card-main">
              <div class="work-card-top">
                <div class="work-meta-group">
                  <span class="work-meta">${escapeHtml(w.category)}</span>
                  ${pinBadge}
                  ${activeBadge}
                </div>
                ${ICONS.arrowUpRight}
              </div>
              <h3 class="work-title">${escapeHtml(w.title)}</h3>
              <p class="work-desc">${escapeHtml(w.description)}</p>
            </div>
            <div class="work-footer">
              <p class="work-stack">${langDot}<span>${escapeHtml(w.stack)}</span></p>
              ${statsHtml}
            </div>
          </a>
        `;
      })
      .join("");
  }

  // #13 Repository Quick Detail Modal (Works dedicated page)
  if (worksMode === "all" && worksGrid) {
    const modalBackdrop = document.createElement("div");
    modalBackdrop.className = "work-modal-backdrop";
    modalBackdrop.hidden = true;
    modalBackdrop.innerHTML = `
      <div class="surface-elevated work-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="work-modal-title">
        <div class="work-modal-head">
          <div class="work-modal-meta" id="work-modal-meta"></div>
          <button type="button" class="icon-button work-modal-close" aria-label="閉じる">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <h2 class="work-modal-title" id="work-modal-title"></h2>
        <p class="work-modal-desc" id="work-modal-desc"></p>
        <div class="work-modal-topics" id="work-modal-topics" hidden></div>
        <dl class="work-modal-specs" id="work-modal-specs"></dl>
        <div class="work-modal-actions" id="work-modal-actions"></div>
      </div>
    `;
    document.body.appendChild(modalBackdrop);

    const mMeta = modalBackdrop.querySelector("#work-modal-meta");
    const mTitle = modalBackdrop.querySelector("#work-modal-title");
    const mDesc = modalBackdrop.querySelector("#work-modal-desc");
    const mTopics = modalBackdrop.querySelector("#work-modal-topics");
    const mSpecs = modalBackdrop.querySelector("#work-modal-specs");
    const mActions = modalBackdrop.querySelector("#work-modal-actions");
    const mClose = modalBackdrop.querySelector(".work-modal-close");
    const syncRepoParam = (repoName) => {
      if (!window.history || !window.history.replaceState) return;
      const url = new URL(window.location.href);
      if (repoName) url.searchParams.set("repo", repoName);
      else url.searchParams.delete("repo");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    };

    const workModalCtrl = S.createModalController({
      backdrop: modalBackdrop,
      closeBtn: mClose,
      lockScroll: true,
      onClose: () => syncRepoParam(""),
    });

    function openWorkModal(work, updateUrl = true) {
      if (!work) return;
      if (mMeta) {
        mMeta.innerHTML = [
          `<span class="work-meta">${escapeHtml(work.category || work.language || "Repository")}</span>`,
          work.pinned ? `<span class="work-pin-badge">PINNED</span>` : "",
          work.releaseTag ? `<span class="work-release-badge">${escapeHtml(work.releaseTag)}</span>` : "",
        ].join("");
      }
      if (mTitle) mTitle.textContent = work.title || "";
      if (mDesc) mDesc.textContent = work.description || "説明文はありません。";
      if (mTopics) {
        if (Array.isArray(work.topics) && work.topics.length > 0) {
          mTopics.hidden = false;
          mTopics.innerHTML = work.topics
            .map((t) => `<span class="detail-tag-chip">#${escapeHtml(t)}</span>`)
            .join("");
        } else {
          mTopics.hidden = true;
        }
      }
      if (mSpecs) {
        const rows = [
          ["Stack", work.stack || work.language || "—"],
          ["Created", work.createdAt || "—"],
          ["Updated", work.updatedAt || "—"],
          ...(typeof work.stars === "number" ? [["Stars", `★ ${work.stars}`]] : []),
        ];
        mSpecs.innerHTML = rows
          .map(([k, v]) => `<div class="work-modal-spec-row"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`)
          .join("");
      }
      if (mActions) {
        const relHref = work.releaseTag ? (work.releaseUrl || `${work.url}/releases/latest`) : "";
        const extIcon = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>`;
        mActions.innerHTML = [
          `<a class="button-primary" href="${escapeHtml(work.url)}" target="_blank" rel="noopener noreferrer"><span>GitHub で見る</span>${extIcon}</a>`,
          work.homepage
            ? `<a class="button-secondary button-compact" href="${escapeHtml(work.homepage)}" target="_blank" rel="noopener noreferrer"><span>Live デモ ↗</span></a>`
            : "",
          relHref
            ? `<a class="button-secondary button-compact" href="${escapeHtml(relHref)}" target="_blank" rel="noopener noreferrer"><span>Release ${escapeHtml(work.releaseTag)} ↗</span></a>`
            : "",
          `<button type="button" class="button-secondary button-compact" id="work-modal-copy-link">リンクをコピー</button>`,
        ].join("");
        const copyBtn = mActions.querySelector("#work-modal-copy-link");
        if (copyBtn) {
          copyBtn.addEventListener("click", async () => {
            const shareUrl = new URL(window.location.href);
            shareUrl.searchParams.set("repo", work.title || "");
            const ok = S.copyTextWithFallback ? await S.copyTextWithFallback(shareUrl.toString()) : false;
            copyBtn.textContent = ok ? "コピーしました" : "コピー失敗";
            setTimeout(() => {
              copyBtn.textContent = "リンクをコピー";
            }, 1800);
          });
        }
      }
      if (updateUrl && work.title) syncRepoParam(work.title);
      workModalCtrl.open();
    }

    worksGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-work-detail]");
      if (!btn) return;
      const titleKey = btn.getAttribute("data-work-detail");
      const found = worksSource.find((w) => w.title === titleKey);
      if (found) openWorkModal(found, true);
    });

    const initialRepo = new URLSearchParams(window.location.search).get("repo");
    if (initialRepo) {
      const matched = worksSource.find((w) => w.title === initialRepo);
      if (matched) openWorkModal(matched, false);
    }
  }

  const worksLangBar = document.getElementById("works-lang-bar");

  function renderWorksLangBar() {
    if (worksMode !== "all" || !worksLangBar || worksSource.length === 0) return;
    const counts = new Map();
    worksSource.forEach((w) => {
      const lang = w.language || "Other";
      counts.set(lang, (counts.get(lang) || 0) + 1);
    });
    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    if (entries.length < 2) {
      worksLangBar.hidden = true;
      return;
    }
    const total = worksSource.length;
    worksLangBar.hidden = false;
    worksLangBar.innerHTML = `
      <div class="works-lang-track">
        ${entries
          .map(([lang, cnt]) => {
            const pct = ((cnt / total) * 100).toFixed(2);
            const pctRound = Math.round((cnt / total) * 100);
            const color = LANG_COLORS[lang] || "#8a8a96";
            const active = currentWorkLang === lang;
            return `<button type="button" class="works-lang-segment${active ? " is-active" : ""}" data-lang-pick="${escapeHtml(lang)}" data-lang-tip="${escapeHtml(lang)} · ${cnt} 件 (${pctRound}%)" style="width:${pct}%;background-color:${color}" aria-label="${escapeHtml(lang)} (${cnt} 件・${pctRound}%) で絞り込み"></button>`;
          })
          .join("")}
      </div>
      <div class="works-lang-legend">
        ${entries
          .map(([lang, cnt]) => {
            const pct = Math.round((cnt / total) * 100);
            const color = LANG_COLORS[lang] || "#8a8a96";
            const active = currentWorkLang === lang;
            return `
              <button type="button" class="works-lang-chip${active ? " is-active" : ""}" data-lang-pick="${escapeHtml(lang)}" aria-pressed="${active ? "true" : "false"}">
                <span class="lang-dot" style="background-color:${color}" aria-hidden="true"></span>
                <span>${escapeHtml(lang)}</span>
                <span class="works-lang-pct">${pct}%</span>
              </button>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function syncWorksQuery() {
    if (worksMode !== "all") return;
    syncQueryParams({
      q: currentWorkQuery || null,
      lang: currentWorkLang !== "all" ? currentWorkLang : null,
      sort: currentWorkSort !== "updated" ? currentWorkSort : null,
    });
  }

  if (worksMode === "all" && worksLangFilter && worksLangWrap) {
    const langs = Array.from(
      new Set(worksSource.map((w) => w.language || "Other").filter(Boolean))
    );
    if (langs.length > 1) {
      worksLangWrap.hidden = false;
      worksLangFilter.innerHTML = [
        `<option value="all">すべての言語 (${worksSource.length})</option>`,
        ...langs.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`),
      ].join("");
      const wp = new URLSearchParams(window.location.search);
      const langParam = wp.get("lang");
      if (langParam && langs.includes(langParam)) {
        currentWorkLang = langParam;
        worksLangFilter.value = langParam;
      }
      worksLangFilter.addEventListener("change", (e) => {
        currentWorkLang = e.target.value;
        syncWorksQuery();
        renderWorks();
        renderWorksLangBar();
      });
    }
  }

  if (worksMode === "all") {
    const wp = new URLSearchParams(window.location.search);
    const qParam = (wp.get("q") || "").trim();
    const sortParam = wp.get("sort");
    if (qParam && worksSearch) {
      currentWorkQuery = qParam;
      worksSearch.value = qParam;
    }
    if (sortParam && ["updated", "created", "pinned", "name"].includes(sortParam) && worksSort) {
      currentWorkSort = sortParam;
      worksSort.value = sortParam;
    }

    if (worksGrid) {
      worksGrid.addEventListener("click", (e) => {
        const topicBtn = e.target.closest("[data-work-topic]");
        if (!topicBtn) return;
        const topic = topicBtn.getAttribute("data-work-topic") || "";
        if (!topic) return;
        currentWorkQuery = currentWorkQuery.toLowerCase() === topic.toLowerCase() ? "" : topic;
        if (worksSearch) worksSearch.value = currentWorkQuery;
        syncWorksQuery();
        renderWorks();
      });
    }
  }

  if (worksLangBar) {
    const applyHoverLang = (lang) => {
      if (!worksGrid) return;
      if (lang) {
        worksGrid.classList.add("is-lang-hovering");
        worksGrid.querySelectorAll(".work-card").forEach((card) => {
          card.classList.toggle("is-lang-match", card.getAttribute("data-work-lang") === lang);
        });
      } else {
        worksGrid.classList.remove("is-lang-hovering");
        worksGrid.querySelectorAll(".work-card.is-lang-match").forEach((card) => {
          card.classList.remove("is-lang-match");
        });
      }
    };

    worksLangBar.addEventListener("pointerover", (e) => {
      const btn = e.target.closest("[data-lang-pick]");
      applyHoverLang(btn ? btn.getAttribute("data-lang-pick") : "");
    });
    worksLangBar.addEventListener("pointerleave", () => applyHoverLang(""));
    worksLangBar.addEventListener("focusin", (e) => {
      const btn = e.target.closest("[data-lang-pick]");
      if (btn) applyHoverLang(btn.getAttribute("data-lang-pick") || "");
    });
    worksLangBar.addEventListener("focusout", (e) => {
      if (!worksLangBar.contains(e.relatedTarget)) applyHoverLang("");
    });

    worksLangBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lang-pick]");
      if (!btn) return;
      const picked = btn.getAttribute("data-lang-pick");
      if (!picked) return;
      applyHoverLang("");
      currentWorkLang = currentWorkLang === picked ? "all" : picked;
      if (worksLangFilter) worksLangFilter.value = currentWorkLang;
      syncWorksQuery();
      renderWorks();
      renderWorksLangBar();
    });
  }

  if (worksSearch) {
    const handleWorksSearch = (e) => {
      currentWorkQuery = e.target.value.trim();
      syncWorksQuery();
      renderWorks();
    };
    worksSearch.addEventListener("input", handleWorksSearch);
    worksSearch.addEventListener("search", handleWorksSearch);
  }

  if (worksSort) {
    worksSort.addEventListener("change", (e) => {
      currentWorkSort = e.target.value;
      syncWorksQuery();
      renderWorks();
    });
  }

  renderWorks();
  renderWorksLangBar();

  const githubPlatform = platforms.find((p) => p.id === "github");
  const githubProfileLink = document.getElementById("github-profile-link");
  if (githubProfileLink && githubPlatform) {
    githubProfileLink.href = githubPlatform.url;
  }

})();
