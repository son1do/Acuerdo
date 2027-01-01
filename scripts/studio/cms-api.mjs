import fs from "node:fs";
import path from "node:path";
import { writeSplitDataJsonIfChanged, writeSwVersionIfChanged } from "../sync/outputs.mjs";

export function createCmsHandlers(ctx) {
  const {
    sendJson,
    readJsonBody,
    createStreamResponder,
    loadSiteDataFile,
    writeSiteDataFile,
    resolveAllowedAssetPath,
    updateMetadataJson,
    runProcess,
    gitCommitAndPush,
  } = ctx;

  function formatStarRating(ratingVal) {
    const num = Number(ratingVal);
    if (!Number.isFinite(num) || num <= 0) return "";
    const full = Math.floor(num);
    const half = num - full >= 0.5 ? "½" : "";
    return "★".repeat(Math.min(5, full)) + half;
  }

  async function handleSiteDataSave(req, res, useStream) {
    if (ctx.isBusy()) {
      sendJson(res, 409, { ok: false, error: "別の処理を実行中です。完了までお待ちください。" });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
      return;
    }

    const section = String(body.section || "");
    const payload = body.payload;
    const publish = Boolean(body.publish);
    if (!["about", "links", "music", "films", "movies", "media-meta"].includes(section)) {
      sendJson(res, 400, { ok: false, error: `不正なセクションです: ${section}` });
      return;
    }

    ctx.setBusy(true);
    const responder = createStreamResponder(res, useStream);
    const logs = [];
    const gitPaths = ["data.js"];
    let metaBackup = null;

    const restoreBackups = (currentData) => {
      try {
        if (currentData) writeSiteDataFile(currentData);
      } catch {
        // Ignore rollback error
      }
      if (metaBackup) {
        try {
          if (metaBackup.exists) fs.writeFileSync(metaBackup.filePath, metaBackup.content, "utf8");
          else if (fs.existsSync(metaBackup.filePath)) fs.unlinkSync(metaBackup.filePath);
        } catch {
          // Ignore meta rollback error
        }
      }
    };

    let current = null;
    try {
      responder.step("place", "running", `${section} データを書き込み中...`);
      current = loadSiteDataFile();
      const next = JSON.parse(JSON.stringify(current));

      if (section === "about") {
        if (typeof payload?.subtitle === "string") next.site.subtitle = payload.subtitle.trim();
        if (typeof payload?.about === "string") next.site.about = payload.about.replace(/\r\n/g, "\n").trim();
        if (Array.isArray(payload?.aboutFavorites)) {
          next.site.aboutFavorites = payload.aboutFavorites
            .map((r) => ({
              label: String(r?.label || "").trim(),
              value: String(r?.value || "").trim(),
            }))
            .filter((r) => r.label);
        }
        if (Array.isArray(payload?.aboutEnvironment)) {
          next.site.aboutEnvironment = payload.aboutEnvironment
            .map((r) => ({
              label: String(r?.label || "").trim(),
              value: String(r?.value || "").trim(),
            }))
            .filter((r) => r.label);
        }
        const sanitizeProfileRows = (rows) =>
          rows
            .map((r) => {
              const item = {
                label: String(r?.label || "").trim(),
                value: String(r?.value || "").trim(),
              };
              const url = String(r?.url || "").trim();
              if (url && /^https?:\/\//i.test(url)) item.url = url;
              return item;
            })
            .filter((r) => r.label);
        if (Array.isArray(payload?.aboutFf14)) {
          next.site.aboutFf14 = sanitizeProfileRows(payload.aboutFf14);
        }
        if (Array.isArray(payload?.aboutVrchat)) {
          next.site.aboutVrchat = sanitizeProfileRows(payload.aboutVrchat);
        }
        logs.push("About / Favorites / Environment / FF14 / VRChat を更新しました。");
      } else if (section === "links") {
        if (!Array.isArray(payload?.platforms)) {
          throw new Error("platforms 配列が不正です。");
        }
        next.platforms = payload.platforms
          .map((p) => ({
            id: String(p?.id || "x").trim(),
            name: String(p?.name || "").trim(),
            handle: String(p?.handle || "").trim(),
            description: String(p?.description || "").trim(),
            url: String(p?.url || "").trim(),
          }))
          .filter((p) => p.name && /^https?:\/\//i.test(p.url));
        logs.push(`Links (${next.platforms.length} 件) を更新しました。`);
      } else if (section === "music") {
        if (!Array.isArray(payload?.playlists)) {
          throw new Error("playlists 配列が不正です。");
        }
        const existingByUrl = new Map(
          (current.site?.spotifyPlaylists || []).map((pl) => [pl.url, pl])
        );
        next.site.spotifyPlaylists = payload.playlists
          .map((pl) => {
            const url = String(pl?.url || "").trim();
            const prev = existingByUrl.get(url) || {};
            return {
              ...prev,
              title: String(pl?.title || prev.title || "").trim(),
              url,
              ...(pl?.cover !== undefined
                ? pl.cover.trim()
                  ? { cover: pl.cover.trim() }
                  : {}
                : prev.cover
                  ? { cover: prev.cover }
                  : {}),
              tracks: Array.isArray(prev.tracks) ? prev.tracks : [],
            };
          })
          .filter((pl) => pl.title && /^https?:\/\//i.test(pl.url));
        logs.push(`Music プレイリスト (${next.site.spotifyPlaylists.length} 件) を更新しました。`);
      } else if (section === "films") {
        const targetUrl = String(payload?.url || "").trim();
        const targetIdx = (next.films || []).findIndex((f) => f.url === targetUrl);
        if (targetIdx < 0) throw new Error("対象の映画が見つかりませんでした。");
        const f = next.films[targetIdx];
        const titleJa = String(payload?.titleJa || "").trim();
        if (titleJa) f.titleJa = titleJa;
        else delete f.titleJa;
        const review = String(payload?.review || "").trim();
        if (review) f.review = review;
        else delete f.review;
        const ratingRaw = String(payload?.rating ?? "").trim();
        const ratingNum = Number(ratingRaw);
        if (ratingRaw && Number.isFinite(ratingNum) && ratingNum > 0) {
          f.rating = ratingNum.toFixed(1);
          f.ratingText = formatStarRating(ratingNum);
        } else if (payload?.rating === "") {
          delete f.rating;
          f.ratingText = "";
        }
        f.manualFields = Array.from(
          new Set([...(Array.isArray(f.manualFields) ? f.manualFields : []), "titleJa", "rating", "review"])
        );
        logs.push(`Films「${f.titleJa || f.title}」を更新しました。`);
      } else if (section === "movies") {
        const targetId = String(payload?.id || "").trim();
        const targetIdx = (next.movies || []).findIndex((m) => m.id === targetId);
        if (targetIdx < 0) throw new Error("対象の動画が見つかりませんでした。");
        const m = next.movies[targetIdx];
        const title = String(payload?.title || "").trim();
        const category = String(payload?.category || "").trim();
        if (title) m.title = title;
        if (category) m.category = category;
        m.manualFields = Array.from(
          new Set([...(Array.isArray(m.manualFields) ? m.manualFields : []), "title", "category"])
        );
        logs.push(`Movie「${m.title}」(${m.category}) を更新しました。`);
      } else if (section === "media-meta") {
        const cat = String(payload?.category || "");
        const relPath = String(payload?.relPath || "").replace(/^\.\//, "");
        if (!["art", "world"].includes(cat) || !relPath) {
          throw new Error("Art または World の対象ファイルが不正です。");
        }
        const metaFilePath = path.join(CATEGORY_DIRS[cat], cat === "art" ? "art.json" : "worlds.json");
        metaBackup = {
          filePath: metaFilePath,
          exists: fs.existsSync(metaFilePath),
          content: fs.existsSync(metaFilePath) ? fs.readFileSync(metaFilePath, "utf8") : "",
        };
        appendMetadataOverride(
          cat,
          [relPath],
          {
            title: payload?.title || "",
            artist: payload?.artist || "",
            caption: payload?.caption || "",
          },
          { allowClear: true }
        );
        const list = cat === "art" ? next.art || [] : next.worlds || [];
        const stem = path.parse(path.basename(relPath)).name.toLowerCase();
        const hit = list.find(
          (it) => path.parse(path.basename(String(it.image || ""))).name.toLowerCase() === stem
        );
        if (hit) {
          if (payload?.title !== undefined) {
            const nextTitle = String(payload.title).trim();
            if (nextTitle) hit.title = nextTitle;
            else if (cat === "art") delete hit.title;
            else hit.title = "";
          }
          if (payload?.caption !== undefined) {
            const nextCap = String(payload.caption).trim();
            if (nextCap) hit.caption = nextCap;
            else delete hit.caption;
          }
          if (cat === "art") {
            const artist = String(payload?.artist || "").trim();
            if (artist) hit.artist = artist;
            else delete hit.artist;
          }
        }
        gitPaths.push(cat === "art" ? "assets/art/art.json" : "assets/worlds/worlds.json");
        logs.push(`${cat.toUpperCase()} メタデータ (${path.basename(relPath)}) を更新しました。`);
      }

      writeSiteDataFile(next);
      writeSplitDataJsonIfChanged(next);
      writeSwVersionIfChanged();
      gitPaths.push("data/", "sw.js");
      responder.step("place", "done", "data.js & SW キャッシュ更新完了");
      responder.step("optimize", "skipped", "スキップ");
      responder.step("sync", "skipped", "スキップ");

      responder.step("check", "running", "サイト整合性チェック中...");
      const checkRes = await runProcess(process.execPath, ["scripts/check-site.mjs"]);
      logs.push(`[check-site] ${checkRes.stdout || (checkRes.ok ? "OK" : checkRes.stderr)}`);
      if (!checkRes.ok) {
        restoreBackups(current);
        responder.step("check", "error", "整合性チェック失敗（変更をロールバック）");
        responder.finish(400, { ok: false, error: "整合性チェックに失敗したため変更を元に戻しました。", logs });
        return;
      }
      responder.step("check", "done", "チェック通過");

      let pushed = false;
      if (publish) {
        const gitRes = await gitCommitAndPush({
          paths: gitPaths,
          commitMessage: `update ${section} via local studio`,
          responder,
          logs,
        });
        if (!gitRes.ok) {
          responder.finish(500, { ok: false, error: gitRes.error, logs });
          return;
        }
        pushed = gitRes.pushed;
      } else {
        responder.step("git", "skipped", "ローカルのみ");
      }

      responder.finish(200, { ok: true, section, pushed, logs });
    } catch (err) {
      restoreBackups(current);
      logs.push(`[error] ${err.message}`);
      responder.finish(500, { ok: false, error: err.message, logs });
    } finally {
      ctx.setBusy(false);
    }
  }

  return { handleSiteDataSave };
}
