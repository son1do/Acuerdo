import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";

const PORT = Number(process.env.PORT) || 8080;
const HOST = "127.0.0.1";
const ROOT = process.cwd();
const CONFIG_PATH = path.join(ROOT, ".local-uploader.json");
const UPLOADER_UI_PATH = path.join(ROOT, "scripts", "uploader-ui.html");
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

function scanRecentScreenshots(sourceFilter = "all", limit = 60) {
  const cfg = loadConfig();
  const importedBases = collectExistingBasenames();
  const sourceList = [
    { key: "vrchat", dir: cfg.sources.vrchat, defaultCategory: "vrchat" },
    { key: "ff14", dir: cfg.sources.ff14, defaultCategory: "ff14" },
    { key: "bns", dir: cfg.sources.bns, defaultCategory: "bns" },
    { key: "custom", dir: cfg.sources.custom, defaultCategory: "photo" },
  ];

  const items = [];
  for (const src of sourceList) {
    if (sourceFilter !== "all" && sourceFilter !== src.key) continue;
    if (!src.dir || !fs.existsSync(src.dir)) continue;
    const found = scanImagesRecursive(src.dir, 3);
    for (const f of found) {
      items.push({
        ...f,
        source: src.key,
        defaultCategory: src.defaultCategory,
      });
    }
  }

  items.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const sliced = items.slice(0, Math.max(1, Math.min(200, limit)));

  recentTokenMap.clear();
  return sliced.map((it) => {
    const token = crypto.createHash("sha1").update(it.fullPath).digest("hex").slice(0, 16);
    recentTokenMap.set(token, {
      fullPath: it.fullPath,
      name: it.name,
      defaultCategory: it.defaultCategory,
    });
    const baseLower = path.basename(it.name, it.ext).toLowerCase();
    return {
      token,
      name: it.name,
      source: it.source,
      defaultCategory: it.defaultCategory,
      size: it.size,
      mtimeMs: it.mtimeMs,
      imported: importedBases.has(baseLower),
    };
  });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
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
      } catch (err) {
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

async function handleUploadApi(req, res) {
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

  if (droppedFiles.length === 0 && recentTokens.length === 0) {
    sendJson(res, 400, { ok: false, error: "追加する画像が選択されていません。" });
    return;
  }
  if (category !== "auto" && !CATEGORY_DIRS[category]) {
    sendJson(res, 400, { ok: false, error: `不正なカテゴリです: ${category}` });
    return;
  }

  isProcessingJob = true;
  const logs = [];
  const savedFiles = [];

  try {
    // 1. Save dropped files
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
      fs.mkdirSync(targetDir, { recursive: true });
      const destPath = resolveUniquePath(targetDir, safeName);
      fs.writeFileSync(destPath, buf);
      savedFiles.push(path.relative(ROOT, destPath).replace(/\\/g, "/"));
    }

    // 2. Copy selected recent SS files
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
      savedFiles.push(path.relative(ROOT, destPath).replace(/\\/g, "/"));
    }

    if (savedFiles.length === 0) {
      sendJson(res, 400, { ok: false, error: "有効な画像ファイルを保存できませんでした。", logs });
      return;
    }
    logs.push(`画像 ${savedFiles.length} 件を配置しました: ${savedFiles.join(", ")}`);

    // 3. Optimize images (WebP + thumbnails)
    const optRes = await runProcess(process.execPath, ["scripts/optimize-images.mjs"]);
    logs.push(`[optimize-images] ${optRes.stdout || (optRes.ok ? "OK" : optRes.stderr)}`);
    if (!optRes.ok) {
      sendJson(res, 500, { ok: false, error: "画像最適化に失敗しました。", logs, savedFiles });
      return;
    }

    // 4. Sync content (data.js, feed.xml, sitemap.xml)
    const syncRes = await runProcess(process.execPath, ["scripts/sync-content.mjs"]);
    logs.push(`[sync-content] ${syncRes.stdout || (syncRes.ok ? "OK" : syncRes.stderr)}`);
    if (!syncRes.ok) {
      sendJson(res, 500, { ok: false, error: "コンテンツ同期に失敗しました。", logs, savedFiles });
      return;
    }

    // 5. Verify site integrity
    const checkRes = await runProcess(process.execPath, ["scripts/check-site.mjs"]);
    logs.push(`[check-site] ${checkRes.stdout || (checkRes.ok ? "OK" : checkRes.stderr)}`);
    if (!checkRes.ok) {
      sendJson(res, 500, { ok: false, error: "サイト整合性チェックに失敗しました。", logs, savedFiles });
      return;
    }

    // 6. Optional git commit & push
    let pushed = false;
    if (publish) {
      const addRes = await runProcess("git", [
        "add",
        "-A",
        "data.js",
        "feed.xml",
        "sitemap.xml",
        "assets/screenshots/",
        "assets/photos/",
        "assets/art/",
        "assets/worlds/",
        "assets/thumbs/",
      ]);
      if (!addRes.ok) {
        logs.push(`[git add] ${addRes.stderr}`);
        sendJson(res, 500, { ok: false, error: "git add に失敗しました。", logs, savedFiles });
        return;
      }

      const diffRes = await runProcess("git", ["diff", "--cached", "--quiet"]);
      if (diffRes.ok) {
        logs.push("[git] コミット対象の変更がありませんでした。");
      } else {
        const msg = `add ${savedFiles.length} gallery image${savedFiles.length > 1 ? "s" : ""}`;
        const commitRes = await runProcess("git", ["commit", "-m", msg]);
        logs.push(`[git commit] ${commitRes.stdout || commitRes.stderr}`);
        if (!commitRes.ok) {
          sendJson(res, 500, { ok: false, error: "git commit に失敗しました。", logs, savedFiles });
          return;
        }
        const pushRes = await runProcess("git", ["push", "origin", "main"]);
        logs.push(`[git push] ${pushRes.stdout || pushRes.stderr || "Pushed to origin/main"}`);
        if (!pushRes.ok) {
          sendJson(res, 500, { ok: false, error: "git push に失敗しました。", logs, savedFiles });
          return;
        }
        pushed = true;
      }
    }

    sendJson(res, 200, {
      ok: true,
      count: savedFiles.length,
      savedFiles,
      pushed,
      logs,
    });
  } catch (err) {
    logs.push(`[error] ${err.message}`);
    sendJson(res, 500, { ok: false, error: err.message, logs });
  } finally {
    isProcessingJob = false;
  }
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const reqPath = decodeURIComponent(urlObj.pathname);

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

  if (reqPath === "/__api/recent" && req.method === "GET") {
    const source = urlObj.searchParams.get("source") || "all";
    const limit = Number(urlObj.searchParams.get("limit") || 60);
    const items = scanRecentScreenshots(source, limit);
    sendJson(res, 200, { ok: true, items });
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
    await handleUploadApi(req, res);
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
