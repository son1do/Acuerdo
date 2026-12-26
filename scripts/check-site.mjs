import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const PAGES = ["index.html", "works.html", "notes.html", "films.html", "gallery.html"];
const ALL_HTML = [...PAGES, "404.html"];
const REQUIRED_NAV = ["./works.html", "./notes.html", "./films.html", "./gallery.html"];

const errors = [];

function check(cond, msg) {
  if (!cond) errors.push(msg);
}

// 1. Verify HTML consistency across all pages
for (const file of ALL_HTML) {
  const fullPath = path.join(ROOT, file);
  check(fs.existsSync(fullPath), `Missing HTML file: ${file}`);
  if (!fs.existsSync(fullPath)) continue;

  const html = fs.readFileSync(fullPath, "utf8");
  check(/<title>[^<]+<\/title>/.test(html), `${file}: missing <title>`);
  check(html.includes('./assets/icon.svg'), `${file}: missing ./assets/icon.svg`);
  check(html.includes('./manifest.webmanifest'), `${file}: missing ./manifest.webmanifest`);
  for (const href of REQUIRED_NAV) {
    check(html.includes(`href="${href}"`), `${file}: missing nav link ${href}`);
  }
  if (PAGES.includes(file)) {
    check(html.includes('rel="canonical"'), `${file}: missing canonical link`);
    check(
      html.includes('property="og:image" content="https://'),
      `${file}: og:image must use an absolute https:// URL`
    );
  }
}

// 2. Verify data.js integrity and image file existence
const dataPath = path.join(ROOT, "data.js");
check(fs.existsSync(dataPath), "Missing data.js");
if (fs.existsSync(dataPath)) {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(dataPath, "utf8"), sandbox);
  const data = sandbox.window.SONIDO_DATA;
  check(Boolean(data && data.site && data.site.name), "data.js: missing site.name");
  check(Array.isArray(data.platforms) && data.platforms.length > 0, "data.js: missing platforms");
  check(Array.isArray(data.works) && data.works.length > 0, "data.js: missing works");
  check(Array.isArray(data.allWorks) && data.allWorks.length > 0, "data.js: missing allWorks");

  const seenImages = new Set();
  const media = [...(data.screenshots || []), ...(data.photos || [])];
  for (const item of media) {
    if (item.image) {
      check(!seenImages.has(item.image), `Duplicate media path in data.js: ${item.image}`);
      seenImages.add(item.image);
    }
    if (item.image && item.image.startsWith("./")) {
      const p = path.join(ROOT, item.image.slice(2));
      check(fs.existsSync(p), `Missing media file: ${item.image}`);
    }
    if (item.thumb && item.thumb.startsWith("./")) {
      const p = path.join(ROOT, item.thumb.slice(2));
      check(fs.existsSync(p), `Missing thumb file: ${item.thumb}`);
    }
  }

  for (const [label, list] of [
    ["platforms", data.platforms || []],
    ["works", data.works || []],
    ["allWorks", data.allWorks || []],
    ["notes", data.notes || []],
    ["films", data.films || []],
  ]) {
    for (const entry of list) {
      check(
        typeof entry.url === "string" && /^https?:\/\//i.test(entry.url),
        `data.js: invalid url in ${label} (${entry.title || entry.name || "unknown"})`
      );
    }
  }
  console.log(
    `Checked ${ALL_HTML.length} HTML pages, ${data.allWorks.length} repos, ${(data.notes || []).length} notes, ${(data.films || []).length} films, ${media.length} media items.`
  );
}

// 3. Verify core assets, manifest JSON validity, and OGP image size (#15)
for (const asset of ["assets/icon.svg", "assets/ogp.png", "manifest.webmanifest", ".nojekyll"]) {
  check(fs.existsSync(path.join(ROOT, asset)), `Missing core asset: ${asset}`);
}

const manifestPath = path.join(ROOT, "manifest.webmanifest");
if (fs.existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    check(Boolean(manifest.name && manifest.start_url), "manifest.webmanifest: missing name or start_url");
    check(Array.isArray(manifest.icons) && manifest.icons.length > 0, "manifest.webmanifest: missing icons");
  } catch (err) {
    errors.push(`manifest.webmanifest: invalid JSON (${err.message})`);
  }
}

const ogpPath = path.join(ROOT, "assets", "ogp.png");
if (fs.existsSync(ogpPath)) {
  const ogpSize = fs.statSync(ogpPath).size;
  check(ogpSize > 1000, `assets/ogp.png looks too small (${ogpSize} bytes)`);
}

if (errors.length > 0) {
  console.error("Site check FAILED:");
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log("All site checks passed.");
