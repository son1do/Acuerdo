import fs from "node:fs";
import path from "node:path";
import { ROOT_DIR } from "./common.mjs";

const SCREENSHOT_GROUPS = [
  { dir: "ff14", game: "Final Fantasy XIV" },
  { dir: "vrchat", game: "VRChat" },
  { dir: "bns", game: "Blade & Soul" },
];
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif"]);

function isValidCalendarDate(year, month, day) {
  const maxYear = new Date().getUTCFullYear() + 1;
  if (year < 2000 || year > maxYear || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function parseDateFromFilename(filename) {
  const sepMatch = filename.match(/(20\d{2})[-_.](\d{1,2})[-_.](\d{1,2})/);
  if (sepMatch) {
    const y = Number(sepMatch[1]);
    const m = Number(sepMatch[2]);
    const d = Number(sepMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`;
    }
  }
  const compact8Match = filename.match(/(?:^|[^0-9])(20\d{2})(\d{2})(\d{2})(?:$|[^0-9])/);
  if (compact8Match) {
    const y = Number(compact8Match[1]);
    const m = Number(compact8Match[2]);
    const d = Number(compact8Match[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`;
    }
  }
  // Support 6-digit YYMMDD screenshot names (e.g. Blade & Soul: スクリーンショット_140509_001.webp)
  const compact6Match = filename.match(/(?:^|[^0-9])(\d{2})(\d{2})(\d{2})(?:$|[^0-9])/);
  if (compact6Match) {
    const y = 2000 + Number(compact6Match[1]);
    const m = Number(compact6Match[2]);
    const d = Number(compact6Match[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`;
    }
  }
  return null;
}

function parseDateFromExif(filePath) {
  try {
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(65536);
    const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    const ascii = buf.subarray(0, bytesRead).toString("latin1");
    const match = ascii.match(/(20\d{2}):(\d{2}):(\d{2}) \d{2}:\d{2}:\d{2}/);
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}`;
    }
  } catch {
    // Ignore unreadable metadata
  }
  return null;
}

function formatMtimeJst(mtime) {
  const jst = new Date(mtime.getTime() + 9 * 60 * 60 * 1000);
  const yyyy = jst.getUTCFullYear();
  const mm = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(jst.getUTCDate()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd}`;
}

function resolveMediaDate(filename, filePath, existingDate, mtime) {
  const fromName = parseDateFromFilename(filename);
  if (fromName) return fromName;
  const fromExif = parseDateFromExif(filePath);
  if (fromExif) return fromExif;
  if (existingDate) return existingDate;
  return formatMtimeJst(mtime);
}

function stripExtPath(relPath) {
  return String(relPath || "").replace(/\.[^/.]+$/, "");
}

export function scanLocalScreenshots(existingScreenshots) {
  const baseDir = path.join(ROOT_DIR, "assets", "screenshots");
  const existingByImage = new Map(existingScreenshots.map((s) => [s.image, s]));
  const existingByBase = new Map(
    existingScreenshots.map((s) => [stripExtPath(s.image), s])
  );
  const discovered = [];

  for (const group of SCREENSHOT_GROUPS) {
    const dirPath = path.join(baseDir, group.dir);
    if (!fs.existsSync(dirPath)) continue;

    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext)) continue;

      const relPath = `./assets/screenshots/${group.dir}/${entry.name}`;
      const thumbFile = `${path.parse(entry.name).name}.webp`;
      const thumbDiskPath = path.join(ROOT_DIR, "assets", "thumbs", group.dir, thumbFile);
      const thumbRelPath = fs.existsSync(thumbDiskPath)
        ? `./assets/thumbs/${group.dir}/${thumbFile}`
        : "";
      const existing =
        existingByImage.get(relPath) || existingByBase.get(stripExtPath(relPath));
      const fullDiskPath = path.join(dirPath, entry.name);
      const stat = fs.statSync(fullDiskPath);
      const resolvedDate = resolveMediaDate(
        entry.name,
        fullDiskPath,
        existing ? existing.date : "",
        stat.mtime
      );

      const item = existing
        ? {
            title: existing.title || "",
            game: existing.game || group.game,
            date: resolvedDate,
            caption: existing.caption || "",
            image: relPath,
          }
        : {
            title: "",
            game: group.game,
            date: resolvedDate,
            caption: "",
            image: relPath,
          };
      if (thumbRelPath) item.thumb = thumbRelPath;
      discovered.push(item);
    }
  }

  if (discovered.length === 0) {
    return existingScreenshots;
  }

  discovered.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return discovered;
}

export function scanLocalPhotos(existingPhotos) {
  const dirPath = path.join(ROOT_DIR, "assets", "photos");
  if (!fs.existsSync(dirPath)) return existingPhotos;

  const existingByImage = new Map(existingPhotos.map((p) => [p.image, p]));
  const existingByBase = new Map(
    existingPhotos.map((p) => [stripExtPath(p.image), p])
  );
  const discovered = [];

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) continue;

    const relPath = `./assets/photos/${entry.name}`;
    const thumbFile = `${path.parse(entry.name).name}.webp`;
    const thumbDiskPath = path.join(ROOT_DIR, "assets", "thumbs", "photos", thumbFile);
    const thumbRelPath = fs.existsSync(thumbDiskPath)
      ? `./assets/thumbs/photos/${thumbFile}`
      : "";
    const existing =
      existingByImage.get(relPath) || existingByBase.get(stripExtPath(relPath));
    const fullDiskPath = path.join(dirPath, entry.name);
    const stat = fs.statSync(fullDiskPath);
    const resolvedDate = resolveMediaDate(
      entry.name,
      fullDiskPath,
      existing ? existing.date : "",
      stat.mtime
    );

    const item = existing
      ? {
          title: existing.title || "",
          game: existing.game || "Photo",
          date: resolvedDate,
          caption: existing.caption || "",
          image: relPath,
        }
      : {
          title: "",
          game: "Photo",
          date: resolvedDate,
          caption: "",
          image: relPath,
        };
    if (thumbRelPath) item.thumb = thumbRelPath;
    discovered.push(item);
  }

  discovered.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return discovered;
}

export function scanLocalArt(existingArt) {
  const dirPath = path.join(ROOT_DIR, "assets", "art");
  if (!fs.existsSync(dirPath)) return existingArt;

  const metaOverrides = new Map();
  const metaPath = path.join(dirPath, "art.json");
  if (fs.existsSync(metaPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      if (Array.isArray(parsed)) {
        parsed.forEach((m) => {
          if (m && m.file) {
            const f = String(m.file).toLowerCase();
            metaOverrides.set(f, m);
            metaOverrides.set(path.parse(f).name, m);
          }
        });
      }
    } catch {
      // Ignore invalid art.json
    }
  }

  const existingByImage = new Map(existingArt.map((a) => [a.image, a]));
  const existingByBase = new Map(
    existingArt.map((a) => [stripExtPath(a.image), a])
  );
  const discovered = [];

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) continue;

    const relPath = `./assets/art/${entry.name}`;
    const thumbFile = `${path.parse(entry.name).name}.webp`;
    const thumbDiskPath = path.join(ROOT_DIR, "assets", "thumbs", "art", thumbFile);
    const thumbRelPath = fs.existsSync(thumbDiskPath)
      ? `./assets/thumbs/art/${thumbFile}`
      : "";
    const existing =
      existingByImage.get(relPath) || existingByBase.get(stripExtPath(relPath));
    const fullDiskPath = path.join(dirPath, entry.name);
    const stat = fs.statSync(fullDiskPath);
    const resolvedDate = resolveMediaDate(
      entry.name,
      fullDiskPath,
      existing ? existing.date : "",
      stat.mtime
    );

    const override =
      metaOverrides.get(entry.name.toLowerCase()) ||
      metaOverrides.get(path.parse(entry.name).name.toLowerCase()) ||
      null;
    const item = existing
      ? {
          title: (override && override.title) || existing.title || "",
          game: existing.game || "Art",
          artist: (override && override.artist) || existing.artist || "",
          date: resolvedDate,
          caption: (override && override.caption) || existing.caption || "",
          image: relPath,
        }
      : {
          title: (override && override.title) || "",
          game: "Art",
          artist: (override && override.artist) || "",
          date: resolvedDate,
          caption: (override && override.caption) || "",
          image: relPath,
        };
    if (!item.artist) delete item.artist;
    if (thumbRelPath) item.thumb = thumbRelPath;
    discovered.push(item);
  }

  discovered.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return discovered;
}

export function scanLocalWorlds(existingWorlds = []) {
  const dirPath = path.join(ROOT_DIR, "assets", "worlds");
  if (!fs.existsSync(dirPath)) return existingWorlds;

  const metaOverrides = new Map();
  const metaPath = path.join(dirPath, "worlds.json");
  if (fs.existsSync(metaPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      if (Array.isArray(parsed)) {
        parsed.forEach((m) => {
          if (m && m.file) {
            const f = String(m.file).toLowerCase();
            metaOverrides.set(f, m);
            metaOverrides.set(path.parse(f).name, m);
          }
          if (m && m.image) {
            const b = path.basename(String(m.image)).toLowerCase();
            metaOverrides.set(b, m);
            metaOverrides.set(path.parse(b).name, m);
          }
        });
      }
    } catch {
      // Ignore invalid worlds.json
    }
  }

  const existingByImage = new Map((existingWorlds || []).map((w) => [w.image, w]));
  const existingByBase = new Map((existingWorlds || []).map((w) => [stripExtPath(w.image), w]));
  const defaultAccents = [
    "#9bcf6a", "#a9b6a0", "#cdbf86", "#e0903a", "#d98a7a",
    "#7fa6cf", "#cda86a", "#e8702f", "#cf9ab0",
  ];

  const discovered = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  let idx = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) continue;

    const relPath = `./assets/worlds/${entry.name}`;
    const stem = path.parse(entry.name).name;
    const thumbFile = `${stem}.webp`;
    const thumbDiskPath = path.join(ROOT_DIR, "assets", "thumbs", "worlds", thumbFile);
    const thumbRelPath = fs.existsSync(thumbDiskPath)
      ? `./assets/thumbs/worlds/${thumbFile}`
      : "";
    const existing =
      existingByImage.get(relPath) || existingByBase.get(stripExtPath(relPath));
    const override =
      metaOverrides.get(entry.name.toLowerCase()) ||
      metaOverrides.get(stem.toLowerCase());

    const vrcMatch = stem.match(/^VRChat_(\d{4})-(\d{2})-(\d{2})_/i);
    const defaultTitle = vrcMatch
      ? String(idx + 1).padStart(2, "0")
      : stem.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim() || String(idx + 1).padStart(2, "0");
    const defaultCaption = vrcMatch
      ? `${vrcMatch[1]}.${vrcMatch[2]}.${vrcMatch[3]} · VRChat`
      : "A scene from the archive";
    const existingTitleIsRawVrc = existing && /^VRChat \d{4} \d{2} \d{2} \d{2}/i.test(existing.title || "");
    const item = {
      title:
        (override && override.title) ||
        (!existingTitleIsRawVrc && existing && existing.title) ||
        defaultTitle,
      caption:
        (override && override.caption) ||
        (!existingTitleIsRawVrc && existing && existing.caption) ||
        defaultCaption,
      image: relPath,
      bgFocus: (override && override.bgFocus) || (existing && existing.bgFocus) || "50% 50%",
      thumbFocus: (override && override.thumbFocus) || (existing && existing.thumbFocus) || "50% 50%",
      thumbScale: Number((override && override.thumbScale) || (existing && existing.thumbScale) || 1.25),
      tone: (override && override.tone) || (existing && existing.tone) || "paint",
      accent: (override && override.accent) || (existing && existing.accent) || defaultAccents[idx % defaultAccents.length],
    };
    if (thumbRelPath) item.thumb = thumbRelPath;
    discovered.push(item);
    idx++;
  }

  return discovered;
}
