(function () {
  let currentMode = "recent";
  let sourceFilter = "all";
  let periodFilter = "all";
  let recentQuery = "";
  let recentCategory = "auto";
  let dropCategory = "vrchat";
  let manageCategory = "all";
  let manageQuery = "";

  let recentItems = [];
  let recentTotal = 0;
  let recentHasMore = false;
  const selectedTokens = new Set();

  let droppedFiles = []; // [{ name, dataUrl, size, isDuplicate }]
  let existingBaseNames = new Set();

  let publishedItems = [];
  const selectedPublished = new Set();

  let previewList = [];
  let previewIndex = -1;
  let previewMode = "recent"; // "recent" | "manage"

  const modeTabs = document.querySelectorAll(".mode-tab");
  const panelRecent = document.getElementById("panel-recent");
  const panelDrop = document.getElementById("panel-drop");
  const panelManage = document.getElementById("panel-manage");
  const panelAbout = document.getElementById("panel-about");
  const panelLinksMusic = document.getElementById("panel-links-music");
  const panelFilmsMovie = document.getElementById("panel-films-movie");
  const actionBar = document.getElementById("action-bar");
  const recentGrid = document.getElementById("recent-grid");
  const recentEmpty = document.getElementById("recent-empty");
  const recentCount = document.getElementById("recent-count");
  const recentMoreWrap = document.getElementById("recent-more-wrap");
  const recentSearchEl = document.getElementById("recent-search");
  const recentPeriodEl = document.getElementById("recent-period");
  const hideImportedEl = document.getElementById("hide-imported");
  const configBox = document.getElementById("config-box");
  const dropzone = document.getElementById("dropzone");
  const fileInput = document.getElementById("file-input");
  const dropGrid = document.getElementById("drop-grid");
  const manageGrid = document.getElementById("manage-grid");
  const manageEmpty = document.getElementById("manage-empty");
  const manageCount = document.getElementById("manage-count");
  const manageSearchEl = document.getElementById("manage-search");
  const actionSummary = document.getElementById("action-summary");
  const uploadActionBtns = document.getElementById("upload-action-btns");
  const manageActionBtns = document.getElementById("manage-action-btns");
  const btnClear = document.getElementById("btn-clear-selection");
  const btnSyncOnly = document.getElementById("btn-sync-only");
  const btnPublish = document.getElementById("btn-publish");
  const btnManageClear = document.getElementById("btn-manage-clear");
  const btnManageMove = document.getElementById("btn-manage-move");
  const btnManageDelete = document.getElementById("btn-manage-delete");
  const manageMoveTarget = document.getElementById("manage-move-target");
  const stepsBar = document.getElementById("steps-bar");
  const logBox = document.getElementById("log-box");
  const toastEl = document.getElementById("toast");

  const previewModal = document.getElementById("preview-modal");
  const previewImg = document.getElementById("preview-img");
  const previewName = document.getElementById("preview-name");
  const previewMeta = document.getElementById("preview-meta");
  const previewSelectBtn = document.getElementById("preview-select-btn");

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function encodeRelPath(rel) {
    return String(rel || "")
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
  }

  function stripExtLower(filename) {
    return String(filename || "").replace(/\.[^.]+$/, "").toLowerCase();
  }

  function formatDate(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
  }

  function formatSize(bytes) {
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function syncMetaBoxes() {
    const rBox = document.getElementById("recent-meta-box");
    const rArt = document.getElementById("recent-meta-artist-wrap");
    const rHead = document.getElementById("recent-meta-heading");
    const showRecentMeta = recentCategory === "art" || recentCategory === "world";
    rBox.hidden = !showRecentMeta;
    rArt.hidden = recentCategory !== "art";
    if (showRecentMeta) rHead.textContent = `${recentCategory.toUpperCase()} メタデータ（任意・選択画像に適用）`;

    const dBox = document.getElementById("drop-meta-box");
    const dArt = document.getElementById("drop-meta-artist-wrap");
    const dHead = document.getElementById("drop-meta-heading");
    const showDropMeta = dropCategory === "art" || dropCategory === "world";
    dBox.hidden = !showDropMeta;
    dArt.hidden = dropCategory !== "art";
    if (showDropMeta) dHead.textContent = `${dropCategory.toUpperCase()} メタデータ（任意・ドロップ画像に適用）`;
  }

  function updateActionBar() {
    if (currentMode === "manage") {
      uploadActionBtns.hidden = true;
      manageActionBtns.hidden = false;
      const cnt = selectedPublished.size;
      actionSummary.innerHTML = `管理対象: <strong>${cnt} 枚</strong> 選択中`;
      btnManageClear.disabled = cnt === 0;
      btnManageMove.disabled = cnt === 0;
      btnManageDelete.disabled = cnt === 0;
    } else {
      uploadActionBtns.hidden = false;
      manageActionBtns.hidden = true;
      const count = currentMode === "recent" ? selectedTokens.size : droppedFiles.length;
      const cat = currentMode === "recent" ? recentCategory : dropCategory;
      const dupCount = currentMode === "drop" ? droppedFiles.filter((f) => f.isDuplicate).length : 0;
      actionSummary.innerHTML = `選択中: <strong>${count} 枚</strong> · 追加先: <strong>${cat}</strong>${
        dupCount > 0 ? ` · <span style="color:var(--warn)">重複 ${dupCount} 件</span>` : ""
      }`;
      btnClear.disabled = count === 0;
      btnSyncOnly.disabled = count === 0;
      btnPublish.disabled = count === 0;
    }
  }

  // Mode switch
  modeTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      currentMode = tab.dataset.mode;
      modeTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      panelRecent.hidden = currentMode !== "recent";
      panelDrop.hidden = currentMode !== "drop";
      panelManage.hidden = currentMode !== "manage";
      if (panelAbout) panelAbout.hidden = currentMode !== "about";
      if (panelLinksMusic) panelLinksMusic.hidden = currentMode !== "links-music";
      if (panelFilmsMovie) panelFilmsMovie.hidden = currentMode !== "films-movie";
      const isCmsMode = ["about", "links-music", "films-movie"].includes(currentMode);
      if (actionBar) actionBar.hidden = isCmsMode;
      if (currentMode === "manage" && publishedItems.length === 0) {
        loadPublished();
      }
      if (isCmsMode && window.__STUDIO_CMS__) {
        window.__STUDIO_CMS__.ensureLoaded();
      }
      updateActionBar();
    });
  });

  // Recent controls
  document.getElementById("source-filter-pills").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-source]");
    if (!btn) return;
    sourceFilter = btn.dataset.source;
    document.querySelectorAll("#source-filter-pills .cat-pill").forEach((b) =>
      b.classList.toggle("is-active", b === btn)
    );
    loadRecent(false);
  });

  document.getElementById("recent-target-pills").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    recentCategory = btn.dataset.cat;
    document.querySelectorAll("#recent-target-pills .cat-pill").forEach((b) =>
      b.classList.toggle("is-active", b === btn)
    );
    syncMetaBoxes();
    updateActionBar();
  });

  document.getElementById("drop-target-pills").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    dropCategory = btn.dataset.cat;
    document.querySelectorAll("#drop-target-pills .cat-pill").forEach((b) =>
      b.classList.toggle("is-active", b === btn)
    );
    syncMetaBoxes();
    renderDropGrid();
  });

  recentPeriodEl.addEventListener("change", () => {
    periodFilter = recentPeriodEl.value;
    loadRecent(false);
  });

  let recentSearchTimer = null;
  recentSearchEl.addEventListener("input", () => {
    recentQuery = recentSearchEl.value;
    if (recentSearchTimer) clearTimeout(recentSearchTimer);
    recentSearchTimer = setTimeout(() => loadRecent(false), 180);
  });

  hideImportedEl.addEventListener("change", () => loadRecent(false));
  document.getElementById("btn-refresh-recent").addEventListener("click", () => loadRecent(false));
  document.getElementById("btn-load-more").addEventListener("click", () => loadRecent(true));
  document.getElementById("btn-toggle-config").addEventListener("click", () => {
    configBox.hidden = !configBox.hidden;
  });

  async function loadExistingNames() {
    const res = await fetch("/__api/existing-names");
    const data = await res.json();
    if (data.ok && Array.isArray(data.names)) {
      existingBaseNames = new Set(data.names);
      droppedFiles.forEach((f) => {
        f.isDuplicate = existingBaseNames.has(stripExtLower(f.name));
      });
      renderDropGrid();
    }
  }

  async function loadConfig() {
    const res = await fetch("/__api/config");
    const data = await res.json();
    if (!data.ok) return;
    for (const key of ["vrchat", "ff14", "bns", "custom"]) {
      const inp = document.getElementById(`cfg-${key}`);
      const st = document.getElementById(`st-${key}`);
      if (inp) inp.value = data.sources[key] || "";
      if (st) {
        st.textContent = data.exists[key] ? "● 検出済み" : "未検出";
        st.className = data.exists[key] ? "status-dot-ok" : "status-dot-ng";
      }
    }
  }

  document.getElementById("btn-save-config").addEventListener("click", async () => {
    const sources = {
      vrchat: document.getElementById("cfg-vrchat").value,
      ff14: document.getElementById("cfg-ff14").value,
      bns: document.getElementById("cfg-bns").value,
      custom: document.getElementById("cfg-custom").value,
    };
    const res = await fetch("/__api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Studio-Request": "1" },
      body: JSON.stringify({ sources }),
    });
    const data = await res.json();
    if (data.ok) {
      await loadConfig();
      await loadRecent(false);
      configBox.hidden = true;
      showToast("フォルダ設定を保存しました");
    }
  });

  function renderRecent() {
    recentCount.textContent = `(${recentItems.length} / 全 ${recentTotal} 件)`;
    recentEmpty.hidden = recentItems.length > 0;
    recentMoreWrap.hidden = !recentHasMore;
    recentGrid.innerHTML = recentItems
      .map((it, idx) => {
        const sel = selectedTokens.has(it.token);
        const safeName = escapeHtml(it.name);
        const safeSource = escapeHtml(it.source);
        const safeToken = escapeHtml(it.token);
        return `
          <div class="thumb-card${sel ? " is-selected" : ""}${it.imported ? " is-imported" : ""}" data-token="${safeToken}" data-idx="${idx}">
            <img src="/__api/recent-thumb?token=${encodeURIComponent(it.token)}" alt="" loading="lazy" decoding="async" />
            <span class="thumb-tag">${safeSource}</span>
            ${it.imported ? `<span class="thumb-imported-tag">済</span>` : ""}
            <span class="thumb-check">${sel ? "✓" : ""}</span>
            <button type="button" class="thumb-zoom" data-zoom-recent="${idx}" title="拡大プレビュー" aria-label="拡大プレビュー">⤢</button>
            <div class="thumb-meta">
              <div class="thumb-name" title="${safeName}">${safeName}</div>
              <div class="thumb-sub"><span>${formatDate(it.mtimeMs)}</span><span>${formatSize(it.size)}</span></div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  recentGrid.addEventListener("click", (e) => {
    const zoomBtn = e.target.closest("[data-zoom-recent]");
    if (zoomBtn) {
      openPreview("recent", Number(zoomBtn.dataset.zoomRecent));
      return;
    }
    const card = e.target.closest("[data-token]");
    if (!card) return;
    const token = card.dataset.token;
    if (selectedTokens.has(token)) selectedTokens.delete(token);
    else selectedTokens.add(token);
    renderRecent();
    updateActionBar();
  });

  recentGrid.addEventListener("dblclick", (e) => {
    const card = e.target.closest("[data-idx]");
    if (!card) return;
    openPreview("recent", Number(card.dataset.idx));
  });

  async function loadRecent(append) {
    const offset = append ? recentItems.length : 0;
    const params = new URLSearchParams({
      source: sourceFilter,
      period: periodFilter,
      q: recentQuery,
      hideImported: hideImportedEl.checked ? "1" : "0",
      offset: String(offset),
      limit: "60",
    });
    const res = await fetch(`/__api/recent?${params.toString()}`);
    const data = await res.json();
    if (!data.ok) return;
    if (append) {
      recentItems = [...recentItems, ...(data.items || [])];
    } else {
      recentItems = data.items || [];
      const validSet = new Set(recentItems.map((it) => it.token));
      for (const t of Array.from(selectedTokens)) {
        if (!validSet.has(t)) selectedTokens.delete(t);
      }
    }
    recentTotal = data.total || 0;
    recentHasMore = Boolean(data.hasMore);
    renderRecent();
    updateActionBar();
  }

  // Mode 2: Drag & Drop + Clipboard Paste (#4, #7)
  function renderDropGrid() {
    dropGrid.innerHTML = droppedFiles
      .map(
        (f, idx) => {
          const safeName = escapeHtml(f.name);
          const safeCat = escapeHtml(dropCategory);
          return `
          <div class="thumb-card is-selected">
            <img src="${escapeHtml(f.dataUrl)}" alt="" />
            ${f.isDuplicate ? `<span class="thumb-dup-tag">重複</span>` : ""}
            <button type="button" class="thumb-remove" data-remove="${idx}" aria-label="削除">×</button>
            <div class="thumb-meta">
              <div class="thumb-name" title="${safeName}">${safeName}</div>
              <div class="thumb-sub"><span>${safeCat}</span><span>${formatSize(f.size)}</span></div>
            </div>
          </div>
        `;
        }
      )
      .join("");
    updateActionBar();
  }

  function addFiles(fileList) {
    const arr = Array.from(fileList || []).filter((f) => /^image\/(png|jpeg|webp|gif)$/.test(f.type));
    let added = 0;
    arr.forEach((file) => {
      added += 1;
      const reader = new FileReader();
      reader.onload = () => {
        const isDuplicate = existingBaseNames.has(stripExtLower(file.name));
        droppedFiles.push({ name: file.name, dataUrl: reader.result, size: file.size, isDuplicate });
        renderDropGrid();
      };
      reader.readAsDataURL(file);
    });
    return added;
  }

  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", () => {
    addFiles(fileInput.files);
    fileInput.value = "";
  });
  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("is-over");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-over"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("is-over");
    addFiles(e.dataTransfer.files);
  });
  dropGrid.addEventListener("click", (e) => {
    const rm = e.target.closest("[data-remove]");
    if (!rm) return;
    droppedFiles.splice(Number(rm.dataset.remove), 1);
    renderDropGrid();
  });

  // #4 Global Ctrl+V Clipboard Image Paste
  window.addEventListener("paste", (e) => {
    const aboutCmsPanel = document.getElementById("panel-cms-about");
    if (aboutCmsPanel && !aboutCmsPanel.hidden) return;
    const activeTag = document.activeElement ? document.activeElement.tagName : "";
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
    const items = e.clipboardData && e.clipboardData.items ? Array.from(e.clipboardData.items) : [];
    const imgItems = items.filter((it) => it.type && it.type.startsWith("image/"));
    if (imgItems.length === 0) return;
    e.preventDefault();
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
    const files = [];
    imgItems.forEach((it, idx) => {
      const blob = it.getAsFile();
      if (!blob) return;
      const ext = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png";
      const name = blob.name && blob.name !== "image.png" ? blob.name : `clipboard_${stamp}${idx > 0 ? "_" + idx : ""}.${ext}`;
      files.push(new File([blob], name, { type: blob.type }));
    });
    if (files.length > 0) {
      addFiles(files);
      if (currentMode !== "drop") {
        document.querySelector('.mode-tab[data-mode="drop"]').click();
      }
      showToast(`クリップボードから ${files.length} 枚を貼り付けました`);
    }
  });

  // Mode 3: Published Media Manager (#5)
  document.getElementById("manage-filter-pills").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mcat]");
    if (!btn) return;
    manageCategory = btn.dataset.mcat;
    document.querySelectorAll("#manage-filter-pills .cat-pill").forEach((b) =>
      b.classList.toggle("is-active", b === btn)
    );
    loadPublished();
  });

  let manageSearchTimer = null;
  manageSearchEl.addEventListener("input", () => {
    manageQuery = manageSearchEl.value;
    if (manageSearchTimer) clearTimeout(manageSearchTimer);
    manageSearchTimer = setTimeout(loadPublished, 180);
  });
  document.getElementById("btn-refresh-manage").addEventListener("click", loadPublished);

  function renderPublished() {
    manageCount.textContent = `(${publishedItems.length} 件)`;
    manageEmpty.hidden = publishedItems.length > 0;
    manageGrid.innerHTML = publishedItems
      .map((it, idx) => {
        const sel = selectedPublished.has(it.relPath);
        const safeRel = escapeHtml(it.relPath);
        const safeCat = escapeHtml(it.category);
        const safeName = escapeHtml(it.name);
        return `
          <div class="thumb-card${sel ? " is-selected" : ""}" data-rel="${safeRel}" data-midx="${idx}">
            <img src="./${encodeRelPath(it.thumbPath)}" alt="" loading="lazy" decoding="async" />
            <span class="thumb-tag">${safeCat}</span>
            <span class="thumb-check">${sel ? "✓" : ""}</span>
            ${
              it.category === "art" || it.category === "world"
                ? `<button type="button" class="thumb-edit-meta" data-edit-meta="${idx}" title="メタデータ編集" aria-label="メタデータ編集">✎</button>`
                : ""
            }
            <button type="button" class="thumb-zoom" data-zoom-manage="${idx}" title="拡大プレビュー" aria-label="拡大プレビュー">⤢</button>
            <div class="thumb-meta">
              <div class="thumb-name" title="${safeName}">${safeName}</div>
              <div class="thumb-sub"><span>${formatDate(it.mtimeMs)}</span><span>${formatSize(it.size)}</span></div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  manageGrid.addEventListener("click", (e) => {
    const editMetaBtn = e.target.closest("[data-edit-meta]");
    if (editMetaBtn) {
      const item = publishedItems[Number(editMetaBtn.dataset.editMeta)];
      if (item && window.__STUDIO_CMS__) {
        window.__STUDIO_CMS__.openMediaMeta(item.category, item.relPath);
      }
      return;
    }
    const zoomBtn = e.target.closest("[data-zoom-manage]");
    if (zoomBtn) {
      openPreview("manage", Number(zoomBtn.dataset.zoomManage));
      return;
    }
    const card = e.target.closest("[data-rel]");
    if (!card) return;
    const rel = card.dataset.rel;
    if (selectedPublished.has(rel)) selectedPublished.delete(rel);
    else selectedPublished.add(rel);
    renderPublished();
    updateActionBar();
  });

  manageGrid.addEventListener("dblclick", (e) => {
    const card = e.target.closest("[data-midx]");
    if (!card) return;
    openPreview("manage", Number(card.dataset.midx));
  });

  async function loadPublished() {
    const params = new URLSearchParams({ category: manageCategory, q: manageQuery });
    const res = await fetch(`/__api/published?${params.toString()}`);
    const data = await res.json();
    if (!data.ok) return;
    publishedItems = data.items || [];
    const validSet = new Set(publishedItems.map((it) => it.relPath));
    for (const r of Array.from(selectedPublished)) {
      if (!validSet.has(r)) selectedPublished.delete(r);
    }
    renderPublished();
    updateActionBar();
  }

  // #1 Lightbox Fast Select Modal
  function renderPreviewModal() {
    if (previewIndex < 0 || previewIndex >= previewList.length) return;
    const it = previewList[previewIndex];
    if (previewMode === "recent") {
      previewImg.src = `/__api/recent-thumb?token=${encodeURIComponent(it.token)}`;
      previewName.textContent = it.name;
      previewMeta.textContent = `${previewIndex + 1} / ${previewList.length} · ${it.source.toUpperCase()} · ${formatDate(it.mtimeMs)} · ${formatSize(it.size)}`;
      const sel = selectedTokens.has(it.token);
      previewSelectBtn.textContent = sel ? "✓ 採用中（解除: Space）" : "採用する (Space)";
      previewSelectBtn.className = sel ? "btn btn-primary" : "btn";
    } else {
      previewImg.src = `./${encodeRelPath(it.relPath)}`;
      previewName.textContent = it.name;
      previewMeta.textContent = `${previewIndex + 1} / ${previewList.length} · ${it.category.toUpperCase()} · ${formatDate(it.mtimeMs)} · ${formatSize(it.size)}`;
      const sel = selectedPublished.has(it.relPath);
      previewSelectBtn.textContent = sel ? "✓ 選択中（解除: Space）" : "選択する (Space)";
      previewSelectBtn.className = sel ? "btn btn-primary" : "btn";
    }
  }

  function openPreview(mode, idx) {
    previewMode = mode;
    previewList = mode === "recent" ? recentItems : publishedItems;
    if (idx < 0 || idx >= previewList.length) return;
    previewIndex = idx;
    renderPreviewModal();
    previewModal.hidden = false;
  }

  function closePreview() {
    if (cropMode) setCropMode(false);
    previewModal.hidden = true;
  }

  function togglePreviewSelection() {
    if (previewIndex < 0 || previewIndex >= previewList.length) return;
    const it = previewList[previewIndex];
    if (previewMode === "recent") {
      if (selectedTokens.has(it.token)) selectedTokens.delete(it.token);
      else selectedTokens.add(it.token);
      renderRecent();
    } else {
      if (selectedPublished.has(it.relPath)) selectedPublished.delete(it.relPath);
      else selectedPublished.add(it.relPath);
      renderPublished();
    }
    renderPreviewModal();
    updateActionBar();
  }

  document.getElementById("preview-close").addEventListener("click", closePreview);
  document.getElementById("preview-prev").addEventListener("click", () => {
    if (previewList.length === 0) return;
    previewIndex = (previewIndex - 1 + previewList.length) % previewList.length;
    renderPreviewModal();
  });
  document.getElementById("preview-next").addEventListener("click", () => {
    if (previewList.length === 0) return;
    previewIndex = (previewIndex + 1) % previewList.length;
    renderPreviewModal();
  });
  previewSelectBtn.addEventListener("click", togglePreviewSelection);
  previewModal.addEventListener("click", (e) => {
    if (e.target === previewModal) closePreview();
  });

  window.addEventListener("keydown", (e) => {
    if (previewModal.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closePreview();
      return;
    }
    if (cropMode) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      previewIndex = (previewIndex - 1 + previewList.length) % previewList.length;
      renderPreviewModal();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      previewIndex = (previewIndex + 1) % previewList.length;
      renderPreviewModal();
    } else if (e.key === " ") {
      e.preventDefault();
      togglePreviewSelection();
    }
  });

  // #8 Live Step Progress Helpers
  function resetSteps() {
    stepsBar.hidden = false;
    stepsBar.querySelectorAll(".step-item").forEach((el, idx) => {
      el.className = "step-item";
      const dot = el.querySelector(".step-dot");
      if (dot) dot.textContent = String(idx + 1);
    });
  }

  function updateStep(step, status) {
    const el = stepsBar.querySelector(`[data-step="${step}"]`);
    if (!el) return;
    el.className = `step-item is-${status}`;
    const dot = el.querySelector(".step-dot");
    if (!dot) return;
    if (status === "done") dot.textContent = "✓";
    else if (status === "error") dot.textContent = "!";
    else if (status === "running") dot.textContent = "⋯";
    else if (status === "skipped") dot.textContent = "–";
  }

  async function postStream(url, payload) {
    resetSteps();
    logBox.hidden = false;
    logBox.className = "log-box";
    logBox.textContent = "処理を開始しました...\n";

    const res = await fetch(`${url}?stream=1`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Studio-Request": "1" },
      body: JSON.stringify(payload),
    });

    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("application/x-ndjson") || !res.body) {
      return await res.json();
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalPayload = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const ev = JSON.parse(line);
          if (ev.type === "step") {
            updateStep(ev.step, ev.status);
            if (ev.message) {
              logBox.textContent += `[${ev.step}] ${ev.message}\n`;
              logBox.scrollTop = logBox.scrollHeight;
            }
          } else if (ev.type === "done") {
            finalPayload = ev;
          }
        } catch {
          // Ignore malformed line
        }
      }
    }
    return finalPayload || { ok: false, error: "応答が完了しませんでした。" };
  }

  function collectMeta(prefix) {
    return {
      artist: (document.getElementById(`${prefix}-meta-artist`)?.value || "").trim(),
      title: (document.getElementById(`${prefix}-meta-title`)?.value || "").trim(),
      caption: (document.getElementById(`${prefix}-meta-caption`)?.value || "").trim(),
    };
  }

  btnClear.addEventListener("click", () => {
    if (currentMode === "recent") {
      selectedTokens.clear();
      renderRecent();
    } else {
      droppedFiles = [];
      renderDropGrid();
    }
    updateActionBar();
  });

  btnManageClear.addEventListener("click", () => {
    selectedPublished.clear();
    renderPublished();
    updateActionBar();
  });

  async function runUpload(publish) {
    btnClear.disabled = true;
    btnSyncOnly.disabled = true;
    btnPublish.disabled = true;

    const payload =
      currentMode === "recent"
        ? {
            category: recentCategory,
            publish,
            recentTokens: Array.from(selectedTokens),
            meta: collectMeta("recent"),
          }
        : {
            category: dropCategory,
            publish,
            files: droppedFiles.map(({ name, dataUrl }) => ({ name, dataUrl })),
            meta: collectMeta("drop"),
          };

    try {
      const data = await postStream("/__api/upload", payload);
      const lines = Array.isArray(data.logs) ? data.logs : [];
      if (data.ok) {
        logBox.className = "log-box log-ok";
        const summary = data.pushed
          ? `完了！${data.count} 枚を追加し、GitHub (origin/main) へ公開しました。`
          : `完了！${data.count} 枚をローカルに追加＆同期しました。`;
        logBox.textContent = `${summary}\n\n${lines.join("\n")}`;
        showSavingsBanner(data.beforeBytes, data.afterBytes, data.savedPct, data.count);
        playDoneChime();
        showToast(summary);
        if (currentMode === "recent") {
          selectedTokens.clear();
          await loadRecent(false);
        } else {
          droppedFiles = [];
          renderDropGrid();
        }
        await loadExistingNames();
        if (publishedItems.length > 0) await loadPublished();
      } else {
        logBox.className = "log-box log-err";
        logBox.textContent = `エラー: ${data.error || "不明なエラー"}\n\n${lines.join("\n")}`;
      }
    } catch (err) {
      logBox.className = "log-box log-err";
      logBox.textContent = `通信エラー: ${err.message}`;
    } finally {
      updateActionBar();
    }
  }

  async function runManage(action) {
    const list = Array.from(selectedPublished);
    if (list.length === 0) return;
    const targetCat = manageMoveTarget.value;
    const confirmMsg =
      action === "delete"
        ? `選択した ${list.length} 枚をギャラリーから削除し、サイトへ公開しますか？`
        : `選択した ${list.length} 枚を「${targetCat}」へ移動し、サイトへ公開しますか？`;
    if (!window.confirm(confirmMsg)) return;

    btnManageClear.disabled = true;
    btnManageMove.disabled = true;
    btnManageDelete.disabled = true;

    try {
      const data = await postStream("/__api/manage", {
        action,
        items: list,
        targetCategory: targetCat,
        publish: true,
      });
      const lines = Array.isArray(data.logs) ? data.logs : [];
      if (data.ok) {
        logBox.className = "log-box log-ok";
        const summary =
          action === "delete"
            ? `完了！${data.count} 枚を削除してサイトへ反映しました。`
            : `完了！${data.count} 枚を ${targetCat} へ移動して反映しました。`;
        logBox.textContent = `${summary}\n\n${lines.join("\n")}`;
        playDoneChime();
        showToast(summary);
        selectedPublished.clear();
        await loadPublished();
        await loadExistingNames();
        await loadRecent(false);
      } else {
        logBox.className = "log-box log-err";
        logBox.textContent = `エラー: ${data.error || "不明なエラー"}\n\n${lines.join("\n")}`;
      }
    } catch (err) {
      logBox.className = "log-box log-err";
      logBox.textContent = `通信エラー: ${err.message}`;
    } finally {
      updateActionBar();
    }
  }

  // #7 Sound Chime (Web Audio Cmaj9) & Compression Savings Summary
  const SOUND_KEY = "sonido_uploader_sound_v1";
  let soundEnabled = true;
  try {
    soundEnabled = localStorage.getItem(SOUND_KEY) !== "0";
  } catch {}
  const btnSoundToggle = document.getElementById("btn-sound-toggle");
  const savingsBanner = document.getElementById("savings-banner");

  function syncSoundBtn() {
    if (!btnSoundToggle) return;
    btnSoundToggle.setAttribute("aria-pressed", soundEnabled ? "true" : "false");
    btnSoundToggle.textContent = soundEnabled ? "🔔 通知音 ON" : "🔕 通知音 OFF";
  }
  syncSoundBtn();
  if (btnSoundToggle) {
    btnSoundToggle.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      try {
        localStorage.setItem(SOUND_KEY, soundEnabled ? "1" : "0");
      } catch {}
      syncSoundBtn();
      if (soundEnabled) playDoneChime();
    });
  }

  function playDoneChime() {
    if (!soundEnabled) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ac = new AC();
      const notes = [523.25, 659.25, 783.99, 1174.66]; // C5, E5, G5, D6
      notes.forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "sine";
        const start = ac.currentTime + i * 0.065;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.06, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.45);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(start);
        osc.stop(start + 0.48);
      });
      setTimeout(() => ac.close().catch(() => {}), 900);
    } catch {}
  }

  function showSavingsBanner(beforeBytes, afterBytes, savedPct, count) {
    if (!savingsBanner) return;
    if (!beforeBytes || !afterBytes) {
      savingsBanner.hidden = true;
      return;
    }
    const remainPct = Math.max(4, Math.min(100, Math.round((afterBytes / beforeBytes) * 100)));
    savingsBanner.hidden = false;
    savingsBanner.innerHTML = `<div class="savings-row"><span>WebP 最適化サマリー（${count} 枚）: <strong>${formatSize(beforeBytes)} → ${formatSize(afterBytes)}</strong></span><span><strong>-${savedPct}% 削減</strong></span></div><div class="savings-track" aria-hidden="true"><div class="savings-fill" style="width:${remainPct}%"></div></div>`;
  }

  // Sync Note articles only & Publish
  const btnSyncNotes = document.getElementById("btn-sync-notes");
  if (btnSyncNotes) {
    btnSyncNotes.addEventListener("click", async () => {
      btnSyncNotes.disabled = true;
      if (savingsBanner) savingsBanner.hidden = true;
      try {
        const data = await postStream("/__api/sync-source", { source: "notes", publish: true });
        const lines = Array.isArray(data.logs) ? data.logs : [];
        if (data.ok) {
          logBox.className = "log-box log-ok";
          const msg = data.pushed
            ? `Note 記事（${data.count || 0} 件）を同期して GitHub へ公開しました！`
            : `Note 記事を同期しました（新しい更新はありませんでした）。`;
          logBox.textContent = `${msg}\n\n${lines.join("\n")}`;
          playDoneChime();
          showToast(msg);
          if (window.__STUDIO_CMS__ && !window.__STUDIO_CMS__.hasUnsavedChanges()) {
            window.__STUDIO_CMS__.reload();
          }
        } else {
          logBox.className = "log-box log-err";
          logBox.textContent = `エラー: ${data.error || "Note 記事の同期に失敗しました"}\n\n${lines.join("\n")}`;
        }
      } catch (err) {
        logBox.className = "log-box log-err";
        logBox.textContent = `通信エラー: ${err.message}`;
      } finally {
        btnSyncNotes.disabled = false;
      }
    });
  }

  // #6 Sync All External Content (Films / Note / GitHub / Music) & Publish
  const btnSyncAll = document.getElementById("btn-sync-all");
  if (btnSyncAll) {
    btnSyncAll.addEventListener("click", async () => {
      btnSyncAll.disabled = true;
      if (savingsBanner) savingsBanner.hidden = true;
      try {
        const data = await postStream("/__api/sync-all", { publish: true });
        const lines = Array.isArray(data.logs) ? data.logs : [];
        if (data.ok) {
          logBox.className = "log-box log-ok";
          const msg = data.pushed
            ? "全コンテンツ（Films / Note / GitHub / Music）を同期して公開しました！"
            : "全コンテンツを同期しました（新しい更新はありませんでした）。";
          logBox.textContent = `${msg}\n\n${lines.join("\n")}`;
          playDoneChime();
          showToast(msg);
          if (window.__STUDIO_CMS__ && !window.__STUDIO_CMS__.hasUnsavedChanges()) {
            window.__STUDIO_CMS__.reload();
          }
        } else {
          logBox.className = "log-box log-err";
          logBox.textContent = `エラー: ${data.error || "同期に失敗しました"}\n\n${lines.join("\n")}`;
        }
      } catch (err) {
        logBox.className = "log-box log-err";
        logBox.textContent = `通信エラー: ${err.message}`;
      } finally {
        btnSyncAll.disabled = false;
      }
    });
  }

  // #10 Site Diagnostics (check-links) & OGP Regeneration
  const btnCheckLinks = document.getElementById("btn-check-links");
  const btnRefreshOgp = document.getElementById("btn-refresh-ogp");
  async function runStudioTool(tool, publish, btnEl, label) {
    if (!btnEl) return;
    btnEl.disabled = true;
    if (savingsBanner) savingsBanner.hidden = true;
    try {
      const data = await postStream("/__api/studio-tool", { tool, publish });
      const lines = Array.isArray(data.logs) ? data.logs : [];
      if (data.ok) {
        logBox.className = "log-box log-ok";
        const msg =
          tool === "check-links"
            ? "サイト診断＆外部リンク切れチェックに問題ありませんでした！"
            : data.pushed
              ? "全 11 ページの OGP 画像を再生成して GitHub へ公開しました！"
              : "OGP 画像を再生成しました（差分なし）。";
        logBox.textContent = `${msg}\n\n${lines.join("\n")}`;
        playDoneChime();
        showToast(msg);
      } else {
        logBox.className = "log-box log-err";
        logBox.textContent = `エラー (${label}): ${data.error || "処理に失敗しました"}\n\n${lines.join("\n")}`;
      }
    } catch (err) {
      logBox.className = "log-box log-err";
      logBox.textContent = `通信エラー: ${err.message}`;
    } finally {
      btnEl.disabled = false;
    }
  }
  if (btnCheckLinks) {
    btnCheckLinks.addEventListener("click", () => runStudioTool("check-links", false, btnCheckLinks, "サイト診断"));
  }
  if (btnRefreshOgp) {
    btnRefreshOgp.addEventListener("click", () => runStudioTool("generate-ogp", true, btnRefreshOgp, "OGP再生成"));
  }

  // #8 Graceful Local Server Shutdown
  const btnShutdown = document.getElementById("btn-shutdown");
  if (btnShutdown) {
    btnShutdown.addEventListener("click", async () => {
      if (!window.confirm("ローカルサーバー（127.0.0.1:8080）を終了しますか？")) return;
      btnShutdown.disabled = true;
      try {
        const res = await fetch("/__api/shutdown", {
          method: "POST",
          headers: { "X-Studio-Request": "1" },
        });
        const data = await res.json();
        if (data.ok) {
          document.body.innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center;color:#f5ebd2;font-family:Geist,'Noto Sans JP',sans-serif;"><div><h1 style="font-family:'Playfair Display',serif;margin:0 0 10px;">Server Stopped</h1><p style="color:rgba(255,255,255,.68);margin:0;">ローカルサーバーを安全に終了しました。このタブを閉じて構いません。</p></div></div>`;
        } else {
          showToast(data.error || "終了できませんでした");
          btnShutdown.disabled = false;
        }
      } catch {
        showToast("サーバーを終了しました");
      }
    });
  }

  // #5 Interactive Crop & 90-deg Rotate Editor in Preview Modal
  const cropToggleBtn = document.getElementById("preview-crop-toggle");
  const cropToolbar = document.getElementById("crop-toolbar");
  const cropCanvas = document.getElementById("crop-canvas");
  const cropCtx = cropCanvas.getContext("2d");
  const cropRatioEl = document.getElementById("crop-ratio");
  const previewHintEl = document.getElementById("preview-hint");

  let cropMode = false;
  let cropRot = 0; // 0, 90, 180, 270
  let cropImage = null;
  let cropRect = null; // { x, y, w, h } in canvas pixels
  let cropDragStart = null;

  function getRotatedDims() {
    if (!cropImage) return { w: 1, h: 1 };
    const swap = cropRot === 90 || cropRot === 270;
    return {
      w: swap ? cropImage.naturalHeight : cropImage.naturalWidth,
      h: swap ? cropImage.naturalWidth : cropImage.naturalHeight,
    };
  }

  function drawCropCanvas() {
    if (!cropImage) return;
    const { w: rw, h: rh } = getRotatedDims();
    const maxW = 920;
    const maxH = 480;
    const scale = Math.min(1, maxW / rw, maxH / rh);
    const cw = Math.max(1, Math.round(rw * scale));
    const ch = Math.max(1, Math.round(rh * scale));
    if (cropCanvas.width !== cw || cropCanvas.height !== ch) {
      cropCanvas.width = cw;
      cropCanvas.height = ch;
    }
    cropCtx.clearRect(0, 0, cw, ch);
    cropCtx.save();
    cropCtx.translate(cw / 2, ch / 2);
    cropCtx.rotate((cropRot * Math.PI) / 180);
    const drawW = cropRot === 90 || cropRot === 270 ? ch : cw;
    const drawH = cropRot === 90 || cropRot === 270 ? cw : ch;
    cropCtx.drawImage(cropImage, -drawW / 2, -drawH / 2, drawW, drawH);
    cropCtx.restore();

    if (cropRect && cropRect.w > 4 && cropRect.h > 4) {
      cropCtx.save();
      cropCtx.fillStyle = "rgba(0, 0, 0, 0.56)";
      cropCtx.fillRect(0, 0, cw, ch);
      cropCtx.clearRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
      cropCtx.beginPath();
      cropCtx.rect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
      cropCtx.clip();
      cropCtx.translate(cw / 2, ch / 2);
      cropCtx.rotate((cropRot * Math.PI) / 180);
      cropCtx.drawImage(cropImage, -drawW / 2, -drawH / 2, drawW, drawH);
      cropCtx.restore();

      cropCtx.strokeStyle = "#f5ebd2";
      cropCtx.lineWidth = 2;
      cropCtx.strokeRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
    }
  }

  function setCropMode(active) {
    cropMode = active;
    cropToolbar.hidden = !active;
    cropCanvas.hidden = !active;
    previewImg.hidden = active;
    cropToggleBtn.classList.toggle("btn-primary", active);
    previewHintEl.textContent = active
      ? "画像上をドラッグしてトリミング範囲を指定 · 90°回転してドロップ一覧へ追加"
      : "← / → で前後切替 · Space で採用トグル · Esc で閉じる";
    if (active) {
      cropRot = 0;
      cropRect = null;
      const img = new Image();
      img.onload = () => {
        cropImage = img;
        drawCropCanvas();
      };
      img.src = previewImg.src;
    }
  }

  cropToggleBtn.addEventListener("click", () => setCropMode(!cropMode));
  document.getElementById("preview-close").addEventListener("click", () => setCropMode(false));
  document.getElementById("preview-prev").addEventListener("click", () => { if (cropMode) setCropMode(false); });
  document.getElementById("preview-next").addEventListener("click", () => { if (cropMode) setCropMode(false); });

  document.getElementById("crop-rot-left").addEventListener("click", () => {
    cropRot = (cropRot + 270) % 360;
    cropRect = null;
    drawCropCanvas();
  });
  document.getElementById("crop-rot-right").addEventListener("click", () => {
    cropRot = (cropRot + 90) % 360;
    cropRect = null;
    drawCropCanvas();
  });
  document.getElementById("crop-reset").addEventListener("click", () => {
    cropRot = 0;
    cropRect = null;
    cropRatioEl.value = "free";
    drawCropCanvas();
  });

  function getCanvasPoint(e) {
    const rect = cropCanvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(cropCanvas.width, ((e.clientX - rect.left) / rect.width) * cropCanvas.width)),
      y: Math.max(0, Math.min(cropCanvas.height, ((e.clientY - rect.top) / rect.height) * cropCanvas.height)),
    };
  }

  cropCanvas.addEventListener("pointerdown", (e) => {
    if (!cropMode) return;
    cropCanvas.setPointerCapture(e.pointerId);
    cropDragStart = getCanvasPoint(e);
    cropRect = { x: cropDragStart.x, y: cropDragStart.y, w: 0, h: 0 };
  });

  cropCanvas.addEventListener("pointermove", (e) => {
    if (!cropDragStart) return;
    const pt = getCanvasPoint(e);
    let dx = pt.x - cropDragStart.x;
    let dy = pt.y - cropDragStart.y;
    const ratioMap = { "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1 };
    const r = ratioMap[cropRatioEl.value];
    if (r) {
      const signY = dy < 0 ? -1 : 1;
      dy = (Math.abs(dx) / r) * signY;
    }
    const x = dx < 0 ? Math.max(0, cropDragStart.x + dx) : cropDragStart.x;
    const y = dy < 0 ? Math.max(0, cropDragStart.y + dy) : cropDragStart.y;
    const w = Math.min(cropCanvas.width - x, Math.abs(dx));
    const h = Math.min(cropCanvas.height - y, Math.abs(dy));
    cropRect = { x, y, w, h };
    drawCropCanvas();
  });

  cropCanvas.addEventListener("pointerup", () => {
    cropDragStart = null;
  });

  document.getElementById("crop-apply").addEventListener("click", () => {
    if (!cropImage) return;
    const { w: rw, h: rh } = getRotatedDims();
    const fullCanvas = document.createElement("canvas");
    fullCanvas.width = rw;
    fullCanvas.height = rh;
    const fctx = fullCanvas.getContext("2d");
    fctx.translate(rw / 2, rh / 2);
    fctx.rotate((cropRot * Math.PI) / 180);
    fctx.drawImage(cropImage, -cropImage.naturalWidth / 2, -cropImage.naturalHeight / 2);

    let sx = 0, sy = 0, sw = rw, sh = rh;
    if (cropRect && cropRect.w > 8 && cropRect.h > 8) {
      const rx = rw / cropCanvas.width;
      const ry = rh / cropCanvas.height;
      sx = Math.round(cropRect.x * rx);
      sy = Math.round(cropRect.y * ry);
      sw = Math.max(16, Math.round(cropRect.w * rx));
      sh = Math.max(16, Math.round(cropRect.h * ry));
    }

    const outCanvas = document.createElement("canvas");
    outCanvas.width = sw;
    outCanvas.height = sh;
    outCanvas.getContext("2d").drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    const dataUrl = outCanvas.toDataURL("image/png");
    const srcItem = previewList[previewIndex];
    const origName = (srcItem && srcItem.name) || "edited.png";
    const stem = origName.replace(/\.[^.]+$/, "");
    const editedName = `${stem}_edit.png`;
    const approxBytes = Math.round((dataUrl.length * 3) / 4);
    droppedFiles.push({
      name: editedName,
      dataUrl,
      size: approxBytes,
      isDuplicate: existingBaseNames.has(stripExtLower(editedName)),
    });
    setCropMode(false);
    closePreview();
    if (currentMode !== "drop") {
      document.querySelector('.mode-tab[data-mode="drop"]').click();
    }
    renderDropGrid();
    showToast(`編集版「${editedName}」をドロップ一覧に追加しました`);
  });

  btnSyncOnly.addEventListener("click", () => runUpload(false));
  btnPublish.addEventListener("click", () => runUpload(true));
  btnManageMove.addEventListener("click", () => runManage("move"));
  btnManageDelete.addEventListener("click", () => runManage("delete"));

  window.__STUDIO_HOST__ = {
    postStream,
    showToast,
    playDoneChime,
    escapeHtml,
    logBox,
    loadPublished,
    loadExistingNames,
  };

  syncMetaBoxes();
  Promise.all([loadConfig(), loadExistingNames()]).then(() => loadRecent(false));
})();
