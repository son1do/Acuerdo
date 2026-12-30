import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const GROUPS = [
  { src: path.join(ROOT_DIR, "assets", "screenshots", "ff14"), thumb: path.join(ROOT_DIR, "assets", "thumbs", "ff14") },
  { src: path.join(ROOT_DIR, "assets", "screenshots", "vrchat"), thumb: path.join(ROOT_DIR, "assets", "thumbs", "vrchat") },
  { src: path.join(ROOT_DIR, "assets", "screenshots", "bns"), thumb: path.join(ROOT_DIR, "assets", "thumbs", "bns") },
  { src: path.join(ROOT_DIR, "assets", "photos"), thumb: path.join(ROOT_DIR, "assets", "thumbs", "photos") },
  { src: path.join(ROOT_DIR, "assets", "art"), thumb: path.join(ROOT_DIR, "assets", "thumbs", "art") },
  { src: path.join(ROOT_DIR, "assets", "worlds"), thumb: path.join(ROOT_DIR, "assets", "thumbs", "worlds") },
];

const SOURCE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

function extractExifTimestamp(filePath) {
  try {
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(65536);
    const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    const ascii = buf.subarray(0, bytesRead).toString("latin1");
    const m = ascii.match(/(20\d{2}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
    if (!m) return null;
    const dt = new Date(
      Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5], +m[6])
    );
    return Number.isNaN(dt.getTime()) ? null : dt;
  } catch {
    return null;
  }
}

function runFfmpeg(inputPath, outputPath, maxWidth, quality) {
  const scaleFilter = `scale='min(${maxWidth},iw)':-2`;
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      inputPath,
      "-vf",
      scaleFilter,
      "-c:v",
      "libwebp",
      "-quality",
      String(quality),
      "-compression_level",
      "4",
      outputPath,
    ],
    { stdio: "pipe" }
  );
}

function runFfmpegAvif(inputPath, outputPath, maxWidth) {
  const scaleFilter = `scale='min(${maxWidth},iw)':-2`;
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      inputPath,
      "-vf",
      scaleFilter,
      "-c:v",
      "libaom-av1",
      "-still-picture",
      "1",
      "-crf",
      "32",
      "-b:v",
      "0",
      outputPath,
    ],
    { stdio: "pipe" }
  );
}

function main() {
  const enableAvif = process.argv.includes("--avif");
  let convertedCount = 0;
  let thumbCount = 0;
  let avifCount = 0;
  let bytesBefore = 0;
  let bytesAfter = 0;

  for (const group of GROUPS) {
    if (!fs.existsSync(group.src)) continue;
    fs.mkdirSync(group.thumb, { recursive: true });

    const entries = fs.readdirSync(group.src, { withFileTypes: true });
    const validThumbNames = new Set();

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!SOURCE_EXTS.has(ext)) continue;

      const baseName = path.parse(entry.name).name;
      const srcPath = path.join(group.src, entry.name);
      const targetWebpPath = path.join(group.src, `${baseName}.webp`);
      const thumbPath = path.join(group.thumb, `${baseName}.webp`);

      const origStat = fs.statSync(srcPath);
      const origSize = origStat.size;
      bytesBefore += origSize;

      let activeFullPath = srcPath;

      // Convert non-WebP sources (PNG/JPG) to high-quality WebP (max 1920px wide)
      if (ext !== ".webp") {
        const exifTime = extractExifTimestamp(srcPath);
        const preservedMtime = exifTime || origStat.mtime;
        const tmpPath = `${targetWebpPath}.tmp.webp`;
        runFfmpeg(srcPath, tmpPath, 1920, 82);
        if (fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 0) {
          fs.renameSync(tmpPath, targetWebpPath);
          fs.utimesSync(targetWebpPath, origStat.atime, preservedMtime);
          fs.unlinkSync(srcPath);
          activeFullPath = targetWebpPath;
          convertedCount++;
        } else if (fs.existsSync(tmpPath)) {
          fs.unlinkSync(tmpPath);
        }
      }

      bytesAfter += fs.statSync(activeFullPath).size;

      // Generate lightweight 640px thumbnail WebP if missing
      validThumbNames.add(`${baseName}.webp`);
      if (!fs.existsSync(thumbPath)) {
        const tmpThumb = `${thumbPath}.tmp.webp`;
        runFfmpeg(activeFullPath, tmpThumb, 640, 76);
        if (fs.existsSync(tmpThumb) && fs.statSync(tmpThumb).size > 0) {
          fs.renameSync(tmpThumb, thumbPath);
          thumbCount++;
        } else if (fs.existsSync(tmpThumb)) {
          fs.unlinkSync(tmpThumb);
        }
      }
      // Optional AVIF variant for heavy World backgrounds (--avif)
      if (enableAvif && group.src.endsWith(path.join("assets", "worlds"))) {
        const avifPath = path.join(group.src, `${baseName}.avif`);
        if (!fs.existsSync(avifPath)) {
          const tmpAvif = `${avifPath}.tmp.avif`;
          try {
            runFfmpegAvif(activeFullPath, tmpAvif, 1920);
            if (fs.existsSync(tmpAvif) && fs.statSync(tmpAvif).size > 0) {
              fs.renameSync(tmpAvif, avifPath);
              avifCount++;
            } else if (fs.existsSync(tmpAvif)) {
              fs.unlinkSync(tmpAvif);
            }
          } catch {
            if (fs.existsSync(tmpAvif)) fs.unlinkSync(tmpAvif);
          }
        }
      }
    }

    // Remove orphaned thumbnails
    const existingThumbs = fs.readdirSync(group.thumb, { withFileTypes: true });
    for (const t of existingThumbs) {
      if (t.isFile() && t.name.endsWith(".webp") && !validThumbNames.has(t.name)) {
        fs.unlinkSync(path.join(group.thumb, t.name));
      }
    }
  }

  const mbBefore = (bytesBefore / (1024 * 1024)).toFixed(1);
  const mbAfter = (bytesAfter / (1024 * 1024)).toFixed(1);
  console.log(
    `Optimized ${convertedCount} full images (${mbBefore} MB -> ${mbAfter} MB), generated ${thumbCount} thumbnails${avifCount ? `, and ${avifCount} AVIF variants` : ""}.`
  );
}

main();
