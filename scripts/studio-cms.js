(function () {
  const host = window.__STUDIO_HOST__;
  if (!host) return;

  const { postStream, showToast, playDoneChime, escapeHtml, logBox, loadPublished } = host;

  const panelAbout = document.getElementById("panel-about");
  const panelLinksMusic = document.getElementById("panel-links-music");
  const panelFilmsMovie = document.getElementById("panel-films-movie");
  const mediaMetaModal = document.getElementById("media-meta-modal");
  const diffModal = document.getElementById("cms-diff-modal");

  const PLATFORM_IDS = [
    "x",
    "github",
    "note",
    "bluesky",
    "youtube",
    "twitch",
    "letterboxd",
    "vrchat",
  ];
  const RATING_OPTIONS = [
    { value: "", label: "未評価" },
    { value: "5.0", label: "★★★★★ (5.0)" },
    { value: "4.5", label: "★★★★½ (4.5)" },
    { value: "4.0", label: "★★★★ (4.0)" },
    { value: "3.5", label: "★★★½ (3.5)" },
    { value: "3.0", label: "★★★ (3.0)" },
    { value: "2.5", label: "★★½ (2.5)" },
    { value: "2.0", label: "★★ (2.0)" },
    { value: "1.5", label: "★½ (1.5)" },
    { value: "1.0", label: "★ (1.0)" },
    { value: "0.5", label: "½ (0.5)" },
  ];
  const MOVIE_CATEGORIES = ["FF14", "LoL", "VRChat", "Video"];

  let siteData = null;
  let isLoading = false;
  let isSaving = false;

  const dirty = {
    about: false,
    links: false,
    music: false,
    films: false,
    movies: false,
  };

  function hasAnyDirty() {
    return Object.values(dirty).some(Boolean);
  }

  function syncTabDirtyDots() {
    const map = {
      about: dirty.about,
      "links-music": dirty.links || dirty.music,
      "films-movie": dirty.films || dirty.movies,
    };
    Object.entries(map).forEach(([mode, isDirty]) => {
      const tab = document.querySelector(`.mode-tab[data-mode="${mode}"]`);
      if (tab) tab.classList.toggle("is-dirty", Boolean(isDirty));
    });
  }

  function setDirty(key, flag) {
    if (!(key in dirty)) return;
    dirty[key] = Boolean(flag);
    const badge = document.querySelector(`[data-dirty-badge="${key}"]`);
    if (badge) badge.hidden = !dirty[key];
    syncTabDirtyDots();
  }

  window.addEventListener("beforeunload", (e) => {
    if (!hasAnyDirty()) return;
    e.preventDefault();
    e.returnValue = "";
  });

  // Editable copies
  let aboutDraft = null;
  let linksDraft = [];
  let musicDraft = [];

  // Films / Movie selection state
  let filmSearch = "";
  let selectedFilmUrl = "";
  let movieSearch = "";
  let selectedMovieId = "";

  // Media meta modal state
  let activeMediaMeta = null; // { category, relPath }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  async function loadSiteData(force) {
    if (isLoading) return;
    if (siteData && !force) return;
    isLoading = true;
    try {
      const res = await fetch("/__api/site-data");
      const data = await res.json();
      if (!data.ok) {
        showToast(`データ読込失敗: ${data.error || "不明なエラー"}`);
        return;
      }
      siteData = data;
      aboutDraft = {
        subtitle: data.site.subtitle || "",
        about: data.site.about || "",
        aboutFavorites: clone(data.site.aboutFavorites || []),
        aboutEnvironment: clone(data.site.aboutEnvironment || []),
        aboutFf14: clone(data.site.aboutFf14 || []),
        aboutVrchat: clone(data.site.aboutVrchat || []),
      };
      vrchatAvatarsDraft = clone(data.vrchatAvatars || []);
      linksDraft = clone(data.platforms || []);
      musicDraft = clone(data.site.playlists || []);
      Object.keys(dirty).forEach((k) => {
        dirty[k] = false;
      });
      syncTabDirtyDots();

      if (!selectedFilmUrl && data.films.length > 0) {
        selectedFilmUrl = data.films[0].url;
      }
      if (!selectedMovieId && data.movies.length > 0) {
        selectedMovieId = data.movies[0].id;
      }

      renderAboutPanel();
      renderLinksMusicPanel();
      renderFilmsMoviePanel();
    } catch (err) {
      showToast(`通信エラー: ${err.message}`);
    } finally {
      isLoading = false;
    }
  }

  async function saveSection(section, payload, publish, onSuccess) {
    if (isSaving) return;
    isSaving = true;
    document.querySelectorAll("[data-cms-save]").forEach((b) => {
      b.disabled = true;
    });

    try {
      const data = await postStream("/__api/site-data", { section, payload, publish });
      const lines = Array.isArray(data.logs) ? data.logs : [];
      if (data.ok) {
        logBox.className = "log-box log-ok";
        const msg = data.pushed
          ? `完了！${section} を保存して GitHub (origin/main) へ公開しました。`
          : `完了！${section} をローカル（data.js）に保存しました。`;
        logBox.textContent = `${msg}\n\n${lines.join("\n")}`;
        playDoneChime();
        showToast(msg);
        if (section in dirty) setDirty(section, false);
        await loadSiteData(true);
        if (typeof onSuccess === "function") await onSuccess();
      } else {
        logBox.className = "log-box log-err";
        logBox.textContent = `エラー: ${data.error || "保存に失敗しました"}\n\n${lines.join("\n")}`;
      }
    } catch (err) {
      logBox.className = "log-box log-err";
      logBox.textContent = `通信エラー: ${err.message}`;
    } finally {
      isSaving = false;
      document.querySelectorAll("[data-cms-save], [data-cms-sync]").forEach((b) => {
        b.disabled = false;
      });
    }
  }

  async function syncSource(source, publish) {
    if (isSaving) return;
    if (hasAnyDirty() && !window.confirm("未保存の編集があります。破棄して同期を実行しますか？")) {
      return;
    }
    isSaving = true;
    document.querySelectorAll("[data-cms-save], [data-cms-sync]").forEach((b) => {
      b.disabled = true;
    });

    try {
      const data = await postStream("/__api/sync-source", { source, publish });
      const lines = Array.isArray(data.logs) ? data.logs : [];
      if (data.ok) {
        logBox.className = "log-box log-ok";
        const label = source.toUpperCase();
        const msg = data.pushed
          ? `完了！${label}（${data.count || 0} 件）を同期して GitHub へ公開しました。`
          : data.hasChanged
            ? `完了！${label}（${data.count || 0} 件）をローカルへ同期しました。`
            : `${label} はすでに最新でした（変更なし）。`;
        logBox.textContent = `${msg}\n\n${lines.join("\n")}`;
        playDoneChime();
        showToast(msg);
        await loadSiteData(true);
      } else {
        logBox.className = "log-box log-err";
        logBox.textContent = `エラー: ${data.error || "同期に失敗しました"}\n\n${lines.join("\n")}`;
      }
    } catch (err) {
      logBox.className = "log-box log-err";
      logBox.textContent = `通信エラー: ${err.message}`;
    } finally {
      isSaving = false;
      document.querySelectorAll("[data-cms-save], [data-cms-sync]").forEach((b) => {
        b.disabled = false;
      });
    }
  }

  /* ======================== Shared List & Drag Helpers ======================== */
  function mutateListOrder(list, idx, act) {
    if (!Array.isArray(list) || idx < 0 || idx >= list.length) return false;
    if (act === "up" && idx > 0) {
      [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
      return true;
    }
    if (act === "down" && idx < list.length - 1) {
      [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
      return true;
    }
    if (act === "del") {
      list.splice(idx, 1);
      return true;
    }
    return false;
  }

  function bindDragReorder(container, resolveItem, onReorder) {
    let state = null;
    let allowDrag = false;
    container.addEventListener("pointerdown", (e) => {
      allowDrag = Boolean(e.target && e.target.closest && e.target.closest(".cms-drag-handle"));
    });
    container.addEventListener("pointerup", () => {
      allowDrag = false;
    });
    container.addEventListener("dragstart", (e) => {
      if (!allowDrag) {
        e.preventDefault();
        return;
      }
      const info = resolveItem(e.target);
      if (!info) return;
      state = { group: info.group, fromIdx: info.idx };
      e.dataTransfer.effectAllowed = "move";
    });
    container.addEventListener("dragover", (e) => {
      const info = resolveItem(e.target);
      if (!info || !state || state.group !== info.group) return;
      e.preventDefault();
      info.el.classList.add("is-drag-over");
    });
    container.addEventListener("dragleave", (e) => {
      const info = resolveItem(e.target);
      if (info) info.el.classList.remove("is-drag-over");
    });
    container.addEventListener("drop", (e) => {
      const info = resolveItem(e.target);
      if (!info || !state || state.group !== info.group) return;
      e.preventDefault();
      info.el.classList.remove("is-drag-over");
      const fromIdx = state.fromIdx;
      const toIdx = info.idx;
      state = null;
      if (fromIdx !== toIdx) onReorder(info.group, fromIdx, toIdx);
    });
    container.addEventListener("dragend", () => {
      state = null;
      container.querySelectorAll(".is-drag-over").forEach((el) => el.classList.remove("is-drag-over"));
    });
  }

  /* ======================== 1. About / Site ======================== */

  function getAboutKvList(kind) {
    if (!aboutDraft) return null;
    if (kind === "fav") return aboutDraft.aboutFavorites;
    if (kind === "env") return aboutDraft.aboutEnvironment;
    if (kind === "ff14") return aboutDraft.aboutFf14;
    if (kind === "vrchat") return aboutDraft.aboutVrchat;
    return null;
  }

  function renderKvRows(list, kind, withUrl = false) {
    return list
      .map(
        (item, idx) => `
        <div class="cms-kv-row ${withUrl ? "cms-kv-row-url" : ""}" draggable="true" data-kv-kind="${kind}" data-kv-idx="${idx}">
          <span class="cms-drag-handle" title="ドラッグして並び替え" aria-hidden="true">⋮⋮</span>
          <input type="text" class="cms-input" data-kv-field="label" value="${escapeHtml(item.label)}" placeholder="ラベル (例: Name)" />
          <input type="text" class="cms-input" data-kv-field="value" value="${escapeHtml(item.value)}" placeholder="値 (「 · 」区切りでタグ表示)" />
          ${withUrl ? `<input type="url" class="cms-input" data-kv-field="url" value="${escapeHtml(item.url || "")}" placeholder="リンク URL (任意)" />` : ""}
          <div class="cms-row-btns">
            <button type="button" class="btn cms-mini-btn" data-kv-act="up" ${idx === 0 ? "disabled" : ""} title="上へ">↑</button>
            <button type="button" class="btn cms-mini-btn" data-kv-act="down" ${idx === list.length - 1 ? "disabled" : ""} title="下へ">↓</button>
            <button type="button" class="btn btn-danger cms-mini-btn" data-kv-act="del" title="削除">×</button>
          </div>
        </div>
      `
      )
      .join("");
  }

  let vrchatAvatarsDraft = [];

  const AVATAR_ACCENT_PRESETS = [
    { label: "アイボリー", value: "rgba(218, 206, 184, 0.24)", hex: "#daceb8" },
    { label: "ベージュ", value: "rgba(235, 204, 186, 0.26)", hex: "#ebccba" },
    { label: "インディゴ", value: "rgba(124, 144, 224, 0.28)", hex: "#7c90e0" },
    { label: "ピンク", value: "rgba(244, 174, 204, 0.28)", hex: "#f4aecc" },
    { label: "ピーチ", value: "rgba(244, 198, 178, 0.26)", hex: "#f4c6b2" },
    { label: "ラベンダー", value: "rgba(192, 186, 242, 0.28)", hex: "#c0baf2" },
    { label: "エメラルド", value: "rgba(140, 226, 196, 0.26)", hex: "#8ce2c4" },
  ];

  let aboutAvatarPending = {
    target: "vrchat",
    name: "",
    accent: "rgba(245, 235, 210, 0.24)",
    addToProfileTag: true,
    dataUrl: "",
    fileName: "",
  };

  function buildAboutPreviewHtml() {
    if (!aboutDraft) return "";
    const renderPreviewRows = (rows, limit = 6) =>
      (rows || [])
        .filter((r) => r.label)
        .slice(0, limit)
        .map((r) => {
          if (r.url) {
            return `<div class="cms-preview-kv"><span style="color:var(--ink-muted)">${escapeHtml(r.label)}</span><span class="cms-preview-tag" style="color:var(--ivory);border-color:rgba(245,235,210,0.35)">${escapeHtml(r.value || r.url)} ↗</span></div>`;
          }
          const tags = String(r.value || "")
            .split(/\s*·\s*/)
            .filter(Boolean)
            .map((t) => `<span class="cms-preview-tag">${escapeHtml(t)}</span>`)
            .join("");
          return `<div class="cms-preview-kv"><span style="color:var(--ink-muted)">${escapeHtml(r.label)}</span><div class="cms-preview-tags">${tags || '<span style="color:var(--ink-muted)">—</span>'}</div></div>`;
        })
        .join("");
    const favRows = renderPreviewRows(aboutDraft.aboutFavorites, 6);
    const ff14Rows = renderPreviewRows(aboutDraft.aboutFf14, 6);
    const vrcRows = renderPreviewRows(aboutDraft.aboutVrchat, 6);
    return `
      <div class="cms-preview-kicker">Live Mini Preview · About</div>
      <h3 class="cms-preview-title">${escapeHtml(aboutDraft.subtitle || "Subtitle")}</h3>
      <p class="cms-preview-body">${escapeHtml(aboutDraft.about || "")}</p>
      ${favRows}
      ${ff14Rows ? `<div class="cms-preview-kicker" style="margin-top:10px;">FinalFantasy XIV</div>${ff14Rows}` : ""}
      ${vrcRows ? `<div class="cms-preview-kicker" style="margin-top:10px;">VRChat</div>${vrcRows}` : ""}
    `;
  }

  function updateAboutPreview() {
    const el = document.getElementById("cms-about-preview");
    if (el) el.innerHTML = buildAboutPreviewHtml();
  }

  function renderAboutPanel() {
    if (!panelAbout || !aboutDraft) return;
    panelAbout.innerHTML = `
      <div class="row">
        <div>
          <div style="font-weight:600;font-size:0.96rem;">About / Site 基本情報・Favorites・Environment <span class="cms-dirty-badge" data-dirty-badge="about" ${dirty.about ? "" : "hidden"}>未保存</span></div>
          <div class="cms-hint">Favorites や Environment の値は <code> · </code>（中黒）で区切るとサイト上でタグピル表示されます。</div>
        </div>
        <div class="row">
          <button type="button" class="btn" id="btn-cms-reload-about">再読込</button>
          <a href="./about.html" class="btn" target="_blank">About 確認 ↗</a>
        </div>
      </div>

      <div class="cms-section">
        <div class="field">
          <label for="cms-site-subtitle"><span>サイトサブタイトル（ヒーロー・ヘッダー説明）</span></label>
          <input type="text" id="cms-site-subtitle" class="cms-input" value="${escapeHtml(aboutDraft.subtitle)}" />
        </div>
        <div class="field" style="margin-top:12px;">
          <label for="cms-site-about"><span>About This Site 本文（改行可）</span></label>
          <textarea id="cms-site-about" class="cms-textarea" rows="4">${escapeHtml(aboutDraft.about)}</textarea>
        </div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:8px;">
          <strong class="cms-sec-title">Favorites（${aboutDraft.aboutFavorites.length} 件）</strong>
          <button type="button" class="btn cms-mini-btn" data-kv-add="fav">＋ 項目を追加</button>
        </div>
        <div class="cms-kv-list">${renderKvRows(aboutDraft.aboutFavorites, "fav")}</div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:8px;">
          <strong class="cms-sec-title">Environment（${aboutDraft.aboutEnvironment.length} 件）</strong>
          <button type="button" class="btn cms-mini-btn" data-kv-add="env">＋ 項目を追加</button>
        </div>
        <div class="cms-kv-list">${renderKvRows(aboutDraft.aboutEnvironment, "env")}</div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:8px;">
          <strong class="cms-sec-title">FinalFantasy XIV（${aboutDraft.aboutFf14.length} 件）</strong>
          <button type="button" class="btn cms-mini-btn" data-kv-add="ff14">＋ 項目を追加</button>
        </div>
        <div class="cms-kv-list">${renderKvRows(aboutDraft.aboutFf14, "ff14", true)}</div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:8px;">
          <strong class="cms-sec-title">VRChat（${aboutDraft.aboutVrchat.length} 件）</strong>
          <button type="button" class="btn cms-mini-btn" data-kv-add="vrchat">＋ 項目を追加</button>
        </div>
        <div class="cms-kv-list">${renderKvRows(aboutDraft.aboutVrchat, "vrchat", true)}</div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:8px;">
          <strong class="cms-sec-title">About 立ち絵アバター追加（D&amp;D・自動トリミング＆WebP最適化）</strong>
        </div>
        <div class="cms-avatar-form">
          <select id="cms-avatar-target" class="cms-input">
            <option value="vrchat" ${aboutAvatarPending.target === "vrchat" ? "selected" : ""}>VRChat ショーケースに追加</option>
            <option value="ff14" ${aboutAvatarPending.target === "ff14" ? "selected" : ""}>FF14 立ち絵を差し替え</option>
          </select>
          <input type="text" id="cms-avatar-name" class="cms-input" value="${escapeHtml(aboutAvatarPending.name)}" placeholder="アバター名 (VRChat用 例: 桔梗)" ${aboutAvatarPending.target === "ff14" ? "disabled" : ""} />
          <select id="cms-avatar-accent" class="cms-input" ${aboutAvatarPending.target === "ff14" ? "disabled" : ""}>
            <option value="rgba(245, 235, 210, 0.24)" ${aboutAvatarPending.accent === "rgba(245, 235, 210, 0.24)" ? "selected" : ""}>アイボリー</option>
            <option value="rgba(244, 174, 204, 0.28)" ${aboutAvatarPending.accent === "rgba(244, 174, 204, 0.28)" ? "selected" : ""}>パステルピンク</option>
            <option value="rgba(124, 144, 224, 0.28)" ${aboutAvatarPending.accent === "rgba(124, 144, 224, 0.28)" ? "selected" : ""}>インディゴブルー</option>
            <option value="rgba(192, 186, 242, 0.28)" ${aboutAvatarPending.accent === "rgba(192, 186, 242, 0.28)" ? "selected" : ""}>ラベンダー</option>
            <option value="rgba(244, 198, 178, 0.26)" ${aboutAvatarPending.accent === "rgba(244, 198, 178, 0.26)" ? "selected" : ""}>ピーチ</option>
          </select>
        </div>
        <div class="cms-avatar-drop" id="cms-avatar-drop" style="--av-glow:${escapeHtml(aboutAvatarPending.accent)}" tabindex="0">
          ${aboutAvatarPending.dataUrl ? `<img src="${aboutAvatarPending.dataUrl}" alt="プレビュー" class="cms-avatar-preview" /><span>${escapeHtml(aboutAvatarPending.fileName || "選択済み")}（クリックで変更）</span>` : `<span>ここに透過 PNG / WebP をドラッグ＆ドロップ、またはクリックして選択</span>`}
          <input type="file" id="cms-avatar-file" accept="image/png,image/webp,image/jpeg" hidden />
        </div>
        ${aboutAvatarPending.target === "vrchat" ? `<label class="cms-checkbox-row"><input type="checkbox" id="cms-avatar-auto-tag" ${aboutAvatarPending.addToProfileTag ? "checked" : ""} /><span>VRChat プロフィールの <code>Avatar</code> 一覧にも名前を自動追記する</span></label>` : ""}
        <div class="cms-actions" style="margin-top:10px;">
          <button type="button" class="btn" id="btn-cms-avatar-local" ${aboutAvatarPending.dataUrl ? "" : "disabled"}>立ち絵をローカル追加</button>
          <button type="button" class="btn btn-primary" id="btn-cms-avatar-publish" ${aboutAvatarPending.dataUrl ? "" : "disabled"}>立ち絵を追加して公開（Git Push）</button>
        </div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:8px;">
          <strong class="cms-sec-title">登録済み VRChat 立ち絵管理（${vrchatAvatarsDraft.length} 体・並び替え / 名前 / テーマ色 / 削除）</strong>
        </div>
        <div class="cms-avatar-manage-list">
          ${vrchatAvatarsDraft
            .map(
              (av, idx) => `
              <div class="cms-avatar-manage-row" data-av-idx="${idx}">
                <div class="cms-avatar-manage-stage" style="--av-glow:${escapeHtml(av.accent || "rgba(245, 235, 210, 0.24)")}">
                  <img src="${escapeHtml(av.src)}" alt="" class="cms-avatar-manage-thumb" />
                </div>
                <input type="text" class="cms-input" data-av-field="name" value="${escapeHtml(av.name)}" placeholder="アバター名" />
                <div class="cms-avatar-accent-wrap">
                  <div class="cms-accent-swatches">
                    ${AVATAR_ACCENT_PRESETS.map(
                      (p) => `<button type="button" class="cms-accent-swatch${av.accent === p.value ? " is-active" : ""}" data-av-swatch="${escapeHtml(p.value)}" style="background:${p.hex}" title="${p.label}"></button>`
                    ).join("")}
                  </div>
                  <input type="text" class="cms-input cms-accent-input" data-av-field="accent" value="${escapeHtml(av.accent || "")}" placeholder="rgba(...)" />
                </div>
                <div class="cms-row-btns">
                  <button type="button" class="btn cms-mini-btn" data-av-act="up" ${idx === 0 ? "disabled" : ""} title="上へ">↑</button>
                  <button type="button" class="btn cms-mini-btn" data-av-act="down" ${idx === vrchatAvatarsDraft.length - 1 ? "disabled" : ""} title="下へ">↓</button>
                  <button type="button" class="btn btn-danger cms-mini-btn" data-av-act="del" ${vrchatAvatarsDraft.length <= 1 ? "disabled" : ""} title="削除">×</button>
                </div>
              </div>
            `
            )
            .join("")}
        </div>
        <div class="cms-actions" style="margin-top:10px;">
          <button type="button" class="btn" id="btn-cms-av-manage-local">立ち絵構成をローカル保存</button>
          <button type="button" class="btn btn-primary" id="btn-cms-av-manage-publish">立ち絵構成を保存して公開（Git Push）</button>
        </div>
      </div>

      <div class="cms-preview-card" id="cms-about-preview">${buildAboutPreviewHtml()}</div>

      <div class="cms-actions">
        <button type="button" class="btn" data-cms-diff="about">差分を確認</button>
        <button type="button" class="btn" data-cms-save="about" data-publish="0">ローカルに保存</button>
        <button type="button" class="btn btn-primary" data-cms-save="about" data-publish="1">保存して公開（Git Push）</button>
      </div>
    `;
  }

  if (panelAbout) {
    panelAbout.addEventListener("input", (e) => {
      if (!aboutDraft) return;
      if (e.target.id === "cms-site-subtitle") {
        aboutDraft.subtitle = e.target.value;
        setDirty("about", true);
        updateAboutPreview();
        return;
      }
      if (e.target.id === "cms-site-about") {
        aboutDraft.about = e.target.value;
        setDirty("about", true);
        updateAboutPreview();
        return;
      }
      if (e.target.id === "cms-avatar-name") {
        aboutAvatarPending.name = e.target.value;
        return;
      }
      if (e.target.id === "cms-avatar-target") {
        aboutAvatarPending.target = e.target.value;
        renderAboutPanel();
        return;
      }
      if (e.target.id === "cms-avatar-accent") {
        aboutAvatarPending.accent = e.target.value;
        return;
      }
      const avRow = e.target.closest("[data-av-idx]");
      if (avRow && e.target.dataset.avField) {
        const avIdx = Number(avRow.dataset.avIdx);
        if (vrchatAvatarsDraft[avIdx]) {
          vrchatAvatarsDraft[avIdx][e.target.dataset.avField] = e.target.value;
          if (e.target.dataset.avField === "accent") {
            const stage = avRow.querySelector(".cms-avatar-manage-stage");
            if (stage) stage.style.setProperty("--av-glow", e.target.value || "rgba(245, 235, 210, 0.24)");
          }
        }
        return;
      }
      const row = e.target.closest("[data-kv-kind]");
      if (!row) return;
      const list = getAboutKvList(row.dataset.kvKind);
      const idx = Number(row.dataset.kvIdx);
      const field = e.target.dataset.kvField;
      if (list && list[idx] && field) {
        list[idx][field] = e.target.value;
        setDirty("about", true);
        updateAboutPreview();
      }
    });

    const loadAvatarFile = (file) => {
      if (!file || !/^image\/(png|webp|jpeg)$/i.test(file.type)) {
        showToast("PNG / WebP / JPEG 画像を選択してください。");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        aboutAvatarPending.dataUrl = String(reader.result || "");
        aboutAvatarPending.fileName = file.name;
        renderAboutPanel();
      };
      reader.readAsDataURL(file);
    };

    panelAbout.addEventListener("change", (e) => {
      if (e.target.id === "cms-avatar-file" && e.target.files?.[0]) {
        loadAvatarFile(e.target.files[0]);
      } else if (e.target.id === "cms-avatar-target") {
        aboutAvatarPending.target = e.target.value;
        renderAboutPanel();
      } else if (e.target.id === "cms-avatar-accent") {
        aboutAvatarPending.accent = e.target.value;
        const drop = document.getElementById("cms-avatar-drop");
        if (drop) drop.style.setProperty("--av-glow", aboutAvatarPending.accent);
      } else if (e.target.id === "cms-avatar-auto-tag") {
        aboutAvatarPending.addToProfileTag = Boolean(e.target.checked);
      }
    });

    panelAbout.addEventListener("dragover", (e) => {
      const drop = e.target.closest("#cms-avatar-drop");
      if (!drop) return;
      e.preventDefault();
      drop.classList.add("is-drag-over");
    });

    panelAbout.addEventListener("dragleave", (e) => {
      const drop = e.target.closest("#cms-avatar-drop");
      if (drop) drop.classList.remove("is-drag-over");
    });

    panelAbout.addEventListener("drop", (e) => {
      const drop = e.target.closest("#cms-avatar-drop");
      if (!drop) return;
      e.preventDefault();
      drop.classList.remove("is-drag-over");
      const file = e.dataTransfer?.files?.[0];
      if (file) loadAvatarFile(file);
    });

    window.addEventListener("paste", (e) => {
      if (panelAbout.hidden) return;
      const activeTag = document.activeElement ? document.activeElement.tagName : "";
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
      const items = e.clipboardData && e.clipboardData.items ? Array.from(e.clipboardData.items) : [];
      const imgItem = items.find((it) => it.type && it.type.startsWith("image/"));
      if (!imgItem) return;
      const blob = imgItem.getAsFile();
      if (!blob) return;
      e.preventDefault();
      const ext = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png";
      const file = new File([blob], `clipboard_avatar.${ext}`, { type: blob.type });
      loadAvatarFile(file);
      showToast("クリップボードから立ち絵画像を貼り付けました");
    });

    bindDragReorder(
      panelAbout,
      (target) => {
        const row = target.closest("[data-kv-kind]");
        return row ? { el: row, group: row.dataset.kvKind, idx: Number(row.dataset.kvIdx) } : null;
      },
      (group, fromIdx, toIdx) => {
        const list = getAboutKvList(group);
        if (!list) return;
        const [moved] = list.splice(fromIdx, 1);
        list.splice(toIdx, 0, moved);
        setDirty("about", true);
        renderAboutPanel();
      }
    );

    panelAbout.addEventListener("click", async (e) => {
      if (e.target.closest("#cms-avatar-drop")) {
        const fileInput = document.getElementById("cms-avatar-file");
        if (fileInput) fileInput.click();
        return;
      }
      if (e.target.id === "btn-cms-avatar-local" || e.target.id === "btn-cms-avatar-publish") {
        const publish = e.target.id === "btn-cms-avatar-publish";
        if (aboutAvatarPending.target === "vrchat" && !aboutAvatarPending.name.trim()) {
          showToast("アバター名を入力してください。");
          return;
        }
        if (!aboutAvatarPending.dataUrl) {
          showToast("立ち絵画像を選択してください。");
          return;
        }
        try {
          const data = await runNdjsonRequest(
            "/__api/about-avatar?stream=1",
            {
              target: aboutAvatarPending.target,
              name: aboutAvatarPending.name.trim(),
              accent: aboutAvatarPending.accent,
              addToProfileTag: aboutAvatarPending.addToProfileTag,
              dataUrl: aboutAvatarPending.dataUrl,
              publish,
            },
            { defaultLogsMessage: "立ち絵アバターを追加しました。" }
          );
          if (data?.ok) {
            aboutAvatarPending.dataUrl = "";
            aboutAvatarPending.fileName = "";
            aboutAvatarPending.name = "";
            await loadSiteData(true);
            showToast(data.pushed ? "立ち絵を追加して Git Push しました！" : "立ち絵をローカルに追加しました。");
          } else {
            showToast(`失敗: ${data?.error || "不明なエラー"}`);
          }
        } catch (err) {
          showToast(`通信エラー: ${err.message}`);
        }
        return;
      }
      const swatchBtn = e.target.closest("[data-av-swatch]");
      if (swatchBtn) {
        const avRow = swatchBtn.closest("[data-av-idx]");
        const avIdx = avRow ? Number(avRow.dataset.avIdx) : -1;
        const val = swatchBtn.getAttribute("data-av-swatch");
        if (avIdx >= 0 && vrchatAvatarsDraft[avIdx] && val) {
          vrchatAvatarsDraft[avIdx].accent = val;
          renderAboutPanel();
        }
        return;
      }
      const avActBtn = e.target.closest("[data-av-act]");
      if (avActBtn) {
        const avRow = avActBtn.closest("[data-av-idx]");
        if (avRow && mutateListOrder(vrchatAvatarsDraft, Number(avRow.dataset.avIdx), avActBtn.dataset.avAct)) {
          renderAboutPanel();
        }
        return;
      }
      if (e.target.id === "btn-cms-av-manage-local" || e.target.id === "btn-cms-av-manage-publish") {
        const publish = e.target.id === "btn-cms-av-manage-publish";
        try {
          const data = await runNdjsonRequest(
            "/__api/about-avatar-manage?stream=1",
            { avatars: vrchatAvatarsDraft, publish },
            { defaultLogsMessage: "VRChat 立ち絵構成を更新しました。" }
          );
          if (data?.ok) {
            await loadSiteData(true);
            showToast(data.pushed ? "立ち絵構成を保存して Git Push しました！" : "立ち絵構成をローカルに保存しました。");
          } else {
            showToast(`失敗: ${data?.error || "不明なエラー"}`);
          }
        } catch (err) {
          showToast(`通信エラー: ${err.message}`);
        }
        return;
      }
      if (e.target.id === "btn-cms-reload-about") {
        if (dirty.about && !window.confirm("About の未保存の変更を破棄して再読込しますか？")) return;
        loadSiteData(true);
        return;
      }
      const addBtn = e.target.closest("[data-kv-add]");
      if (addBtn && aboutDraft) {
        const list = getAboutKvList(addBtn.dataset.kvAdd);
        if (list) {
          list.push({ label: "", value: "" });
          setDirty("about", true);
          renderAboutPanel();
        }
        return;
      }
      const actBtn = e.target.closest("[data-kv-act]");
      if (actBtn && aboutDraft) {
        const row = actBtn.closest("[data-kv-kind]");
        const list = getAboutKvList(row.dataset.kvKind);
        if (list && mutateListOrder(list, Number(row.dataset.kvIdx), actBtn.dataset.kvAct)) {
          setDirty("about", true);
          renderAboutPanel();
        }
        return;
      }
      const diffBtn = e.target.closest('[data-cms-diff="about"]');
      if (diffBtn) {
        openDiffModal("about");
        return;
      }
      const saveBtn = e.target.closest('[data-cms-save="about"]');
      if (saveBtn && aboutDraft) {
        saveSection("about", aboutDraft, saveBtn.dataset.publish === "1");
      }
    });
  }

  /* ======================== 2. Links / Music ======================== */
  function renderLinksMusicPanel() {
    if (!panelLinksMusic || !siteData) return;

    const linksHtml = linksDraft
      .map((p, idx) => {
        const opts = PLATFORM_IDS.map(
          (id) => `<option value="${id}" ${p.id === id ? "selected" : ""}>${id}</option>`
        ).join("");
        return `
          <div class="cms-card" draggable="true" data-link-idx="${idx}">
            <div class="cms-card-grid">
              <div class="field">
                <label><span><span class="cms-drag-handle" title="ドラッグして並び替え" aria-hidden="true">⋮⋮</span> アイコン種別</span></label>
                <select class="select-input cms-select" data-link-field="id">${opts}</select>
              </div>
              <div class="field">
                <label>表示名</label>
                <input type="text" class="cms-input" data-link-field="name" value="${escapeHtml(p.name)}" placeholder="例: X (Twitter)" />
              </div>
              <div class="field">
                <label>ハンドル</label>
                <input type="text" class="cms-input" data-link-field="handle" value="${escapeHtml(p.handle)}" placeholder="例: @son1do" />
              </div>
              <div class="field">
                <label>URL</label>
                <input type="url" class="cms-input" data-link-field="url" value="${escapeHtml(p.url)}" placeholder="https://..." />
              </div>
            </div>
            <div class="cms-card-foot">
              <input type="text" class="cms-input" style="flex:1;" data-link-field="description" value="${escapeHtml(p.description)}" placeholder="説明文" />
              <div class="cms-row-btns">
                <button type="button" class="btn cms-mini-btn" data-link-act="up" ${idx === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="btn cms-mini-btn" data-link-act="down" ${idx === linksDraft.length - 1 ? "disabled" : ""}>↓</button>
                <button type="button" class="btn btn-danger cms-mini-btn" data-link-act="del">削除</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    const musicHtml = musicDraft
      .map(
        (pl, idx) => `
        <div class="cms-card" draggable="true" data-music-idx="${idx}">
          <div class="cms-card-grid">
            <div class="field">
              <label><span><span class="cms-drag-handle" title="ドラッグして並び替え" aria-hidden="true">⋮⋮</span> プレイリスト名</span><span class="cms-pill">${pl.trackCount || 0} 曲同期済み</span></label>
              <input type="text" class="cms-input" data-music-field="title" value="${escapeHtml(pl.title)}" placeholder="プレイリスト名" />
            </div>
            <div class="field">
              <label>Spotify / YouTube URL</label>
              <input type="url" class="cms-input" data-music-field="url" value="${escapeHtml(pl.url)}" placeholder="https://open.spotify.com/playlist/..." />
            </div>
            <div class="field">
              <label>カバー画像 URL（任意）</label>
              <input type="text" class="cms-input" data-music-field="cover" value="${escapeHtml(pl.cover || "")}" placeholder="空欄可" />
            </div>
          </div>
          <div class="cms-card-foot" style="justify-content:flex-end;">
            <div class="cms-row-btns">
              <button type="button" class="btn cms-mini-btn" data-music-act="up" ${idx === 0 ? "disabled" : ""}>↑</button>
              <button type="button" class="btn cms-mini-btn" data-music-act="down" ${idx === musicDraft.length - 1 ? "disabled" : ""}>↓</button>
              <button type="button" class="btn btn-danger cms-mini-btn" data-music-act="del">削除</button>
            </div>
          </div>
        </div>
      `
      )
      .join("");

    panelLinksMusic.innerHTML = `
      <div class="row">
        <div>
          <div style="font-weight:600;font-size:0.96rem;">Links &amp; Music プレイリスト管理</div>
          <div class="cms-hint">曲リストは既存 URL と一致するプレイリストの同期データを自動保持します。新規追加後は右上の「全同期＆公開」で曲一覧を取得できます。</div>
        </div>
        <div class="row">
          <a href="./links.html" class="btn" target="_blank">Links ↗</a>
          <a href="./music.html" class="btn" target="_blank">Music ↗</a>
        </div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:10px;">
          <strong class="cms-sec-title">SNS / 外部リンク（${linksDraft.length} 件） <span class="cms-dirty-badge" data-dirty-badge="links" ${dirty.links ? "" : "hidden"}>未保存</span></strong>
          <button type="button" class="btn cms-mini-btn" id="btn-add-link">＋ リンクを追加</button>
        </div>
        <div class="cms-card-list">${linksHtml}</div>
        <div class="cms-preview-card" id="cms-links-preview">${buildLinksPreviewHtml()}</div>
        <div class="cms-actions">
          <button type="button" class="btn" data-cms-diff="links">差分を確認</button>
          <button type="button" class="btn" data-cms-save="links" data-publish="0">Links をローカルに保存</button>
          <button type="button" class="btn btn-primary" data-cms-save="links" data-publish="1">Links を保存して公開</button>
        </div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:10px;">
          <strong class="cms-sec-title">Music プレイリスト（${musicDraft.length} 件） <span class="cms-dirty-badge" data-dirty-badge="music" ${dirty.music ? "" : "hidden"}>未保存</span></strong>
          <div class="row">
            <button type="button" class="btn cms-mini-btn" data-cms-sync="music" data-publish="0">曲を同期</button>
            <button type="button" class="btn cms-mini-btn" data-cms-sync="music" data-publish="1">同期＆公開</button>
            <button type="button" class="btn cms-mini-btn" id="btn-add-music">＋ プレイリストを追加</button>
          </div>
        </div>
        <div class="cms-card-list">${musicHtml}</div>
        <div class="cms-actions">
          <button type="button" class="btn" data-cms-diff="music">差分を確認</button>
          <button type="button" class="btn" data-cms-save="music" data-publish="0">Music をローカルに保存</button>
          <button type="button" class="btn btn-primary" data-cms-save="music" data-publish="1">Music を保存して公開</button>
        </div>
      </div>
    `;
  }

  function buildLinksPreviewHtml() {
    const cards = linksDraft
      .filter((p) => p.name)
      .map(
        (p) => `
        <div class="cms-preview-link-item">
          <div style="font-size:0.8rem;font-weight:600;color:var(--ink);">${escapeHtml(p.name)}</div>
          <div style="font-size:0.71rem;color:var(--ivory);opacity:0.82;">${escapeHtml(p.handle || "")}</div>
          <div style="font-size:0.7rem;color:var(--ink-muted);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.description || "")}</div>
        </div>
      `
      )
      .join("");
    return `<div class="cms-preview-kicker">Live Mini Preview · Links (${linksDraft.filter((p) => p.name).length})</div><div class="cms-preview-links">${cards}</div>`;
  }

  function updateLinksPreview() {
    const el = document.getElementById("cms-links-preview");
    if (el) el.innerHTML = buildLinksPreviewHtml();
  }

  if (panelLinksMusic) {
    panelLinksMusic.addEventListener("input", (e) => {
      const lCard = e.target.closest("[data-link-idx]");
      if (lCard) {
        const idx = Number(lCard.dataset.linkIdx);
        const field = e.target.dataset.linkField;
        if (linksDraft[idx] && field) {
          linksDraft[idx][field] = e.target.value;
          setDirty("links", true);
          updateLinksPreview();
        }
        return;
      }
      const mCard = e.target.closest("[data-music-idx]");
      if (mCard) {
        const idx = Number(mCard.dataset.musicIdx);
        const field = e.target.dataset.musicField;
        if (musicDraft[idx] && field) {
          musicDraft[idx][field] = e.target.value;
          setDirty("music", true);
        }
      }
    });

    panelLinksMusic.addEventListener("change", (e) => {
      const lCard = e.target.closest("[data-link-idx]");
      if (lCard && e.target.dataset.linkField === "id") {
        const idx = Number(lCard.dataset.linkIdx);
        if (linksDraft[idx]) {
          linksDraft[idx].id = e.target.value;
          setDirty("links", true);
        }
      }
    });

    bindDragReorder(
      panelLinksMusic,
      (target) => {
        const lCard = target.closest("[data-link-idx]");
        if (lCard) return { el: lCard, group: "links", idx: Number(lCard.dataset.linkIdx) };
        const mCard = target.closest("[data-music-idx]");
        if (mCard) return { el: mCard, group: "music", idx: Number(mCard.dataset.musicIdx) };
        return null;
      },
      (group, fromIdx, toIdx) => {
        const list = group === "links" ? linksDraft : musicDraft;
        const [moved] = list.splice(fromIdx, 1);
        list.splice(toIdx, 0, moved);
        setDirty(group, true);
        renderLinksMusicPanel();
      }
    );

    panelLinksMusic.addEventListener("click", (e) => {
      if (e.target.id === "btn-add-link") {
        linksDraft.push({ id: "x", name: "", handle: "", description: "", url: "https://" });
        setDirty("links", true);
        renderLinksMusicPanel();
        return;
      }
      if (e.target.id === "btn-add-music") {
        musicDraft.push({ title: "", url: "https://", cover: "", trackCount: 0 });
        setDirty("music", true);
        renderLinksMusicPanel();
        return;
      }
      const lAct = e.target.closest("[data-link-act]");
      if (lAct) {
        const idx = Number(lAct.closest("[data-link-idx]").dataset.linkIdx);
        if (mutateListOrder(linksDraft, idx, lAct.dataset.linkAct)) {
          setDirty("links", true);
          renderLinksMusicPanel();
        }
        return;
      }
      const mAct = e.target.closest("[data-music-act]");
      if (mAct) {
        const idx = Number(mAct.closest("[data-music-idx]").dataset.musicIdx);
        if (mutateListOrder(musicDraft, idx, mAct.dataset.musicAct)) {
          setDirty("music", true);
          renderLinksMusicPanel();
        }
        return;
      }
      const syncBtn = e.target.closest("[data-cms-sync]");
      if (syncBtn) {
        syncSource(syncBtn.dataset.cmsSync, syncBtn.dataset.publish === "1");
        return;
      }
      const diffBtn = e.target.closest("[data-cms-diff]");
      if (diffBtn) {
        openDiffModal(diffBtn.dataset.cmsDiff);
        return;
      }
      const saveBtn = e.target.closest("[data-cms-save]");
      if (saveBtn) {
        const sec = saveBtn.dataset.cmsSave;
        const pub = saveBtn.dataset.publish === "1";
        if (sec === "links") saveSection("links", { platforms: linksDraft }, pub);
        else if (sec === "music") saveSection("music", { playlists: musicDraft }, pub);
      }
    });
  }

  /* ======================== 3. Films / Movie ======================== */
  function renderFilmsMoviePanel() {
    if (!panelFilmsMovie || !siteData) return;

    const fq = filmSearch.trim().toLowerCase();
    const filteredFilms = (siteData.films || []).filter((f) => {
      if (!fq) return true;
      return `${f.title || ""} ${f.titleJa || ""} ${f.year || ""}`.toLowerCase().includes(fq);
    });
    const activeFilm =
      (siteData.films || []).find((f) => f.url === selectedFilmUrl) || filteredFilms[0] || null;
    if (activeFilm) selectedFilmUrl = activeFilm.url;

    const mq = movieSearch.trim().toLowerCase();
    const filteredMovies = (siteData.movies || []).filter((m) => {
      if (!mq) return true;
      return `${m.title || ""} ${m.category || ""}`.toLowerCase().includes(mq);
    });
    const activeMovie =
      (siteData.movies || []).find((m) => m.id === selectedMovieId) || filteredMovies[0] || null;
    if (activeMovie) selectedMovieId = activeMovie.id;

    const filmListHtml = filteredFilms
      .slice(0, 120)
      .map(
        (f) => `
        <button type="button" class="cms-list-item${activeFilm && f.url === activeFilm.url ? " is-active" : ""}" data-film-url="${escapeHtml(f.url)}">
          <div class="cms-list-title">${escapeHtml(f.titleJa || f.title)}</div>
          <div class="cms-list-sub">${escapeHtml(f.title)} (${escapeHtml(f.year || "-")}) · ${escapeHtml(f.ratingText || "-")}</div>
        </button>
      `
      )
      .join("");

    const activeRatingNum = activeFilm ? Number(activeFilm.rating) : NaN;
    const activeRatingKey =
      Number.isFinite(activeRatingNum) && activeRatingNum > 0
        ? activeRatingNum.toFixed(1)
        : "";
    const ratingOpts = RATING_OPTIONS.map(
      (r) => `<option value="${r.value}" ${activeRatingKey === r.value ? "selected" : ""}>${r.label}</option>`
    ).join("");

    const movieListHtml = filteredMovies
      .map(
        (m) => `
        <button type="button" class="cms-list-item${activeMovie && m.id === activeMovie.id ? " is-active" : ""}" data-movie-id="${escapeHtml(m.id)}">
          <div class="cms-list-title">${escapeHtml(m.title)}</div>
          <div class="cms-list-sub">${escapeHtml(m.category || "Video")} · ${escapeHtml(m.publishedAt || "")}</div>
        </button>
      `
      )
      .join("");

    const movieCatOpts = MOVIE_CATEGORIES.map((c) => `<option value="${c}"></option>`).join("");

    panelFilmsMovie.innerHTML = `
      <div class="row">
        <div>
          <div style="font-weight:600;font-size:0.96rem;">Films（邦題・評価・レビュー）＆ Movie（タイトル・カテゴリ）編集</div>
          <div class="cms-hint">一覧から作品を選んで個別に上書き保存できます。</div>
        </div>
        <div class="row">
          <a href="./films.html" class="btn" target="_blank">Films ↗</a>
          <a href="./movie.html" class="btn" target="_blank">Movie ↗</a>
        </div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:10px;">
          <strong class="cms-sec-title">Films 編集（全 ${(siteData.films || []).length} 本 / 表示 ${filteredFilms.length} 本） <span class="cms-dirty-badge" data-dirty-badge="films" ${dirty.films ? "" : "hidden"}>未保存</span></strong>
          <div class="row">
            <button type="button" class="btn cms-mini-btn" data-cms-sync="films" data-publish="0">Films を同期</button>
            <button type="button" class="btn cms-mini-btn" data-cms-sync="films" data-publish="1">同期＆公開</button>
            <input type="search" id="cms-film-search" class="search-input" value="${escapeHtml(filmSearch)}" placeholder="映画タイトル・年を検索..." />
          </div>
        </div>
        <div class="cms-split">
          <div class="cms-list">${filmListHtml || '<div class="empty-msg">該当する映画がありません</div>'}</div>
          <div class="cms-editor-pane">
            ${
              activeFilm
                ? `
              <div style="font-weight:600;color:var(--ivory);margin-bottom:8px;">${escapeHtml(activeFilm.title)} (${escapeHtml(activeFilm.year || "-")})</div>
              <div class="field">
                <label for="cms-film-titleja">邦題（空欄にすると原題表示）</label>
                <input type="text" id="cms-film-titleja" class="cms-input" value="${escapeHtml(activeFilm.titleJa || "")}" placeholder="例: プロジェクト・ヘイル・メアリー" />
              </div>
              <div class="field" style="margin-top:10px;">
                <label for="cms-film-rating">評価（★自動反映）</label>
                <select id="cms-film-rating" class="select-input cms-select">${ratingOpts}</select>
              </div>
              <div class="field" style="margin-top:10px;">
                <label for="cms-film-review">レビューコメント</label>
                <textarea id="cms-film-review" class="cms-textarea" rows="5" placeholder="感想やメモを入力...">${escapeHtml(activeFilm.review || "")}</textarea>
              </div>
              <div class="cms-actions">
                <button type="button" class="btn" data-cms-diff="films">差分を確認</button>
                <button type="button" class="btn" data-cms-save="films" data-publish="0">ローカルに保存</button>
                <button type="button" class="btn btn-primary" data-cms-save="films" data-publish="1">保存して公開</button>
              </div>
            `
                : '<div class="empty-msg">左の一覧から映画を選択してください</div>'
            }
          </div>
        </div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:10px;">
          <strong class="cms-sec-title">Movie 編集（全 ${(siteData.movies || []).length} 本） <span class="cms-dirty-badge" data-dirty-badge="movies" ${dirty.movies ? "" : "hidden"}>未保存</span></strong>
          <div class="row">
            <button type="button" class="btn cms-mini-btn" data-cms-sync="movies" data-publish="0">Movie を同期</button>
            <button type="button" class="btn cms-mini-btn" data-cms-sync="movies" data-publish="1">同期＆公開</button>
            <input type="search" id="cms-movie-search" class="search-input" value="${escapeHtml(movieSearch)}" placeholder="動画タイトル・カテゴリ検索..." />
          </div>
        </div>
        <div class="cms-split">
          <div class="cms-list">${movieListHtml || '<div class="empty-msg">該当する動画がありません</div>'}</div>
          <div class="cms-editor-pane">
            ${
              activeMovie
                ? `
              <div style="font-weight:600;color:var(--ivory);margin-bottom:8px;">ID: ${escapeHtml(activeMovie.id)} · ${escapeHtml(activeMovie.publishedAt || "")}</div>
              <div class="field">
                <label for="cms-movie-title">動画タイトル</label>
                <input type="text" id="cms-movie-title" class="cms-input" value="${escapeHtml(activeMovie.title || "")}" />
              </div>
              <div class="field" style="margin-top:10px;">
                <label for="cms-movie-category">カテゴリ（FF14 / LoL / VRChat / Video など）</label>
                <input type="text" id="cms-movie-category" class="cms-input" list="cms-movie-cats" value="${escapeHtml(activeMovie.category || "Video")}" />
                <datalist id="cms-movie-cats">${movieCatOpts}</datalist>
              </div>
              <div class="cms-actions">
                <button type="button" class="btn" data-cms-diff="movies">差分を確認</button>
                <button type="button" class="btn" data-cms-save="movies" data-publish="0">ローカルに保存</button>
                <button type="button" class="btn btn-primary" data-cms-save="movies" data-publish="1">保存して公開</button>
              </div>
            `
                : '<div class="empty-msg">左の一覧から動画を選択してください</div>'
            }
          </div>
        </div>
      </div>
    `;
  }

  if (panelFilmsMovie) {
    panelFilmsMovie.addEventListener("input", (e) => {
      if (e.target.id === "cms-film-search") {
        filmSearch = e.target.value;
        const pos = e.target.selectionStart;
        renderFilmsMoviePanel();
        const nextInp = document.getElementById("cms-film-search");
        if (nextInp) {
          nextInp.focus();
          if (typeof pos === "number") nextInp.setSelectionRange(pos, pos);
        }
      } else if (e.target.id === "cms-movie-search") {
        movieSearch = e.target.value;
        const pos = e.target.selectionStart;
        renderFilmsMoviePanel();
        const nextInp = document.getElementById("cms-movie-search");
        if (nextInp) {
          nextInp.focus();
          if (typeof pos === "number") nextInp.setSelectionRange(pos, pos);
        }
      } else if (["cms-film-titleja", "cms-film-review"].includes(e.target.id)) {
        setDirty("films", true);
      } else if (["cms-movie-title", "cms-movie-category"].includes(e.target.id)) {
        setDirty("movies", true);
      }
    });

    panelFilmsMovie.addEventListener("change", (e) => {
      if (e.target.id === "cms-film-rating") {
        setDirty("films", true);
      }
    });

    panelFilmsMovie.addEventListener("click", (e) => {
      const fBtn = e.target.closest("[data-film-url]");
      if (fBtn) {
        if (fBtn.dataset.filmUrl !== selectedFilmUrl) {
          if (dirty.films && !window.confirm("Films の未保存の変更があります。破棄して別の映画へ切り替えますか？")) {
            return;
          }
          setDirty("films", false);
          selectedFilmUrl = fBtn.dataset.filmUrl;
          renderFilmsMoviePanel();
        }
        return;
      }
      const mBtn = e.target.closest("[data-movie-id]");
      if (mBtn) {
        if (mBtn.dataset.movieId !== selectedMovieId) {
          if (dirty.movies && !window.confirm("Movie の未保存の変更があります。破棄して別の動画へ切り替えますか？")) {
            return;
          }
          setDirty("movies", false);
          selectedMovieId = mBtn.dataset.movieId;
          renderFilmsMoviePanel();
        }
        return;
      }
      const syncBtn = e.target.closest("[data-cms-sync]");
      if (syncBtn) {
        syncSource(syncBtn.dataset.cmsSync, syncBtn.dataset.publish === "1");
        return;
      }
      const diffBtn = e.target.closest("[data-cms-diff]");
      if (diffBtn) {
        openDiffModal(diffBtn.dataset.cmsDiff);
        return;
      }
      const saveBtn = e.target.closest("[data-cms-save]");
      if (saveBtn) {
        const sec = saveBtn.dataset.cmsSave;
        const pub = saveBtn.dataset.publish === "1";
        if (sec === "films" && selectedFilmUrl) {
          saveSection("films", collectSectionPayload("films"), pub);
        } else if (sec === "movies" && selectedMovieId) {
          saveSection("movies", collectSectionPayload("movies"), pub);
        }
      }
    });
  }

  /* ======================== 4. Published Art/World Meta Modal ======================== */
  function stemOf(p) {
    const base = String(p || "").split("/").pop() || "";
    return base.replace(/\.[^.]+$/, "").toLowerCase();
  }

  async function openMediaMeta(category, relPath) {
    if (!mediaMetaModal) return;
    await loadSiteData(false);
    activeMediaMeta = { category, relPath };
    const list = category === "art" ? siteData?.art || [] : siteData?.worlds || [];
    const stem = stemOf(relPath);
    const existing = list.find((it) => stemOf(it.image) === stem) || {};

    document.getElementById("mm-heading").textContent = `${category.toUpperCase()} メタデータ編集`;
    document.getElementById("mm-file").textContent = relPath;
    document.getElementById("mm-artist-wrap").hidden = category !== "art";
    document.getElementById("mm-artist").value = existing.artist || "";
    document.getElementById("mm-title").value = existing.title || "";
    document.getElementById("mm-caption").value = existing.caption || "";
    mediaMetaModal.hidden = false;
  }

  function closeMediaMeta() {
    if (mediaMetaModal) mediaMetaModal.hidden = true;
    activeMediaMeta = null;
  }

  if (mediaMetaModal) {
    mediaMetaModal.addEventListener("click", (e) => {
      if (e.target === mediaMetaModal || e.target.id === "mm-close") {
        closeMediaMeta();
        return;
      }
      const saveBtn = e.target.closest("[data-mm-save]");
      if (saveBtn && activeMediaMeta) {
        const pub = saveBtn.dataset.mmSave === "1";
        const payload = {
          category: activeMediaMeta.category,
          relPath: activeMediaMeta.relPath,
          title: document.getElementById("mm-title").value,
          artist: document.getElementById("mm-artist").value,
          caption: document.getElementById("mm-caption").value,
        };
        saveSection("media-meta", payload, pub, async () => {
          closeMediaMeta();
          if (typeof loadPublished === "function") await loadPublished();
        });
      }
    });

    window.addEventListener("keydown", (e) => {
      if (!mediaMetaModal.hidden && e.key === "Escape") {
        e.preventDefault();
        closeMediaMeta();
      }
    });
  }

  /* ======================== 5. Change Diff Preview Modal (#11) ======================== */
  let pendingDiffSection = null;

  function collectSectionPayload(sec) {
    if (sec === "about") return aboutDraft;
    if (sec === "links") return { platforms: linksDraft };
    if (sec === "music") return { playlists: musicDraft };
    if (sec === "films") {
      return {
        url: selectedFilmUrl,
        titleJa: document.getElementById("cms-film-titleja")?.value || "",
        rating: document.getElementById("cms-film-rating")?.value || "",
        review: document.getElementById("cms-film-review")?.value || "",
      };
    }
    if (sec === "movies") {
      return {
        id: selectedMovieId,
        title: document.getElementById("cms-movie-title")?.value || "",
        category: document.getElementById("cms-movie-category")?.value || "",
      };
    }
    return null;
  }

  function getBeforeSnapshot(sec) {
    if (!siteData) return {};
    if (sec === "about") {
      return {
        subtitle: siteData.site.subtitle || "",
        about: siteData.site.about || "",
        aboutFavorites: siteData.site.aboutFavorites || [],
        aboutEnvironment: siteData.site.aboutEnvironment || [],
        aboutFf14: siteData.site.aboutFf14 || [],
        aboutVrchat: siteData.site.aboutVrchat || [],
      };
    }
    if (sec === "links") return { platforms: siteData.platforms || [] };
    if (sec === "music") return { playlists: siteData.site.playlists || [] };
    if (sec === "films") {
      const f = (siteData.films || []).find((x) => x.url === selectedFilmUrl) || {};
      return { url: f.url || "", titleJa: f.titleJa || "", rating: f.rating || "", review: f.review || "" };
    }
    if (sec === "movies") {
      const m = (siteData.movies || []).find((x) => x.id === selectedMovieId) || {};
      return { id: m.id || "", title: m.title || "", category: m.category || "" };
    }
    return {};
  }

  function computeLineDiff(beforeLines, afterLines) {
    const n = beforeLines.length;
    const m = afterLines.length;
    // Fallback to simple diff if extremely large
    if (n * m > 250000) {
      const out = [];
      const maxLen = Math.max(n, m);
      for (let i = 0; i < maxLen; i += 1) {
        if (beforeLines[i] === afterLines[i]) continue;
        if (beforeLines[i] !== undefined) out.push({ type: "del", text: beforeLines[i] });
        if (afterLines[i] !== undefined) out.push({ type: "add", text: afterLines[i] });
      }
      return out;
    }
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        if (beforeLines[i] === afterLines[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
    const ops = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (beforeLines[i] === afterLines[j]) {
        ops.push({ type: "ctx", text: beforeLines[i] });
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: "del", text: beforeLines[i] });
        i += 1;
      } else {
        ops.push({ type: "add", text: afterLines[j] });
        j += 1;
      }
    }
    while (i < n) ops.push({ type: "del", text: beforeLines[i++] });
    while (j < m) ops.push({ type: "add", text: afterLines[j++] });
    return ops;
  }

  function openDiffModal(sec) {
    if (!diffModal || !siteData) return;
    pendingDiffSection = sec;
    const beforeLines = JSON.stringify(getBeforeSnapshot(sec), null, 2).split("\n");
    const afterLines = JSON.stringify(collectSectionPayload(sec), null, 2).split("\n");
    const ops = computeLineDiff(beforeLines, afterLines);

    const diffHtml = [];
    let added = 0;
    let removed = 0;
    ops.forEach((op, idx) => {
      if (op.type === "add") {
        added += 1;
        diffHtml.push(`<div class="cms-diff-line cms-diff-add">+ ${escapeHtml(op.text)}</div>`);
      } else if (op.type === "del") {
        removed += 1;
        diffHtml.push(`<div class="cms-diff-line cms-diff-del">- ${escapeHtml(op.text)}</div>`);
      } else {
        const nearChange =
          (ops[idx - 1] && ops[idx - 1].type !== "ctx") ||
          (ops[idx + 1] && ops[idx + 1].type !== "ctx");
        if (nearChange) {
          diffHtml.push(`<div class="cms-diff-line cms-diff-ctx">  ${escapeHtml(op.text)}</div>`);
        }
      }
    });

    document.getElementById("diff-heading").textContent = `変更差分プレビュー · ${sec.toUpperCase()}`;
    document.getElementById("diff-summary").textContent =
      added === 0 && removed === 0
        ? "現在、保存済みデータとの差分はありません。"
        : `追加 ${added} 行 · 削除 ${removed} 行`;
    document.getElementById("diff-body").innerHTML =
      added > 0 || removed > 0
        ? diffHtml.join("")
        : '<div class="cms-diff-line cms-diff-ctx">変更点はありません。</div>';
    diffModal.hidden = false;
  }

  function closeDiffModal() {
    if (diffModal) diffModal.hidden = true;
    pendingDiffSection = null;
  }

  if (diffModal) {
    diffModal.addEventListener("click", (e) => {
      if (e.target === diffModal || e.target.id === "diff-close") {
        closeDiffModal();
        return;
      }
      if (e.target.id === "diff-save-local" && pendingDiffSection) {
        const sec = pendingDiffSection;
        closeDiffModal();
        saveSection(sec, collectSectionPayload(sec), false);
      } else if (e.target.id === "diff-save-publish" && pendingDiffSection) {
        const sec = pendingDiffSection;
        closeDiffModal();
        saveSection(sec, collectSectionPayload(sec), true);
      }
    });
    window.addEventListener("keydown", (e) => {
      if (!diffModal.hidden && e.key === "Escape") {
        e.preventDefault();
        closeDiffModal();
      }
    });
  }

  window.__STUDIO_CMS__ = {
    ensureLoaded: () => loadSiteData(false),
    reload: () => loadSiteData(true),
    openMediaMeta,
    hasUnsavedChanges: hasAnyDirty,
  };
})();
