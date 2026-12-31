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

function isValidClockTime(hour, minute, second) {
  return (
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59
  );
}

function formatDateTimeKey(year, month, day, hour = 0, minute = 0, second = 0, ms = 0) {
  const dateStr = `${year}.${String(month).padStart(2, "0")}.${String(day).padStart(2, "0")}`;
  const timeStr = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
  return { date: dateStr, takenAt: `${dateStr} ${timeStr}` };
}

function parseDateTimeFromFilename(filename) {
  // YYYY-MM-DD_HH-MM-SS(.mmm / -mmm) or YYYY-MM-DD
  const sepMatch = filename.match(
    /(20\d{2})[-_.](\d{1,2})[-_.](\d{1,2})(?:[_T -](\d{2})[-_.:](\d{2})[-_.:](\d{2})(?:[-_.](\d{1,3}))?)?/
  );
  if (sepMatch) {
    const y = Number(sepMatch[1]);
    const m = Number(sepMatch[2]);
    const d = Number(sepMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      let hh = 0;
      let mm = 0;
      let ss = 0;
      let ms = 0;
      if (sepMatch[4] !== undefined) {
        const ch = Number(sepMatch[4]);
        const cm = Number(sepMatch[5]);
        const cs = Number(sepMatch[6]);
        if (isValidClockTime(ch, cm, cs)) {
          hh = ch;
          mm = cm;
          ss = cs;
          ms = sepMatch[7] ? Number(sepMatch[7].padEnd(3, "0").slice(0, 3)) : 0;
        }
      }
      return formatDateTimeKey(y, m, d, hh, mm, ss, ms);
    }
  }

  // YYYYMMDD[_-]HHMMSS(.mmm) or YYYYMMDD
  const compact8Match = filename.match(
    /(?:^|[^0-9])(20\d{2})(\d{2})(\d{2})(?:[_T -]?(\d{2})(\d{2})(\d{2})(?:[-_.](\d{1,3}))?)?(?:$|[^0-9])/
  );
  if (compact8Match) {
    const y = Number(compact8Match[1]);
    const m = Number(compact8Match[2]);
    const d = Number(compact8Match[3]);
    if (isValidCalendarDate(y, m, d)) {
      let hh = 0;
      let mm = 0;
      let ss = 0;
      let ms = 0;
      if (compact8Match[4] !== undefined) {
        const ch = Number(compact8Match[4]);
        const cm = Number(compact8Match[5]);
        const cs = Number(compact8Match[6]);
        if (isValidClockTime(ch, cm, cs)) {
          hh = ch;
          mm = cm;
          ss = cs;
          ms = compact8Match[7] ? Number(compact8Match[7].padEnd(3, "0").slice(0, 3)) : 0;
        }
      }
      return formatDateTimeKey(y, m, d, hh, mm, ss, ms);
    }
  }

  // Support 6-digit YYMMDD screenshot names with optional sequence (e.g. Blade & Soul: スクリーンショット_140509_001.webp)
  const compact6Match = filename.match(
    /(?:^|[^0-9])(\d{2})(\d{2})(\d{2})(?:[_-](\d{1,4}))?(?:$|[^0-9])/
  );
  if (compact6Match) {
    const y = 2000 + Number(compact6Match[1]);
    const m = Number(compact6Match[2]);
    const d = Number(compact6Match[3]);
    if (isValidCalendarDate(y, m, d)) {
      const seq = compact6Match[4] ? Math.min(Number(compact6Match[4]), 86399) : 0;
      const hh = Math.floor(seq / 3600);
      const mm = Math.floor((seq % 3600) / 60);
      const ss = seq % 60;
      return formatDateTimeKey(y, m, d, hh, mm, ss, 0);
    }
  }
  return null;
}

function parseDateTimeFromExif(filePath) {
  try {
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(65536);
    const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    const ascii = buf.subarray(0, bytesRead).toString("latin1");
    const match = ascii.match(/(20\d{2}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const hh = Number(match[4]);
    const mm = Number(match[5]);
    const ss = Number(match[6]);
    if (isValidCalendarDate(y, m, d)) {
      return isValidClockTime(hh, mm, ss)
        ? formatDateTimeKey(y, m, d, hh, mm, ss, 0)
        : formatDateTimeKey(y, m, d);
    }
  } catch {
    // Ignore unreadable metadata
  }
  return null;
}

function formatMtimeJst(mtime) {
  const jst = new Date(mtime.getTime() + 9 * 60 * 60 * 1000);
  return formatDateTimeKey(
    jst.getUTCFullYear(),
    jst.getUTCMonth() + 1,
    jst.getUTCDate(),
    jst.getUTCHours(),
    jst.getUTCMinutes(),
    jst.getUTCSeconds(),
    jst.getUTCMilliseconds()
  );
}

function resolveMediaDateTime(filename, filePath, existing, mtime) {
  const fromName = parseDateTimeFromFilename(filename);
  if (fromName) return fromName;
  const fromExif = parseDateTimeFromExif(filePath);
  if (fromExif) return fromExif;
  const mtimeInfo = formatMtimeJst(mtime);
  if (existing && existing.takenAt) {
    return {
      date: existing.date || existing.takenAt.slice(0, 10),
      takenAt: existing.takenAt,
    };
  }
  if (existing && existing.date) {
    if (mtimeInfo.date === existing.date) return mtimeInfo;
    return { date: existing.date, takenAt: `${existing.date} 00:00:00.000` };
  }
  return mtimeInfo;
}

function compareMediaDesc(a, b) {
  const keyA = a.takenAt || a.date || "";
  const keyB = b.takenAt || b.date || "";
  const cmp = keyB.localeCompare(keyA);
  if (cmp !== 0) return cmp;
  return (b.image || "").localeCompare(a.image || "");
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
      const { date: resolvedDate, takenAt } = resolveMediaDateTime(
        entry.name,
        fullDiskPath,
        existing,
        stat.mtime
      );

      const item = existing
        ? {
            title: existing.title || "",
            game: existing.game || group.game,
            date: resolvedDate,
            takenAt,
            caption: existing.caption || "",
            image: relPath,
          }
        : {
            title: "",
            game: group.game,
            date: resolvedDate,
            takenAt,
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

  discovered.sort(compareMediaDesc);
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
    const { date: resolvedDate, takenAt } = resolveMediaDateTime(
      entry.name,
      fullDiskPath,
      existing,
      stat.mtime
    );

    const item = existing
      ? {
          title: existing.title || "",
          game: existing.game || "Photo",
          date: resolvedDate,
          takenAt,
          caption: existing.caption || "",
          image: relPath,
        }
      : {
          title: "",
          game: "Photo",
          date: resolvedDate,
          takenAt,
          caption: "",
          image: relPath,
        };
    if (thumbRelPath) item.thumb = thumbRelPath;
    discovered.push(item);
  }

  discovered.sort(compareMediaDesc);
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
    const { date: resolvedDate, takenAt } = resolveMediaDateTime(
      entry.name,
      fullDiskPath,
      existing,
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
          takenAt,
          caption: (override && override.caption) || existing.caption || "",
          image: relPath,
        }
      : {
          title: (override && override.title) || "",
          game: "Art",
          artist: (override && override.artist) || "",
          date: resolvedDate,
          takenAt,
          caption: (override && override.caption) || "",
          image: relPath,
        };
    if (!item.artist) delete item.artist;
    if (thumbRelPath) item.thumb = thumbRelPath;
    discovered.push(item);
  }

  discovered.sort(compareMediaDesc);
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
