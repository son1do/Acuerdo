(function () {
  const host = window.__STUDIO_HOST__;
  if (!host) return;

  const { postStream, showToast, playDoneChime, escapeHtml, logBox, loadPublished } = host;

  const panelAbout = document.getElementById("panel-about");
  const panelLinksMusic = document.getElementById("panel-links-music");
  const panelFilmsMovie = document.getElementById("panel-films-movie");
  const mediaMetaModal = document.getElementById("media-meta-modal");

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

  function setDirty(key, flag) {
    if (!(key in dirty)) return;
    dirty[key] = Boolean(flag);
    const badge = document.querySelector(`[data-dirty-badge="${key}"]`);
    if (badge) badge.hidden = !dirty[key];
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
      };
      linksDraft = clone(data.platforms || []);
      musicDraft = clone(data.site.playlists || []);
      Object.keys(dirty).forEach((k) => {
        dirty[k] = false;
      });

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
      document.querySelectorAll("[data-cms-save]").forEach((b) => {
        b.disabled = false;
      });
    }
  }

  /* ======================== 1. About / Site ======================== */
  function renderKvRows(list, kind) {
    return list
      .map(
        (item, idx) => `
        <div class="cms-kv-row" data-kv-kind="${kind}" data-kv-idx="${idx}">
          <input type="text" class="cms-input" data-kv-field="label" value="${escapeHtml(item.label)}" placeholder="ラベル (例: Music)" />
          <input type="text" class="cms-input" data-kv-field="value" value="${escapeHtml(item.value)}" placeholder="値 (「 · 」区切りでタグ表示)" />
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

      <div class="cms-actions">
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
        return;
      }
      if (e.target.id === "cms-site-about") {
        aboutDraft.about = e.target.value;
        setDirty("about", true);
        return;
      }
      const row = e.target.closest("[data-kv-kind]");
      if (!row) return;
      const list = row.dataset.kvKind === "fav" ? aboutDraft.aboutFavorites : aboutDraft.aboutEnvironment;
      const idx = Number(row.dataset.kvIdx);
      const field = e.target.dataset.kvField;
      if (list[idx] && field) {
        list[idx][field] = e.target.value;
        setDirty("about", true);
      }
    });

    panelAbout.addEventListener("click", (e) => {
      if (e.target.id === "btn-cms-reload-about") {
        if (dirty.about && !window.confirm("About の未保存の変更を破棄して再読込しますか？")) return;
        loadSiteData(true);
        return;
      }
      const addBtn = e.target.closest("[data-kv-add]");
      if (addBtn && aboutDraft) {
        const list = addBtn.dataset.kvAdd === "fav" ? aboutDraft.aboutFavorites : aboutDraft.aboutEnvironment;
        list.push({ label: "", value: "" });
        setDirty("about", true);
        renderAboutPanel();
        return;
      }
      const actBtn = e.target.closest("[data-kv-act]");
      if (actBtn && aboutDraft) {
        const row = actBtn.closest("[data-kv-kind]");
        const list = row.dataset.kvKind === "fav" ? aboutDraft.aboutFavorites : aboutDraft.aboutEnvironment;
        const idx = Number(row.dataset.kvIdx);
        const act = actBtn.dataset.kvAct;
        if (act === "up" && idx > 0) {
          [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
        } else if (act === "down" && idx < list.length - 1) {
          [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
        } else if (act === "del") {
          list.splice(idx, 1);
        }
        setDirty("about", true);
        renderAboutPanel();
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
          <div class="cms-card" data-link-idx="${idx}">
            <div class="cms-card-grid">
              <div class="field">
                <label>アイコン種別</label>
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
        <div class="cms-card" data-music-idx="${idx}">
          <div class="cms-card-grid">
            <div class="field">
              <label><span>プレイリスト名</span><span class="cms-pill">${pl.trackCount || 0} 曲同期済み</span></label>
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
        <div class="cms-actions">
          <button type="button" class="btn" data-cms-save="links" data-publish="0">Links をローカルに保存</button>
          <button type="button" class="btn btn-primary" data-cms-save="links" data-publish="1">Links を保存して公開</button>
        </div>
      </div>

      <div class="cms-section">
        <div class="row" style="margin-bottom:10px;">
          <strong class="cms-sec-title">Music プレイリスト（${musicDraft.length} 件） <span class="cms-dirty-badge" data-dirty-badge="music" ${dirty.music ? "" : "hidden"}>未保存</span></strong>
          <button type="button" class="btn cms-mini-btn" id="btn-add-music">＋ プレイリストを追加</button>
        </div>
        <div class="cms-card-list">${musicHtml}</div>
        <div class="cms-actions">
          <button type="button" class="btn" data-cms-save="music" data-publish="0">Music をローカルに保存</button>
          <button type="button" class="btn btn-primary" data-cms-save="music" data-publish="1">Music を保存して公開</button>
        </div>
      </div>
    `;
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
        const act = lAct.dataset.linkAct;
        if (act === "up" && idx > 0) [linksDraft[idx - 1], linksDraft[idx]] = [linksDraft[idx], linksDraft[idx - 1]];
        else if (act === "down" && idx < linksDraft.length - 1) [linksDraft[idx + 1], linksDraft[idx]] = [linksDraft[idx], linksDraft[idx + 1]];
        else if (act === "del") linksDraft.splice(idx, 1);
        setDirty("links", true);
        renderLinksMusicPanel();
        return;
      }
      const mAct = e.target.closest("[data-music-act]");
      if (mAct) {
        const idx = Number(mAct.closest("[data-music-idx]").dataset.musicIdx);
        const act = mAct.dataset.musicAct;
        if (act === "up" && idx > 0) [musicDraft[idx - 1], musicDraft[idx]] = [musicDraft[idx], musicDraft[idx - 1]];
        else if (act === "down" && idx < musicDraft.length - 1) [musicDraft[idx + 1], musicDraft[idx]] = [musicDraft[idx], musicDraft[idx + 1]];
        else if (act === "del") musicDraft.splice(idx, 1);
        setDirty("music", true);
        renderLinksMusicPanel();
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
          <input type="search" id="cms-film-search" class="search-input" value="${escapeHtml(filmSearch)}" placeholder="映画タイトル・年を検索..." />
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
          <input type="search" id="cms-movie-search" class="search-input" value="${escapeHtml(movieSearch)}" placeholder="動画タイトル・カテゴリ検索..." />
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
      const saveBtn = e.target.closest("[data-cms-save]");
      if (saveBtn) {
        const sec = saveBtn.dataset.cmsSave;
        const pub = saveBtn.dataset.publish === "1";
        if (sec === "films" && selectedFilmUrl) {
          saveSection(
            "films",
            {
              url: selectedFilmUrl,
              titleJa: document.getElementById("cms-film-titleja")?.value || "",
              rating: document.getElementById("cms-film-rating")?.value || "",
              review: document.getElementById("cms-film-review")?.value || "",
            },
            pub
          );
        } else if (sec === "movies" && selectedMovieId) {
          saveSection(
            "movies",
            {
              id: selectedMovieId,
              title: document.getElementById("cms-movie-title")?.value || "",
              category: document.getElementById("cms-movie-category")?.value || "",
            },
            pub
          );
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

  window.__STUDIO_CMS__ = {
    ensureLoaded: () => loadSiteData(false),
    openMediaMeta,
    hasUnsavedChanges: hasAnyDirty,
  };
})();
