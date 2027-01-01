import { formatDateJst } from "../sync/common.mjs";
import { fetchAllPublicRepos, fetchPinnedWorks } from "../sync/github.mjs";
import { fetchNoteArticles } from "../sync/notes.mjs";
import { fetchLetterboxdFilms } from "../sync/letterboxd.mjs";
import { fetchYoutubeChannelVideos, syncYoutubePlaylistTracks } from "../sync/youtube-music.mjs";
import { writeFeedIfChanged, writeSitemapIfChanged, writeSplitDataJsonIfChanged } from "../sync/outputs.mjs";

export function createSyncToolsHandlers(ctx) {
  const { sendJson, readJsonBody, createStreamResponder, loadSiteDataFile, writeSiteDataFile, runProcess, gitCommitAndPush } = ctx;

  async function handleSyncSourceApi(req, res, useStream) {
    if (ctx.isBusy()) {
      sendJson(res, 409, { ok: false, error: "別の同期処理を実行中です。完了までお待ちください。" });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
      return;
    }

    const source = String(body?.source || "").trim();
    const publish = Boolean(body?.publish);
    const LABELS = {
      films: "Films (Letterboxd)",
      movies: "Movie (YouTube)",
      music: "Music (Playlists)",
      notes: "Note 記事",
      works: "Works (GitHub)",
    };
    if (!LABELS[source]) {
      sendJson(res, 400, { ok: false, error: `不正な同期対象です: ${source}` });
      return;
    }

    ctx.setBusy(true);
    const responder = createStreamResponder(res, useStream);
    const logs = [];
    let current = null;
    const feedPath = path.join(ROOT, "feed.xml");
    const sitemapPath = path.join(ROOT, "sitemap.xml");
    const prevFeed = fs.existsSync(feedPath) ? fs.readFileSync(feedPath, "utf8") : null;
    const prevSitemap = fs.existsSync(sitemapPath) ? fs.readFileSync(sitemapPath, "utf8") : null;

    const rollbackSyncOutputs = () => {
      try {
        if (current) writeSiteDataFile(current);
        if (prevFeed !== null) fs.writeFileSync(feedPath, prevFeed, "utf8");
        if (prevSitemap !== null) fs.writeFileSync(sitemapPath, prevSitemap, "utf8");
      } catch {
        // Ignore rollback errors
      }
    };

    try {
      responder.step("place", "skipped", "スキップ");
      responder.step("optimize", "skipped", "スキップ");
      responder.step("sync", "running", `${LABELS[source]} を同期中...`);

      current = loadSiteDataFile();
      const next = JSON.parse(JSON.stringify(current));
      let count = 0;

      if (source === "films") {
        const fetched = await fetchLetterboxdFilms(current.films || []);
        if (fetched.length > 0) {
          next.films = fetched;
          count = fetched.length;
          logs.push(`Letterboxd Films ${count} 本を同期しました。`);
        } else {
          logs.push("Letterboxd から映画を取得できなかったため既存データを維持しました。");
        }
      } else if (source === "movies") {
        const fetched = await fetchYoutubeChannelVideos(current.movies || []);
        if (fetched.length > 0) {
          next.movies = fetched;
          count = fetched.length;
          logs.push(`YouTube Movie ${count} 本を同期しました。`);
        } else {
          logs.push("YouTube から動画を取得できなかったため既存データを維持しました。");
        }
      } else if (source === "music") {
        const fetched = await syncYoutubePlaylistTracks(current.site?.spotifyPlaylists || []);
        next.site.spotifyPlaylists = fetched;
        count = fetched.length;
        logs.push(`Music プレイリスト ${count} 件の曲リストを同期しました。`);
      } else if (source === "notes") {
        const fetched = await fetchNoteArticles(current.notes || []);
        if (fetched.length > 0) {
          next.notes = fetched;
          count = fetched.length;
          logs.push(`Note 記事 ${count} 件を同期しました。`);
        }
      } else if (source === "works") {
        const pinned = await fetchPinnedWorks(current.works || []);
        if (pinned.length > 0) next.works = pinned;
        const allRepos = await fetchAllPublicRepos(current.allWorks || [], next.works || []);
        if (allRepos.length > 0) next.allWorks = allRepos;
        count = (next.allWorks || []).length;
        logs.push(`GitHub Works ${count} 件を同期しました。`);
      }

      const prevComparable = JSON.parse(JSON.stringify(current));
      const nextComparable = JSON.parse(JSON.stringify(next));
      delete prevComparable.site?.syncedAt;
      delete nextComparable.site?.syncedAt;
      const hasChanged = JSON.stringify(prevComparable) !== JSON.stringify(nextComparable);
      if (hasChanged) {
        next.site.syncedAt = formatDateJst(new Date().toISOString());
        writeSiteDataFile(next);
        writeFeedIfChanged(next);
        writeSitemapIfChanged(next);
        writeSplitDataJsonIfChanged(next);
      }
      responder.step("sync", "done", hasChanged ? `${count}件同期` : "最新（変更なし）");

      responder.step("check", "running", "サイト整合性チェック中...");
      const checkRes = await runProcess(process.execPath, ["scripts/check-site.mjs"]);
      logs.push(`[check-site] ${checkRes.stdout || (checkRes.ok ? "OK" : checkRes.stderr)}`);
      if (!checkRes.ok) {
        rollbackSyncOutputs();
        responder.step("check", "error", "整合性チェック失敗（ロールバック）");
        responder.finish(400, { ok: false, error: "整合性チェックに失敗したため変更を元に戻しました。", logs });
        return;
      }
      responder.step("check", "done", "チェック通過");

      let pushed = false;
      if (publish) {
        const gitRes = await gitCommitAndPush({
          paths: ["data.js", "data/", "feed.xml", "sitemap.xml"],
          commitMessage: `sync ${source} via local studio`,
          responder,
          logs,
          noChangeLabel: "最新",
          noChangeLog: `[git] ${LABELS[source]} に新しい更新はありませんでした。`,
        });
        if (!gitRes.ok) {
          responder.finish(500, { ok: false, error: gitRes.error, logs });
          return;
        }
        pushed = gitRes.pushed;
      } else {
        responder.step("git", "skipped", "ローカルのみ");
      }

      responder.finish(200, { ok: true, source, count, hasChanged, pushed, logs });
    } catch (err) {
      rollbackSyncOutputs();
      logs.push(`[error] ${err.message}`);
      responder.finish(500, { ok: false, error: err.message, logs });
    } finally {
      ctx.setBusy(false);
    }
  }

  async function handleStudioToolApi(req, res, useStream) {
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
    const tool = String(body?.tool || "").trim();
    const publish = Boolean(body?.publish);
    if (!["check-links", "generate-ogp"].includes(tool)) {
      sendJson(res, 400, { ok: false, error: `不正なツール指定です: ${tool}` });
      return;
    }

    ctx.setBusy(true);
    const responder = createStreamResponder(res, useStream);
    const logs = [];
    try {
      responder.step("place", "skipped", "スキップ");
      responder.step("optimize", "skipped", "スキップ");

      if (tool === "check-links") {
        responder.step("sync", "skipped", "スキップ");
        responder.step("check", "running", "サイト整合性＆外部リンク切れ検査中...");
        const checkRes = await runProcess(process.execPath, ["scripts/check-site.mjs", "--check-links"]);
        logs.push(`[check-site --check-links] ${checkRes.stdout || checkRes.stderr || "OK"}`);
        if (!checkRes.ok) {
          responder.step("check", "error", "問題またはリンク切れを検出");
          responder.finish(400, { ok: false, error: "サイト診断でエラーまたはリンク切れが見つかりました。", logs });
          return;
        }
        responder.step("check", "done", "診断パス");
        responder.step("git", "skipped", "検査のみ");
        responder.finish(200, { ok: true, tool, logs });
        return;
      }

      responder.step("sync", "running", "全 11 ページの OGP 画像を再生成中...");
      const ogpRes = await runProcess(process.execPath, ["scripts/generate-ogp.mjs"]);
      logs.push(`[generate-ogp] ${ogpRes.stdout || (ogpRes.ok ? "OK" : ogpRes.stderr)}`);
      if (!ogpRes.ok) {
        responder.step("sync", "error", "OGP 生成に失敗");
        responder.finish(500, { ok: false, error: "OGP 画像の再生成に失敗しました。", logs });
        return;
      }
      responder.step("sync", "done", "OGP 生成完了");

      responder.step("check", "running", "サイト整合性チェック中...");
      const checkRes = await runProcess(process.execPath, ["scripts/check-site.mjs"]);
      logs.push(`[check-site] ${checkRes.stdout || (checkRes.ok ? "OK" : checkRes.stderr)}`);
      if (!checkRes.ok) {
        responder.step("check", "error", "整合性チェック失敗");
        responder.finish(500, { ok: false, error: "整合性チェックに失敗しました。", logs });
        return;
      }
      responder.step("check", "done", "チェック通過");

      let pushed = false;
      if (publish) {
        const gitRes = await gitCommitAndPush({
          paths: ["assets/ogp.png", "assets/ogp/"],
          commitMessage: "refresh ogp images via local studio",
          responder,
          logs,
          noChangeLabel: "変更なし",
          noChangeLog: "[git] OGP 画像に変更はありませんでした。",
        });
        if (!gitRes.ok) {
          responder.finish(500, { ok: false, error: gitRes.error, logs });
          return;
        }
        pushed = gitRes.pushed;
      } else {
        responder.step("git", "skipped", "ローカルのみ");
      }
      responder.finish(200, { ok: true, tool, pushed, logs });
    } catch (err) {
      logs.push(`[error] ${err.message}`);
      responder.finish(500, { ok: false, error: err.message, logs });
    } finally {
      ctx.setBusy(false);
    }
  }

  return { handleSyncSourceApi, handleStudioToolApi };
}
