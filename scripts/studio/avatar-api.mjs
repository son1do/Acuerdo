import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeSplitDataJsonIfChanged, writeSwVersionIfChanged } from "../sync/outputs.mjs";

export function getVrchatPortraitsFromData(d) {
  return Array.isArray(d?.site?.aboutVrchatPortraits)
    ? d.site.aboutVrchatPortraits
        .filter((a) => a && a.src && a.name)
        .map((a) => ({
          name: String(a.name).trim(),
          src: String(a.src).trim(),
          accent: String(a.accent || "rgba(245, 235, 210, 0.24)").trim(),
        }))
    : [];
}

export function createAvatarHandlers(ctx) {
  const { ROOT, sendJson, readJsonBody, createStreamResponder, loadSiteDataFile, writeSiteDataFile, runProcess, gitCommitAndPush } = ctx;

  async function handleAboutAvatarManageApi(req, res, useStream) {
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

    const incoming = Array.isArray(body?.avatars) ? body.avatars : [];
    const publish = Boolean(body?.publish);
    const cleaned = incoming
      .map((a) => ({
        name: String(a?.name || "").trim(),
        src: String(a?.src || "").trim(),
        accent: /^rgba?\([0-9.,\s]+\)$/.test(String(a?.accent || "").trim())
          ? String(a.accent).trim()
          : "rgba(245, 235, 210, 0.24)",
      }))
      .filter((a) => a.name && /^\.\/assets\/about\/vrchat-avatar-\d+\.webp$/i.test(a.src));

    if (cleaned.length === 0) {
      sendJson(res, 400, { ok: false, error: "最低 1 体の有効なアバターが必要です。" });
      return;
    }

    ctx.setBusy(true);
    const responder = createStreamResponder(res, useStream);
    const logs = [];
    const prevData = loadSiteDataFile();
    const prevAvatars = getVrchatPortraitsFromData(prevData);
    const keepSrcs = new Set(cleaned.map((a) => a.src));
    const removedBackups = [];

    try {
      responder.step("place", "running", "data.js の VRChat アバター一覧を更新中...");
      const nextData = JSON.parse(JSON.stringify(prevData));
      nextData.site.aboutVrchatPortraits = cleaned;
      writeSiteDataFile(nextData);
      writeSplitDataJsonIfChanged(nextData);

      const gitPaths = ["data.js", "data/", "sw.js"];
      for (const prev of prevAvatars) {
        if (!keepSrcs.has(prev.src) && /^\.\/assets\/about\/vrchat-avatar-\d+\.webp$/i.test(prev.src)) {
          const rel = prev.src.replace(/^\.\//, "");
          const abs = path.join(ROOT, rel);
          if (fs.existsSync(abs)) {
            removedBackups.push({ abs, buf: fs.readFileSync(abs) });
            fs.unlinkSync(abs);
            gitPaths.push(rel);
            logs.push(`[delete] ${rel}`);
          }
        }
      }
      const ogpRes = await runProcess(process.execPath, ["scripts/generate-ogp.mjs"]);
      if (ogpRes.ok) {
        gitPaths.push("assets/ogp/about.png");
        logs.push("[ogp] assets/ogp/about.png を更新しました。");
      }
      writeSwVersionIfChanged();
      responder.step("place", "done", `VRChat アバター (${cleaned.length} 体) を更新しました`);
      responder.step("optimize", "skipped", "スキップ");
      responder.step("sync", "skipped", "スキップ");

      responder.step("check", "running", "サイト整合性チェック中...");
      const checkRes = await runProcess(process.execPath, ["scripts/check-site.mjs"]);
      logs.push(`[check-site] ${checkRes.stdout || (checkRes.ok ? "OK" : checkRes.stderr)}`);
      if (!checkRes.ok) {
        throw new Error("整合性チェックに失敗したため変更を元に戻しました。");
      }
      responder.step("check", "done", "チェック通過");

      let pushed = false;
      if (publish) {
        const gitRes = await gitCommitAndPush({
          paths: gitPaths,
          commitMessage: "update VRChat avatar showcase order and metadata via local studio",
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
      responder.finish(200, { ok: true, avatars: cleaned, pushed, logs });
    } catch (err) {
      try {
        writeSiteDataFile(prevData);
        for (const b of removedBackups) {
          fs.writeFileSync(b.abs, b.buf);
        }
      } catch {
        // Ignore rollback error
      }
      logs.push(`[error] ${err.message}`);
      responder.finish(500, { ok: false, error: err.message, logs });
    } finally {
      ctx.setBusy(false);
    }
  }

  async function handleAboutAvatarUploadApi(req, res, useStream) {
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

    const target = body?.target === "ff14" ? "ff14" : "vrchat";
    const avatarName = String(body?.name || "").trim();
    const accentRaw = String(body?.accent || "").trim();
    const accent = /^rgba?\([0-9.,\s]+\)$/.test(accentRaw) ? accentRaw : "rgba(245, 235, 210, 0.24)";
    const addToProfileTag = body?.addToProfileTag !== false;
    const dataUrl = String(body?.dataUrl || "");
    const publish = Boolean(body?.publish);

    if (target === "vrchat" && !avatarName) {
      sendJson(res, 400, { ok: false, error: "VRChat アバター名を入力してください。" });
      return;
    }
    const m = dataUrl.match(/^data:image\/(png|webp|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) {
      sendJson(res, 400, { ok: false, error: "対応している画像形式（PNG / WebP / JPEG）を選択してください。" });
      return;
    }

    ctx.setBusy(true);
    const responder = createStreamResponder(res, useStream);
    const logs = [];
    const aboutDir = path.join(ROOT, "assets", "about");
    const aboutHtmlPath = path.join(ROOT, "about.html");
    const prevAboutHtml = fs.existsSync(aboutHtmlPath) ? fs.readFileSync(aboutHtmlPath, "utf8") : "";
    const prevDataBackup = target === "vrchat" && addToProfileTag ? loadSiteDataFile() : null;
    const tmpInput = path.join(os.tmpdir(), `sonido-avatar-${Date.now()}.${m[1] === "jpeg" ? "jpg" : m[1]}`);
    let destAbs = "";
    let prevDestBuf = null;

    try {
      fs.mkdirSync(aboutDir, { recursive: true });
      fs.writeFileSync(tmpInput, Buffer.from(m[2], "base64"));

      let relAssetPath = "";
      let nextAvatarNum = 0;
      if (target === "ff14") {
        relAssetPath = "./assets/about/ff14-character.webp";
        destAbs = path.join(aboutDir, "ff14-character.webp");
        if (fs.existsSync(destAbs)) prevDestBuf = fs.readFileSync(destAbs);
      } else {
        const existingNums = fs
          .readdirSync(aboutDir)
          .map((f) => f.match(/^vrchat-avatar-(\d+)\.webp$/i))
          .filter(Boolean)
          .map((mm) => Number(mm[1]));
        nextAvatarNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
        relAssetPath = `./assets/about/vrchat-avatar-${nextAvatarNum}.webp`;
        destAbs = path.join(aboutDir, `vrchat-avatar-${nextAvatarNum}.webp`);
      }

      responder.step("optimize", "running", "透過トリミング＆WebP変換中...");
      let vf = "scale=-1:min(1100\\,ih):flags=lanczos";
      if (process.platform === "win32") {
        const psScript = `
  Add-Type -AssemblyName System.Drawing
  $bmp = [System.Drawing.Bitmap]::FromFile($args[0])
  $w = $bmp.Width; $h = $bmp.Height
  $minX = $w; $minY = $h; $maxX = 0; $maxY = 0
  $rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
  $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $bytes = New-Object byte[] ($data.Stride * $h)
  [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
  $bmp.UnlockBits($data)
  $stride = $data.Stride
  for ($y = 0; $y -lt $h; $y++) {
    $row = $y * $stride
    for ($x = 0; $x -lt $w; $x++) {
      if ($bytes[$row + $x * 4 + 3] -gt 8) {
        if ($x -lt $minX) { $minX = $x }
        if ($x -gt $maxX) { $maxX = $x }
        if ($y -lt $minY) { $minY = $y }
        if ($y -gt $maxY) { $maxY = $y }
      }
    }
  }
  $bmp.Dispose()
  if ($maxX -ge $minX -and $maxY -ge $minY) {
    $pad = 16
    $cx = [Math]::Max(0, $minX - $pad)
    $cy = [Math]::Max(0, $minY - $pad)
    $cw = [Math]::Min($w - $cx, ($maxX - $minX + 1) + $pad * 2)
    $ch = [Math]::Min($h - $cy, ($maxY - $minY + 1) + $pad * 2)
    Write-Output "$cw:$ch:$cx:$cy"
  }`;
        const bboxRes = await runProcess("powershell.exe", ["-NoProfile", "-Command", psScript, tmpInput]);
        const cropText = (bboxRes.stdout || "").trim();
        if (bboxRes.ok && /^\d+:\d+:\d+:\d+$/.test(cropText)) {
          vf = `crop=${cropText},scale=-1:min(1100\\,ih):flags=lanczos`;
          logs.push(`[crop] ${cropText}`);
        }
      }

      const ffRes = await runProcess("ffmpeg", [
        "-y",
        "-v",
        "error",
        "-i",
        tmpInput,
        "-vf",
        vf,
        "-c:v",
        "libwebp",
        "-quality",
        "90",
        "-compression_level",
        "4",
        destAbs,
      ]);
      if (!ffRes.ok || !fs.existsSync(destAbs)) {
        throw new Error(`WebP変換に失敗しました: ${ffRes.stderr || "ffmpeg error"}`);
      }
      logs.push(`[webp] ${relAssetPath} (${fs.statSync(destAbs).size} bytes)`);
      responder.step("optimize", "done", "WebP最適化完了");

      responder.step("place", "running", "about.html と SW キャッシュを更新中...");
      const gitPaths = [relAssetPath.replace(/^\.\//, ""), "sw.js"];
      if (target === "vrchat") {
        const prevData = prevDataBackup || loadSiteDataFile();
        const nextData = JSON.parse(JSON.stringify(prevData));
        const currentAvatars = getVrchatPortraitsFromData(nextData);
        currentAvatars.push({ name: avatarName, src: relAssetPath, accent });
        nextData.site.aboutVrchatPortraits = currentAvatars;

        if (addToProfileTag) {
          if (!Array.isArray(nextData.site.aboutVrchat)) nextData.site.aboutVrchat = [];
          let avatarRow = nextData.site.aboutVrchat.find((r) => r && r.label === "Avatar");
          if (!avatarRow) {
            avatarRow = { label: "Avatar", value: "" };
            nextData.site.aboutVrchat.push(avatarRow);
          }
          const existingNames = String(avatarRow.value || "")
            .split("·")
            .map((s) => s.trim())
            .filter(Boolean);
          if (!existingNames.includes(avatarName)) {
            existingNames.push(avatarName);
            avatarRow.value = existingNames.join(" · ");
            logs.push(`[data.js] VRChat Avatar 一覧に「${avatarName}」を自動追記しました。`);
          }
        }
        writeSiteDataFile(nextData);
        writeSplitDataJsonIfChanged(nextData);
        gitPaths.push("data.js", "data/");
        logs.push(`[data.js] VRChat アバター「${avatarName}」(#${currentAvatars.length}) を追加しました。`);
      }
      const ogpRes = await runProcess(process.execPath, ["scripts/generate-ogp.mjs"]);
      if (ogpRes.ok) {
        gitPaths.push("assets/ogp/about.png");
        logs.push("[ogp] assets/ogp/about.png を更新しました。");
      }
      writeSwVersionIfChanged();
      responder.step("place", "done", "配置＆SWキャッシュ更新完了");
      responder.step("sync", "skipped", "スキップ");

      responder.step("check", "running", "サイト整合性チェック中...");
      const checkRes = await runProcess(process.execPath, ["scripts/check-site.mjs"]);
      logs.push(`[check-site] ${checkRes.stdout || (checkRes.ok ? "OK" : checkRes.stderr)}`);
      if (!checkRes.ok) {
        throw new Error("整合性チェックに失敗したため変更を元に戻しました。");
      }
      responder.step("check", "done", "チェック通過");

      let pushed = false;
      if (publish) {
        const msg =
          target === "ff14"
            ? "update FF14 character image via local studio"
            : `add ${avatarName} avatar to VRChat showcase via local studio`;
        const gitRes = await gitCommitAndPush({
          paths: gitPaths,
          commitMessage: msg,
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

      responder.finish(200, { ok: true, target, path: relAssetPath, name: avatarName, pushed, logs });
    } catch (err) {
      try {
        if (prevAboutHtml) fs.writeFileSync(aboutHtmlPath, prevAboutHtml, "utf8");
        if (prevDataBackup) writeSiteDataFile(prevDataBackup);
        if (destAbs) {
          if (prevDestBuf) fs.writeFileSync(destAbs, prevDestBuf);
          else if (fs.existsSync(destAbs)) fs.unlinkSync(destAbs);
        }
      } catch {
        // Ignore rollback error
      }
      logs.push(`[error] ${err.message}`);
      responder.finish(500, { ok: false, error: err.message, logs });
    } finally {
      try {
        if (fs.existsSync(tmpInput)) fs.unlinkSync(tmpInput);
      } catch {
        // Ignore temp cleanup error
      }
      ctx.setBusy(false);
    }
  }

  return { handleAboutAvatarManageApi, handleAboutAvatarUploadApi };
}
