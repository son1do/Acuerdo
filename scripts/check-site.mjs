import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const PAGES = ["index.html", "works.html", "notes.html", "films.html", "music.html", "gallery.html", "world.html", "links.html", "about.html", "contact.html"];
const ALL_HTML = [...PAGES, "404.html"];
const REQUIRED_NAV = ["./works.html", "./notes.html", "./films.html", "./music.html", "./gallery.html", "./world.html", "./links.html", "./about.html", "./contact.html"];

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
  if (data && data.site && data.site.contactEndpoint) {
    const ep = String(data.site.contactEndpoint);
    check(
      ep === ep.trim() && /^https:\/\/[^\s]+$/i.test(ep),
      `data.js: invalid site.contactEndpoint ("${ep}")`
    );
  }
  check(Array.isArray(data.platforms) && data.platforms.length > 0, "data.js: missing platforms");
  check(Array.isArray(data.works) && data.works.length > 0, "data.js: missing works");
  check(Array.isArray(data.allWorks) && data.allWorks.length > 0, "data.js: missing allWorks");

  function isValidDate(y, m, d) {
    const maxY = new Date().getUTCFullYear() + 1;
    if (y < 2000 || y > maxY || m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  function expectedDateFromFilename(filename) {
    let m = filename.match(/(20\d{2})[-_.](\d{1,2})[-_.](\d{1,2})/);
    if (m && isValidDate(+m[1], +m[2], +m[3])) {
      return `${m[1]}.${m[2].padStart(2, "0")}.${m[3].padStart(2, "0")}`;
    }
    m = filename.match(/(?:^|[^0-9])(20\d{2})(\d{2})(\d{2})(?:$|[^0-9])/);
    if (m && isValidDate(+m[1], +m[2], +m[3])) {
      return `${m[1]}.${m[2]}.${m[3]}`;
    }
    m = filename.match(/(?:^|[^0-9])(\d{2})(\d{2})(\d{2})(?:$|[^0-9])/);
    if (m && isValidDate(2000 + +m[1], +m[2], +m[3])) {
      return `${2000 + +m[1]}.${m[2]}.${m[3]}`;
    }
    return null;
  }

  const seenImages = new Set();
  const media = [...(data.screenshots || []), ...(data.photos || []), ...(data.art || [])];
  for (const item of media) {
    if (item.image) {
      check(!seenImages.has(item.image), `Duplicate media path in data.js: ${item.image}`);
      seenImages.add(item.image);
      const dm = String(item.date || "").match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
      check(
        Boolean(dm && isValidDate(+dm[1], +dm[2], +dm[3])),
        `Invalid media date format for ${item.image}: "${item.date}"`
      );
      const expected = expectedDateFromFilename(path.basename(item.image));
      if (expected) {
        check(
          item.date === expected,
          `Media date mismatch for ${item.image}: got "${item.date}", expected "${expected}"`
        );
      }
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

  for (const w of data.worlds || []) {
    if (w.image && w.image.startsWith("./")) {
      check(fs.existsSync(path.join(ROOT, w.image.slice(2))), `Missing world image: ${w.image}`);
    }
    if (w.thumb && w.thumb.startsWith("./")) {
      check(fs.existsSync(path.join(ROOT, w.thumb.slice(2))), `Missing world thumb: ${w.thumb}`);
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

// 3. Verify core assets, manifest JSON validity, RSS feed, SW, and OGP image size (#15, #16, #17)
for (const asset of ["assets/icon.svg", "assets/ogp.png", "manifest.webmanifest", ".nojekyll", "feed.xml", "sw.js"]) {
  check(fs.existsSync(path.join(ROOT, asset)), `Missing core asset: ${asset}`);
}

const feedPath = path.join(ROOT, "feed.xml");
if (fs.existsSync(feedPath)) {
  const feedXml = fs.readFileSync(feedPath, "utf8");
  check(feedXml.includes("<rss ") && feedXml.includes("<item>"), "feed.xml: invalid RSS structure");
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

// 4. Verify relative image links referenced in README.md exist
const readmePath = path.join(ROOT, "README.md");
if (fs.existsSync(readmePath)) {
  const readme = fs.readFileSync(readmePath, "utf8");
  const imgRegex = /!\[[^\]]*\]\(\.\/(assets\/[^)\s]+)\)/g;
  let m;
  while ((m = imgRegex.exec(readme)) !== null) {
    check(fs.existsSync(path.join(ROOT, m[1])), `README.md: missing referenced image ./${m[1]}`);
  }
}

if (errors.length > 0) {
  console.error("Site check FAILED:");
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log("All site checks passed.");
