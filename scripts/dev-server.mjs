import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { formatDateJst } from "./sync/common.mjs";
import { fetchAllPublicRepos, fetchPinnedWorks } from "./sync/github.mjs";
import { fetchNoteArticles } from "./sync/notes.mjs";
import { fetchLetterboxdFilms } from "./sync/letterboxd.mjs";
import { fetchYoutubeChannelVideos, syncYoutubePlaylistTracks } from "./sync/youtube-music.mjs";
import { writeFeedIfChanged, writeSitemapIfChanged, writeSplitDataJsonIfChanged, writeSwVersionIfChanged } from "./sync/outputs.mjs";

const PORT = Number(process.env.PORT) || 8080;
const HOST = "127.0.0.1";
const ROOT = process.cwd();
const DATA_PATH = path.join(ROOT, "data.js");
const CONFIG_PATH = path.join(ROOT, ".local-uploader.json");
const UPLOADER_UI_PATH = path.join(ROOT, "scripts", "uploader-ui.html");
const STUDIO_CSS_PATH = path.join(ROOT, "scripts", "studio.css");
const STUDIO_UPLOADER_JS_PATH = path.join(ROOT, "scripts", "studio-uploader.js");
const STUDIO_CMS_JS_PATH = path.join(ROOT, "scripts", "studio-cms.js");
const MAX_BODY_BYTES = 120 * 1024 * 1024; // 120MB for multi-image drag & drop

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
};

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

const CATEGORY_DIRS = {
  ff14: path.join(ROOT, "assets", "screenshots", "ff14"),
  vrchat: path.join(ROOT, "assets", "screenshots", "vrchat"),
  bns: path.join(ROOT, "assets", "screenshots", "bns"),
  photo: path.join(ROOT, "assets", "photos"),
  art: path.join(ROOT, "assets", "art"),
  world: path.join(ROOT, "assets", "worlds"),
};

const THUMB_SUBDIRS = {
  ff14: path.join(ROOT, "assets", "thumbs", "screenshots", "ff14"),
  vrchat: path.join(ROOT, "assets", "thumbs", "screenshots", "vrchat"),
  bns: path.join(ROOT, "assets", "thumbs", "screenshots", "bns"),
  photo: path.join(ROOT, "assets", "thumbs", "photos"),
  art: path.join(ROOT, "assets", "thumbs", "art"),
  world: path.join(ROOT, "assets", "thumbs", "worlds"),
};

// In-memory token -> absolute file path registry (prevents arbitrary local file reads)
const recentTokenMap = new Map();
let isProcessingJob = false;

function detectDefaultSources() {
  const home = os.homedir();
  const pickExisting = (candidates) => candidates.find((p) => p && fs.existsSync(p)) || candidates[0] || "";

  const vrchat = pickExisting([
    path.join(home, "Pictures", "VRChat"),
    path.join(home, "OneDrive", "Pictures", "VRChat"),
    path.join(home, "OneDrive", "画像", "VRChat"),
  ]);
  const ff14 = pickExisting([
    path.join(home, "OneDrive", "画像", "FF14"),
    path.join(home, "OneDrive", "Pictures", "FF14"),
    path.join(home, "Pictures", "FF14"),
    path.join(home, "Documents", "My Games", "FINAL FANTASY XIV - A Realm Reborn", "screenshots"),
    path.join(home, "OneDrive", "Documents", "My Games", "FINAL FANTASY XIV - A Realm Reborn", "screenshots"),
    path.join(home, "OneDrive", "ドキュメント", "My Games", "FINAL FANTASY XIV - A Realm Reborn", "screenshots"),
  ]);
  const bns = pickExisting([
    path.join(home, "OneDrive", "画像", "BladeAndSouls"),
    path.join(home, "OneDrive", "Pictures", "BladeAndSouls"),
    path.join(home, "Pictures", "BladeAndSouls"),
    path.join(home, "Pictures", "BnS"),
    path.join(home, "OneDrive", "Pictures", "BnS"),
    path.join(home, "OneDrive", "画像", "BnS"),
  ]);

  return { vrchat, ff14, bns, custom: "" };
}

function loadConfig() {
  const defaults = detectDefaultSources();
  if (!fs.existsSync(CONFIG_PATH)) {
    return { sources: defaults };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    return {
      sources: {
        vrchat: typeof raw?.sources?.vrchat === "string" ? raw.sources.vrchat : defaults.vrchat,
        ff14: typeof raw?.sources?.ff14 === "string" ? raw.sources.ff14 : defaults.ff14,
        bns: typeof raw?.sources?.bns === "string" ? raw.sources.bns : defaults.bns,
        custom: typeof raw?.sources?.custom === "string" ? raw.sources.custom : "",
      },
    };
  } catch {
    return { sources: defaults };
  }
}

function saveConfig(next) {
  const current = loadConfig();
  const merged = {
    sources: {
      vrchat: typeof next?.sources?.vrchat === "string" ? next.sources.vrchat.trim() : current.sources.vrchat,
      ff14: typeof next?.sources?.ff14 === "string" ? next.sources.ff14.trim() : current.sources.ff14,
      bns: typeof next?.sources?.bns === "string" ? next.sources.bns.trim() : current.sources.bns,
      custom: typeof next?.sources?.custom === "string" ? next.sources.custom.trim() : current.sources.custom,
    },
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2) + "\n", "utf8");
  return merged;
}

function collectExistingBasenames() {
  const set = new Set();
  for (const dir of Object.values(CATEGORY_DIRS)) {
    if (!fs.existsSync(dir)) continue;
    try {
      for (const entry of fs.readdirSync(dir)) {
        const ext = path.extname(entry).toLowerCase();
        if (IMAGE_EXTS.has(ext)) {
          set.add(path.basename(entry, ext).toLowerCase());
        }
      }
    } catch {
      // Ignore unreadable dir
    }
  }
  return set;
}

function scanImagesRecursive(dir, maxDepth = 3, depth = 0, out = []) {
  if (!dir || depth > maxDepth || !fs.existsSync(dir)) return out;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (depth < maxDepth) scanImagesRecursive(full, maxDepth, depth + 1, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!IMAGE_EXTS.has(ext)) continue;
      try {
        const st = fs.statSync(full);
        out.push({ fullPath: full, name: entry.name, ext, size: st.size, mtimeMs: st.mtimeMs });
      } catch {
        // Skip unreadable file
      }
    }
  }
  return out;
}

function getPeriodCutoffMs(period) {
  const now = Date.now();
  if (period === "today") {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  if (period === "week") return now - 7 * 24 * 60 * 60 * 1000;
  if (period === "month") return now - 30 * 24 * 60 * 60 * 1000;
  return 0;
}

function scanRecentScreenshots({
  sourceFilter = "all",
  period = "all",
  query = "",
  hideImported = false,
  offset = 0,
  limit = 60,
} = {}) {
  const cfg = loadConfig();
  const importedBases = collectExistingBasenames();
  const cutoff = getPeriodCutoffMs(period);
  const qLower = String(query || "").trim().toLowerCase();

  const sourceList = [
    { key: "vrchat", dir: cfg.sources.vrchat, defaultCategory: "vrchat" },
    { key: "ff14", dir: cfg.sources.ff14, defaultCategory: "ff14" },
    { key: "bns", dir: cfg.sources.bns, defaultCategory: "bns" },
    { key: "custom", dir: cfg.sources.custom, defaultCategory: "photo" },
  ];

  const allItems = [];
  for (const src of sourceList) {
    if (sourceFilter !== "all" && sourceFilter !== src.key) continue;
    if (!src.dir || !fs.existsSync(src.dir)) continue;
    const found = scanImagesRecursive(src.dir, 3);
    for (const f of found) {
      if (cutoff > 0 && f.mtimeMs < cutoff) continue;
      if (qLower && !f.name.toLowerCase().includes(qLower)) continue;
      const baseLower = path.basename(f.name, f.ext).toLowerCase();
      const imported = importedBases.has(baseLower);
      if (hideImported && imported) continue;
      allItems.push({
        ...f,
        source: src.key,
        defaultCategory: src.defaultCategory,
        imported,
      });
    }
  }

  allItems.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const safeOffset = Math.max(0, Number(offset) || 0);
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 60));
  const sliced = allItems.slice(safeOffset, safeOffset + safeLimit);

  const mapped = sliced.map((it) => {
    const token = crypto.createHash("sha1").update(it.fullPath).digest("hex").slice(0, 16);
    if (recentTokenMap.has(token)) recentTokenMap.delete(token);
    recentTokenMap.set(token, {
      fullPath: it.fullPath,
      name: it.name,
      defaultCategory: it.defaultCategory,
    });
    while (recentTokenMap.size > 2000) {
      const oldestKey = recentTokenMap.keys().next().value;
      recentTokenMap.delete(oldestKey);
    }
    return {
      token,
      name: it.name,
      source: it.source,
      defaultCategory: it.defaultCategory,
      size: it.size,
      mtimeMs: it.mtimeMs,
      imported: it.imported,
    };
  });

  return {
    items: mapped,
    total: allItems.length,
    hasMore: safeOffset + sliced.length < allItems.length,
  };
}

function listPublishedMedia(categoryFilter = "all", query = "") {
  const qLower = String(query || "").trim().toLowerCase();
  const out = [];
  for (const [cat, dir] of Object.entries(CATEGORY_DIRS)) {
    if (categoryFilter !== "all" && categoryFilter !== cat) continue;
    if (!fs.existsSync(dir)) continue;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!IMAGE_EXTS.has(ext)) continue;
      if (qLower && !entry.name.toLowerCase().includes(qLower)) continue;
      const full = path.join(dir, entry.name);
      let st;
      try {
        st = fs.statSync(full);
      } catch {
        continue;
      }
      const rel = path.relative(ROOT, full).replace(/\\/g, "/");
      const thumbDir = THUMB_SUBDIRS[cat];
      const thumbCandidate = thumbDir ? path.join(thumbDir, `${path.parse(entry.name).name}.webp`) : "";
      const thumbRel =
        thumbCandidate && fs.existsSync(thumbCandidate)
          ? path.relative(ROOT, thumbCandidate).replace(/\\/g, "/")
          : rel;
      out.push({
        relPath: rel,
        thumbPath: thumbRel,
        category: cat,
        name: entry.name,
        size: st.size,
        mtimeMs: st.mtimeMs,
      });
    }
  }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out;
}

function updateMetadataJson({ metaPath, relPrefix, savedRelPaths, fields, allowClear }) {
  let list = [];
  if (fs.existsSync(metaPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  for (const rel of savedRelPaths) {
    if (!rel.startsWith(relPrefix)) continue;
    const stem = path.parse(path.basename(rel)).name;
    const idx = list.findIndex(
      (m) => m && path.parse(String(m.file || "")).name.toLowerCase() === stem.toLowerCase()
    );
    const base =
      idx >= 0 ? { ...list[idx], file: list[idx].file || `${stem}.webp` } : { file: `${stem}.webp` };
    for (const [key, val] of Object.entries(fields)) {
      if (val) base[key] = val;
      else if (allowClear) delete base[key];
    }
    const hasExtraKeys = Object.keys(base).some((k) => k !== "file");
    if (!hasExtraKeys) {
      if (idx >= 0) list.splice(idx, 1);
    } else if (idx >= 0) {
      list[idx] = base;
    } else {
      list.push(base);
    }
  }
  fs.writeFileSync(metaPath, JSON.stringify(list, null, 2) + "\n", "utf8");
}

function appendMetadataOverride(category, savedRelPaths, meta, options = {}) {
  if (!meta || typeof meta !== "object") return;
  const allowClear = Boolean(options.allowClear);
  const title = String(meta.title || "").trim();
  const caption = String(meta.caption || "").trim();
  const artist = String(meta.artist || "").trim();
  if (!allowClear && !title && !caption && !artist) return;

  if (category === "art" && (allowClear || artist || title || caption)) {
    updateMetadataJson({
      metaPath: path.join(CATEGORY_DIRS.art, "art.json"),
      relPrefix: "assets/art/",
      savedRelPaths,
      fields: { title, artist, caption },
      allowClear,
    });
  }

  if (category === "world" && (allowClear || title || caption)) {
    updateMetadataJson({
      metaPath: path.join(CATEGORY_DIRS.world, "worlds.json"),
      relPrefix: "assets/worlds/",
      savedRelPaths,
      fields: { title, caption },
      allowClear,
    });
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function createStreamResponder(res, useStream) {
  if (useStream) {
    res.writeHead(200, {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    });
  }
  return {
    step(step, status, message = "") {
      if (useStream) {
        res.write(JSON.stringify({ type: "step", step, status, message }) + "\n");
      }
    },
    finish(statusCode, payload) {
      if (useStream) {
        res.write(JSON.stringify({ type: "done", ...payload }) + "\n");
        res.end();
      } else {
        sendJson(res, statusCode, payload);
      }
    },
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Payload too large (max 120MB)"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function sanitizeFileName(rawName) {
  const base = path.basename(String(rawName || "image.png")).replace(/[<>:"/\\|?*\x00-\x1f]/g, "_");
  const ext = path.extname(base).toLowerCase();
  if (!IMAGE_EXTS.has(ext)) return null;
  return base;
}

function resolveUniquePath(dir, filename) {
  const ext = path.extname(filename);
  const stem = path.basename(filename, ext);
  let candidate = path.join(dir, filename);
  let idx = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${stem}_${idx}${ext}`);
    idx += 1;
  }
  return candidate;
}

function runProcess(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd: ROOT, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        code: err && typeof err.code === "number" ? err.code : 0,
        stdout: String(stdout || "").trim(),
        stderr: String(stderr || "").trim(),
      });
    });
  });
}

async function gitCommitAndPush({
  paths,
  commitMessage,
  responder,
  logs,
  noChangeLabel = "変更なし",
  noChangeLog = "[git] コミット対象の変更がありませんでした。",
}) {
  responder.step("git", "running", "Git commit & push 実行中...");
  const addRes = await runProcess("git", ["add", "-A", ...paths]);
  if (!addRes.ok) {
    logs.push(`[git add] ${addRes.stderr}`);
    responder.step("git", "error", "git add 失敗");
    return { ok: false, pushed: false, error: "git add に失敗しました。" };
  }

  const diffRes = await runProcess("git", ["diff", "--cached", "--quiet"]);
  if (diffRes.ok) {
    logs.push(noChangeLog);
    responder.step("git", "done", noChangeLabel);
    return { ok: true, pushed: false };
  }

  const commitRes = await runProcess("git", ["commit", "-m", commitMessage]);
  logs.push(`[git commit] ${commitRes.stdout || commitRes.stderr}`);
  if (!commitRes.ok) {
    await runProcess("git", ["reset"]);
    responder.step("git", "error", "git commit 失敗");
    return { ok: false, pushed: false, error: "git commit に失敗しました。" };
  }

  const pullRes = await runProcess("git", ["pull", "--rebase", "--autostash", "origin", "main"]);
  if (!pullRes.ok) {
    logs.push(`[git pull --rebase] ${pullRes.stderr || pullRes.stdout}`);
    await runProcess("git", ["rebase", "--abort"]);
    responder.step("git", "error", "git pull --rebase 失敗");
    return { ok: false, pushed: false, error: "リモートとの同期（git pull --rebase）に失敗しました。" };
  }

  const pushRes = await runProcess("git", ["push", "origin", "main"]);
  logs.push(`[git push] ${pushRes.stdout || pushRes.stderr || "Pushed to origin/main"}`);
  if (!pushRes.ok) {
    responder.step("git", "error", "git push 失敗");
    return { ok: false, pushed: false, error: "git push に失敗しました。" };
  }

  responder.step("git", "done", "公開完了");
  return { ok: true, pushed: true };
}

async function runSyncPipeline({ responder, logs, publish, commitMessage }) {
  if (publish) {
    const prePull = await runProcess("git", ["pull", "--rebase", "--autostash", "origin", "main"]);
    if (!prePull.ok) {
      logs.push(`[git pre-pull] ${prePull.stderr || prePull.stdout}`);
      await runProcess("git", ["rebase", "--abort"]);
    }
  }

  responder.step("optimize", "running", "WebP最適化＆サムネイル生成中...");
  const optRes = await runProcess(process.execPath, ["scripts/optimize-images.mjs"]);
  logs.push(`[optimize-images] ${optRes.stdout || (optRes.ok ? "OK" : optRes.stderr)}`);
  if (!optRes.ok) {
    responder.step("optimize", "error", "画像最適化に失敗");
    return { ok: false, error: "画像最適化に失敗しました。", pushed: false };
  }
  responder.step("optimize", "done", "WebP最適化完了");

  responder.step("sync", "running", "data.js / RSS / sitemap 同期中...");
  const syncRes = await runProcess(process.execPath, ["scripts/sync-content.mjs"]);
  logs.push(`[sync-content] ${syncRes.stdout || (syncRes.ok ? "OK" : syncRes.stderr)}`);
  if (!syncRes.ok) {
    responder.step("sync", "error", "コンテンツ同期に失敗");
    return { ok: false, error: "コンテンツ同期に失敗しました。", pushed: false };
  }
  responder.step("sync", "done", "同期完了");

  responder.step("check", "running", "サイト整合性チェック中...");
  const checkRes = await runProcess(process.execPath, ["scripts/check-site.mjs"]);
  logs.push(`[check-site] ${checkRes.stdout || (checkRes.ok ? "OK" : checkRes.stderr)}`);
  if (!checkRes.ok) {
    responder.step("check", "error", "整合性チェックに失敗");
    return { ok: false, error: "サイト整合性チェックに失敗しました。", pushed: false };
  }
  responder.step("check", "done", "チェック通過");

  let pushed = false;
  if (publish) {
    const gitRes = await gitCommitAndPush({
      paths: [
        "data.js",
        "data/",
        "feed.xml",
        "sitemap.xml",
        "sw.js",
        "assets/screenshots/",
        "assets/photos/",
        "assets/art/",
        "assets/worlds/",
        "assets/thumbs/",
      ],
      commitMessage,
      responder,
      logs,
    });
    if (!gitRes.ok) return gitRes;
    pushed = gitRes.pushed;
  } else {
    responder.step("git", "skipped", "ローカルのみ");
  }

  return { ok: true, pushed };
}

async function handleUploadApi(req, res, useStream) {
  if (isProcessingJob) {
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

  const category = String(body.category || "auto");
  const publish = Boolean(body.publish);
  const droppedFiles = Array.isArray(body.files) ? body.files : [];
  const recentTokens = Array.isArray(body.recentTokens) ? body.recentTokens : [];
  const meta = body.meta && typeof body.meta === "object" ? body.meta : null;

  if (droppedFiles.length === 0 && recentTokens.length === 0) {
    sendJson(res, 400, { ok: false, error: "追加する画像が選択されていません。" });
    return;
  }
  if (category !== "auto" && !CATEGORY_DIRS[category]) {
    sendJson(res, 400, { ok: false, error: `不正なカテゴリです: ${category}` });
    return;
  }

  isProcessingJob = true;
  const responder = createStreamResponder(res, useStream);
  const logs = [];
  const savedFiles = [];
  let beforeBytes = 0;

  try {
    responder.step("place", "running", "画像を配置中...");
    for (const f of droppedFiles) {
      const targetCat = category === "auto" ? "vrchat" : category;
      const targetDir = CATEGORY_DIRS[targetCat];
      const safeName = sanitizeFileName(f && f.name);
      if (!safeName) {
        logs.push(`スキップ（非対応形式）: ${f && f.name}`);
        continue;
      }
      const dataUrl = String((f && f.dataUrl) || "");
      const commaIdx = dataUrl.indexOf(",");
      if (commaIdx < 0) {
        logs.push(`スキップ（不正データ）: ${safeName}`);
        continue;
      }
      const buf = Buffer.from(dataUrl.slice(commaIdx + 1), "base64");
      beforeBytes += buf.length;
      fs.mkdirSync(targetDir, { recursive: true });
      const destPath = resolveUniquePath(targetDir, safeName);
      fs.writeFileSync(destPath, buf);
      savedFiles.push(path.relative(ROOT, destPath).replace(/\\/g, "/"));
    }

    for (const token of recentTokens) {
      const entry = recentTokenMap.get(String(token));
      if (!entry || !fs.existsSync(entry.fullPath)) {
        logs.push(`スキップ（ファイル未検出）: ${token}`);
        continue;
      }
      const targetCat = category === "auto" ? entry.defaultCategory : category;
      const targetDir = CATEGORY_DIRS[targetCat] || CATEGORY_DIRS.vrchat;
      const safeName = sanitizeFileName(entry.name);
      if (!safeName) continue;
      fs.mkdirSync(targetDir, { recursive: true });
      const destPath = resolveUniquePath(targetDir, safeName);
      fs.copyFileSync(entry.fullPath, destPath);
      try {
        beforeBytes += fs.statSync(destPath).size;
      } catch {
        // Ignore stat error
      }
      savedFiles.push(path.relative(ROOT, destPath).replace(/\\/g, "/"));
    }

    if (savedFiles.length === 0) {
      responder.step("place", "error", "保存対象なし");
      responder.finish(400, { ok: false, error: "有効な画像ファイルを保存できませんでした。", logs });
      return;
    }

    if (meta && (category === "art" || category === "world")) {
      appendMetadataOverride(category, savedFiles, meta);
      logs.push(`メタデータ (${category}) を保存しました。`);
    }
    logs.push(`画像 ${savedFiles.length} 件を配置しました: ${savedFiles.join(", ")}`);
    responder.step("place", "done", `${savedFiles.length}件配置`);

    const pipe = await runSyncPipeline({
      responder,
      logs,
      publish,
      commitMessage: `add ${savedFiles.length} gallery image${savedFiles.length > 1 ? "s" : ""}`,
    });

    if (!pipe.ok) {
      responder.finish(500, { ok: false, error: pipe.error, logs, savedFiles });
      return;
    }

    let afterBytes = 0;
    for (const rel of savedFiles) {
      const absOrig = path.join(ROOT, rel);
      const parsed = path.parse(absOrig);
      const absWebp = path.join(parsed.dir, `${parsed.name}.webp`);
      const target = fs.existsSync(absWebp) ? absWebp : absOrig;
      if (fs.existsSync(target)) {
        try {
          afterBytes += fs.statSync(target).size;
        } catch {
          // Ignore stat error
        }
      }
    }
    const savedPct =
      beforeBytes > 0 && afterBytes > 0
        ? Math.max(0, Math.round((1 - afterBytes / beforeBytes) * 100))
        : 0;

    responder.finish(200, {
      ok: true,
      count: savedFiles.length,
      savedFiles,
      beforeBytes,
      afterBytes,
      savedPct,
      pushed: pipe.pushed,
      logs,
    });
  } catch (err) {
    logs.push(`[error] ${err.message}`);
    responder.finish(500, { ok: false, error: err.message, logs });
  } finally {
    isProcessingJob = false;
  }
}

function resolveAllowedAssetPath(relPath) {
  const norm = String(relPath || "").replace(/\\/g, "/").replace(/^\.\//, "");
  for (const [cat, dir] of Object.entries(CATEGORY_DIRS)) {
    const abs = path.resolve(ROOT, norm);
    const dirWithSep = dir.endsWith(path.sep) ? dir : dir + path.sep;
    if (abs.startsWith(dirWithSep) && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      const ext = path.extname(abs).toLowerCase();
      if (IMAGE_EXTS.has(ext)) {
        return { abs, cat, name: path.basename(abs) };
      }
    }
  }
  return null;
}

function removeAssociatedThumb(cat, filename) {
  const thumbDir = THUMB_SUBDIRS[cat];
  if (!thumbDir) return;
  const thumbPath = path.join(thumbDir, `${path.parse(filename).name}.webp`);
  if (fs.existsSync(thumbPath)) {
    try {
      fs.unlinkSync(thumbPath);
    } catch {
      // Ignore unlink error
    }
  }
}

async function handleManageApi(req, res, useStream) {
  if (isProcessingJob) {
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

  const action = String(body.action || "");
  const items = Array.isArray(body.items) ? body.items : [];
  const targetCategory = String(body.targetCategory || "");
  const publish = Boolean(body.publish);

  if (!["delete", "move"].includes(action) || items.length === 0) {
    sendJson(res, 400, { ok: false, error: "操作または対象画像が不正です。" });
    return;
  }
  if (action === "move" && !CATEGORY_DIRS[targetCategory]) {
    sendJson(res, 400, { ok: false, error: `移動先カテゴリが不正です: ${targetCategory}` });
    return;
  }

  isProcessingJob = true;
  const responder = createStreamResponder(res, useStream);
  const logs = [];
  let affected = 0;

  try {
    responder.step("place", "running", action === "delete" ? "画像を削除中..." : `画像を ${targetCategory} へ移動中...`);
    for (const rel of items) {
      const resolved = resolveAllowedAssetPath(rel);
      if (!resolved) {
        logs.push(`スキップ（対象外）: ${rel}`);
        continue;
      }
      if (action === "delete") {
        fs.unlinkSync(resolved.abs);
        removeAssociatedThumb(resolved.cat, resolved.name);
        logs.push(`削除: ${rel}`);
        affected += 1;
      } else if (action === "move") {
        if (resolved.cat === targetCategory) {
          logs.push(`スキップ（同一カテゴリ）: ${rel}`);
          continue;
        }
        const destDir = CATEGORY_DIRS[targetCategory];
        fs.mkdirSync(destDir, { recursive: true });
        const destPath = resolveUniquePath(destDir, resolved.name);
        fs.renameSync(resolved.abs, destPath);
        removeAssociatedThumb(resolved.cat, resolved.name);
        logs.push(`移動: ${rel} -> ${path.relative(ROOT, destPath).replace(/\\/g, "/")}`);
        affected += 1;
      }
    }

    if (affected === 0) {
      responder.step("place", "error", "処理対象なし");
      responder.finish(400, { ok: false, error: "処理できる対象画像がありませんでした。", logs });
      return;
    }
    responder.step("place", "done", `${affected}件処理`);

    const commitMsg =
      action === "delete"
        ? `remove ${affected} gallery image${affected > 1 ? "s" : ""}`
        : `move ${affected} gallery image${affected > 1 ? "s" : ""} to ${targetCategory}`;

    const pipe = await runSyncPipeline({
      responder,
      logs,
      publish,
      commitMessage: commitMsg,
    });

    if (!pipe.ok) {
      responder.finish(500, { ok: false, error: pipe.error, logs });
      return;
    }

    responder.finish(200, {
      ok: true,
      count: affected,
      action,
      pushed: pipe.pushed,
      logs,
    });
  } catch (err) {
    logs.push(`[error] ${err.message}`);
    responder.finish(500, { ok: false, error: err.message, logs });
  } finally {
    isProcessingJob = false;
  }
}

function loadSiteDataFile() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(DATA_PATH, "utf8"), sandbox);
  return sandbox.window.SONIDO_DATA || {};
}

function writeSiteDataFile(nextData) {
  const serialized = `/**
 * Sonido ホームページ設定ファイル
 * URLやプロフィール、Noteの記事一覧はこのファイルを編集するだけで更新できます。
 * works・notes・films は GitHub Actions (scripts/sync-content.mjs) により自動同期されます。
 */
window.SONIDO_DATA = ${JSON.stringify(nextData, null, 2)};
`;
  fs.writeFileSync(DATA_PATH, serialized, "utf8");
}

function isValidStudioPost(req) {
  if (req.headers["x-studio-request"] !== "1") return false;
  const allowedOrigins = new Set([`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`]);
  const origin = String(req.headers.origin || "");
  if (origin) return allowedOrigins.has(origin);
  const referer = String(req.headers.referer || "");
  if (referer) {
    try {
      return allowedOrigins.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }
  return false;
}

function formatStarRating(ratingVal) {
  const num = Number(ratingVal);
  if (!Number.isFinite(num) || num <= 0) return "";
  const full = Math.floor(num);
  const half = num - full >= 0.5 ? "½" : "";
  return "★".repeat(Math.min(5, full)) + half;
}

async function handleSiteDataSave(req, res, useStream) {
  if (isProcessingJob) {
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

  isProcessingJob = true;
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
    isProcessingJob = false;
  }
}

function parseVrchatAvatarsFromHtml(html) {
  const list = [];
  const btnRe = /<button\b[^>]*class="about-avatar-thumb[^"]*"[^>]*>/g;
  for (const m of html.matchAll(btnRe)) {
    const tag = m[0];
    const nameM = tag.match(/data-vrchat-avatar-name="([^"]*)"/);
    const srcM = tag.match(/data-vrchat-avatar-src="([^"]*)"/);
    const accentM = tag.match(/data-vrchat-avatar-accent="([^"]*)"/);
    if (srcM) {
      list.push({
        name: nameM ? nameM[1] : "",
        src: srcM[1],
        accent: accentM ? accentM[1] : "rgba(245, 235, 210, 0.24)",
      });
    }
  }
  return list;
}

function rebuildVrchatAvatarsInHtml(html, avatars) {
  const escAttr = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const safeList = avatars.filter((a) => a && a.src && a.name);
  if (safeList.length === 0) {
    throw new Error("最低 1 体のアバターが必要です。");
  }
  const first = safeList[0];
  const totalCount = String(safeList.length).padStart(2, "0");
  const buttonsHtml = safeList
    .map((a, idx) => {
      const active = idx === 0;
      return `          <button type="button" class="about-avatar-thumb${active ? " is-active" : ""}" data-vrchat-avatar-idx="${idx}" data-vrchat-avatar-name="${escAttr(a.name)}" data-vrchat-avatar-accent="${escAttr(a.accent || "rgba(245, 235, 210, 0.24)")}" data-vrchat-avatar-src="${escAttr(a.src)}" aria-label="${escAttr(a.name)} を表示" aria-pressed="${active ? "true" : "false"}">\n            <img src="${escAttr(a.src)}" alt="" loading="lazy" decoding="async" />\n            <span class="about-avatar-thumb-label">${escAttr(a.name)}</span>\n          </button>`;
    })
    .join("\n");

  let nextHtml = html;
  nextHtml = nextHtml.replace(
    /(<div[\s\S]*?id="about-vrchat-stage"[\s\S]*?style="--avatar-glow:\s*)[^"]+(")/,
    `$1${escAttr(first.accent || "rgba(245, 235, 210, 0.24)")}$2`
  );
  nextHtml = nextHtml.replace(
    /(<img\s+src=")[^"]+("\s+alt=")[^"]+("\s+class="about-ff14-character about-vrchat-character"\s+id="about-vrchat-main-img")/,
    `$1${escAttr(first.src)}$2VRChat アバター ${escAttr(first.name)}$3`
  );
  nextHtml = nextHtml.replace(
    /(<span class="about-vrchat-avatar-name" id="about-vrchat-name" aria-live="polite">)[^<]*(<\/span>)/,
    `$1${escAttr(first.name)}$2`
  );
  nextHtml = nextHtml.replace(
    /(<span class="about-vrchat-counter" id="about-vrchat-counter" aria-live="polite">01 \/ )\d+(<\/span>)/,
    `$1${totalCount}$2`
  );
  const thumbsBlockRe = /(<div class="about-avatar-thumbs" role="group" aria-label="VRChat アバター切替">)[\s\S]*?(\r?\n\s*<\/div>\r?\n\s*<\/div>\r?\n\s*<div class="about-ff14-info">)/;
  if (!thumbsBlockRe.test(nextHtml)) {
    throw new Error("about.html の VRChat サムネイル領域が見つかりませんでした。");
  }
  nextHtml = nextHtml.replace(thumbsBlockRe, `$1\n${buttonsHtml}$2`);
  return nextHtml;
}

async function handleAboutAvatarManageApi(req, res, useStream) {
  if (isProcessingJob) {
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

  isProcessingJob = true;
  const responder = createStreamResponder(res, useStream);
  const logs = [];
  const aboutHtmlPath = path.join(ROOT, "about.html");
  const prevAboutHtml = fs.readFileSync(aboutHtmlPath, "utf8");
  const prevAvatars = parseVrchatAvatarsFromHtml(prevAboutHtml);
  const keepSrcs = new Set(cleaned.map((a) => a.src));
  const removedBackups = [];

  try {
    responder.step("place", "running", "about.html の VRChat アバター一覧を更新中...");
    const updatedHtml = rebuildVrchatAvatarsInHtml(prevAboutHtml, cleaned);
    fs.writeFileSync(aboutHtmlPath, updatedHtml, "utf8");

    const gitPaths = ["about.html", "sw.js"];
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
      fs.writeFileSync(aboutHtmlPath, prevAboutHtml, "utf8");
      for (const b of removedBackups) {
        fs.writeFileSync(b.abs, b.buf);
      }
    } catch {
      // Ignore rollback error
    }
    logs.push(`[error] ${err.message}`);
    responder.finish(500, { ok: false, error: err.message, logs });
  } finally {
    isProcessingJob = false;
  }
}

async function handleAboutAvatarUploadApi(req, res, useStream) {
  if (isProcessingJob) {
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

  isProcessingJob = true;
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
      const currentAvatars = parseVrchatAvatarsFromHtml(prevAboutHtml);
      currentAvatars.push({ name: avatarName, src: relAssetPath, accent });
      const updatedHtml = rebuildVrchatAvatarsInHtml(prevAboutHtml, currentAvatars);
      fs.writeFileSync(aboutHtmlPath, updatedHtml, "utf8");
      gitPaths.push("about.html");
      logs.push(`[about.html] VRChat アバター「${avatarName}」(#${currentAvatars.length}) を追加しました。`);

      if (addToProfileTag && prevDataBackup) {
        const nextData = JSON.parse(JSON.stringify(prevDataBackup));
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
          writeSiteDataFile(nextData);
          writeSplitDataJsonIfChanged(nextData);
          gitPaths.push("data.js", "data/");
          logs.push(`[data.js] VRChat Avatar 一覧に「${avatarName}」を自動追記しました。`);
        }
      }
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
    isProcessingJob = false;
  }
}

async function handleSyncSourceApi(req, res, useStream) {
  if (isProcessingJob) {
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

  isProcessingJob = true;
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
    isProcessingJob = false;
  }
}

async function handleStudioToolApi(req, res, useStream) {
  if (isProcessingJob) {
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

  isProcessingJob = true;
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
    isProcessingJob = false;
  }
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const reqPath = decodeURIComponent(urlObj.pathname);
  const useStream = urlObj.searchParams.get("stream") === "1";

  // CSRF / Origin guard for all local studio POST endpoints
  if (req.method === "POST" && reqPath.startsWith("/__api/")) {
    if (!isValidStudioPost(req)) {
      sendJson(res, 403, { ok: false, error: "Forbidden: 不正なオリジンまたはヘッダーからのリクエストです。" });
      return;
    }
  }

  // Local-only Uploader UI & APIs
  if (reqPath === "/__upload" || reqPath === "/__upload/") {
    if (!fs.existsSync(UPLOADER_UI_PATH)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Uploader UI not found");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(fs.readFileSync(UPLOADER_UI_PATH));
    return;
  }

  if (reqPath === "/__studio.css") {
    if (!fs.existsSync(STUDIO_CSS_PATH)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Studio CSS not found");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "no-store" });
    res.end(fs.readFileSync(STUDIO_CSS_PATH));
    return;
  }

  if (reqPath === "/__studio-uploader.js") {
    if (!fs.existsSync(STUDIO_UPLOADER_JS_PATH)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Studio uploader script not found");
      return;
    }
    res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store" });
    res.end(fs.readFileSync(STUDIO_UPLOADER_JS_PATH));
    return;
  }

  if (reqPath === "/__studio-cms.js") {
    if (!fs.existsSync(STUDIO_CMS_JS_PATH)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Studio CMS script not found");
      return;
    }
    res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store" });
    res.end(fs.readFileSync(STUDIO_CMS_JS_PATH));
    return;
  }

  if (reqPath === "/__api/site-data") {
    if (req.method === "GET") {
      try {
        const d = loadSiteDataFile();
        sendJson(res, 200, {
          ok: true,
          site: {
            name: d.site?.name || "",
            subtitle: d.site?.subtitle || "",
            about: d.site?.about || "",
            aboutFavorites: Array.isArray(d.site?.aboutFavorites) ? d.site.aboutFavorites : [],
            aboutEnvironment: Array.isArray(d.site?.aboutEnvironment) ? d.site.aboutEnvironment : [],
            aboutFf14: Array.isArray(d.site?.aboutFf14) ? d.site.aboutFf14 : [],
            aboutVrchat: Array.isArray(d.site?.aboutVrchat) ? d.site.aboutVrchat : [],
            playlists: (d.site?.spotifyPlaylists || []).map((p) => ({
              title: p.title || "",
              url: p.url || "",
              cover: p.cover || "",
              trackCount: Array.isArray(p.tracks) ? p.tracks.length : 0,
            })),
          },
          platforms: Array.isArray(d.platforms) ? d.platforms : [],
          films: Array.isArray(d.films) ? d.films : [],
          movies: Array.isArray(d.movies) ? d.movies : [],
          art: Array.isArray(d.art) ? d.art : [],
          worlds: Array.isArray(d.worlds) ? d.worlds : [],
          vrchatAvatars: fs.existsSync(path.join(ROOT, "about.html"))
            ? parseVrchatAvatarsFromHtml(fs.readFileSync(path.join(ROOT, "about.html"), "utf8"))
            : [],
        });
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err.message });
      }
      return;
    }
    if (req.method === "POST") {
      await handleSiteDataSave(req, res, useStream);
      return;
    }
  }

  if (reqPath === "/__api/config") {
    if (req.method === "GET") {
      const cfg = loadConfig();
      const exists = Object.fromEntries(
        Object.entries(cfg.sources).map(([k, p]) => [k, Boolean(p && fs.existsSync(p))])
      );
      sendJson(res, 200, { ok: true, sources: cfg.sources, exists });
      return;
    }
    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        const saved = saveConfig(body);
        const exists = Object.fromEntries(
          Object.entries(saved.sources).map(([k, p]) => [k, Boolean(p && fs.existsSync(p))])
        );
        sendJson(res, 200, { ok: true, sources: saved.sources, exists });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }
  }

  if (reqPath === "/__api/existing-names" && req.method === "GET") {
    sendJson(res, 200, { ok: true, names: Array.from(collectExistingBasenames()) });
    return;
  }

  if (reqPath === "/__api/recent" && req.method === "GET") {
    const result = scanRecentScreenshots({
      sourceFilter: urlObj.searchParams.get("source") || "all",
      period: urlObj.searchParams.get("period") || "all",
      query: urlObj.searchParams.get("q") || "",
      hideImported: urlObj.searchParams.get("hideImported") === "1",
      offset: Number(urlObj.searchParams.get("offset") || 0),
      limit: Number(urlObj.searchParams.get("limit") || 60),
    });
    sendJson(res, 200, { ok: true, ...result });
    return;
  }

  if (reqPath === "/__api/published" && req.method === "GET") {
    const cat = urlObj.searchParams.get("category") || "all";
    const q = urlObj.searchParams.get("q") || "";
    const items = listPublishedMedia(cat, q);
    sendJson(res, 200, { ok: true, items, total: items.length });
    return;
  }

  if (reqPath === "/__api/recent-thumb" && req.method === "GET") {
    const token = urlObj.searchParams.get("token") || "";
    const entry = recentTokenMap.get(token);
    if (!entry || !fs.existsSync(entry.fullPath)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(entry.fullPath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "private, max-age=60",
    });
    fs.createReadStream(entry.fullPath).pipe(res);
    return;
  }

  if (reqPath === "/__api/upload" && req.method === "POST") {
    await handleUploadApi(req, res, useStream);
    return;
  }

  if (reqPath === "/__api/manage" && req.method === "POST") {
    await handleManageApi(req, res, useStream);
    return;
  }

  if (reqPath === "/__api/sync-source" && req.method === "POST") {
    await handleSyncSourceApi(req, res, useStream);
    return;
  }

  if (reqPath === "/__api/studio-tool" && req.method === "POST") {
    await handleStudioToolApi(req, res, useStream);
    return;
  }

  if (reqPath === "/__api/about-avatar" && req.method === "POST") {
    await handleAboutAvatarUploadApi(req, res, useStream);
    return;
  }

  if (reqPath === "/__api/about-avatar-manage" && req.method === "POST") {
    await handleAboutAvatarManageApi(req, res, useStream);
    return;
  }

  if (reqPath === "/__api/sync-all" && req.method === "POST") {
    if (isProcessingJob) {
      sendJson(res, 409, { ok: false, error: "別の同期処理を実行中です。完了までお待ちください。" });
      return;
    }
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch {
      body = {};
    }
    const publish = body.publish !== false;
    isProcessingJob = true;
    const responder = createStreamResponder(res, useStream);
    const logs = [];
    try {
      responder.step("place", "skipped", "スキップ");
      responder.step("optimize", "skipped", "スキップ");

      responder.step("sync", "running", "Films / Note / GitHub / Music 全同期中...");
      const syncRes = await runProcess(process.execPath, ["scripts/sync-content.mjs"]);
      logs.push(`[sync-content] ${syncRes.stdout || (syncRes.ok ? "OK" : syncRes.stderr)}`);
      if (!syncRes.ok) {
        responder.step("sync", "error", "同期に失敗");
        responder.finish(500, { ok: false, error: "コンテンツ同期に失敗しました。", logs });
        return;
      }
      responder.step("sync", "done", "同期完了");

      responder.step("check", "running", "サイト整合性チェック中...");
      const checkRes = await runProcess(process.execPath, ["scripts/check-site.mjs"]);
      logs.push(`[check-site] ${checkRes.stdout || (checkRes.ok ? "OK" : checkRes.stderr)}`);
      if (!checkRes.ok) {
        responder.step("check", "error", "整合性チェックに失敗");
        responder.finish(500, { ok: false, error: "サイト整合性チェックに失敗しました。", logs });
        return;
      }
      responder.step("check", "done", "チェック通過");

      let pushed = false;
      if (publish) {
        const gitRes = await gitCommitAndPush({
          paths: ["data.js", "data/", "feed.xml", "sitemap.xml", "sw.js"],
          commitMessage: "sync external content via local studio",
          responder,
          logs,
          noChangeLabel: "最新",
          noChangeLog: "[git] 新しい更新はありませんでした（すでに最新です）。",
        });
        if (!gitRes.ok) {
          responder.finish(500, { ok: false, error: gitRes.error, logs });
          return;
        }
        pushed = gitRes.pushed;
      } else {
        responder.step("git", "skipped", "ローカルのみ");
      }

      responder.finish(200, { ok: true, pushed, logs });
    } catch (err) {
      logs.push(`[error] ${err.message}`);
      responder.finish(500, { ok: false, error: err.message, logs });
    } finally {
      isProcessingJob = false;
    }
    return;
  }

  if (reqPath === "/__api/shutdown" && req.method === "POST") {
    if (isProcessingJob) {
      sendJson(res, 409, { ok: false, error: "同期処理の実行中はサーバーを停止できません。" });
      return;
    }
    sendJson(res, 200, { ok: true, message: "ローカルサーバーを停止しています..." });
    setTimeout(() => {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 600);
    }, 220);
    return;
  }

  // Standard static site preview
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
  let filePath = path.join(ROOT, safePath === "/" || safePath === "\\" ? "index.html" : safePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      const notFoundPath = path.join(ROOT, "404.html");
      if (fs.existsSync(notFoundPath)) {
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
        res.end(fs.readFileSync(notFoundPath));
        return;
      }
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.log(`Sonido/Acuerdo preview ready (already running) at http://${HOST}:${PORT}/index.html`);
    console.log(`Local Gallery Uploader: http://${HOST}:${PORT}/__upload`);
    process.exit(0);
  }
  console.error(err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Sonido/Acuerdo preview ready at http://${HOST}:${PORT}/index.html`);
  console.log(`Local Gallery Uploader: http://${HOST}:${PORT}/__upload`);
});
