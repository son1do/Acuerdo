import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const PAGES = ["index.html", "works.html", "notes.html", "films.html", "music.html", "movie.html", "gallery.html", "world.html", "links.html", "about.html", "contact.html"];
const ALL_HTML = [...PAGES, "404.html"];
const REQUIRED_NAV = ["./works.html", "./notes.html", "./films.html", "./music.html", "./movie.html", "./gallery.html", "./world.html", "./links.html", "./about.html", "./contact.html"];

const errors = [];

function check(cond, msg) {
  if (!cond) errors.push(msg);
}

// 1. Verify HTML consistency across all pages
const seenTitles = new Map();
const seenDescs = new Map();
const seenCanonicals = new Map();
for (const file of ALL_HTML) {
  const fullPath = path.join(ROOT, file);
  check(fs.existsSync(fullPath), `Missing HTML file: ${file}`);
  if (!fs.existsSync(fullPath)) continue;

  const html = fs.readFileSync(fullPath, "utf8");
  check(/<html[^>]+lang="ja"/i.test(html), `${file}: missing lang="ja"`);
  check(/<title>[^<]+<\/title>/.test(html), `${file}: missing <title>`);
  check(html.includes('./assets/icon.svg'), `${file}: missing ./assets/icon.svg`);
  check(html.includes('./manifest.webmanifest'), `${file}: missing ./manifest.webmanifest`);
  for (const href of REQUIRED_NAV) {
    check(html.includes(`href="${href}"`), `${file}: missing nav link ${href}`);
  }

  // Check duplicate id attributes within the same HTML document
  const seenIds = new Set();
  for (const idMatch of html.matchAll(/\bid="([^"]+)"/g)) {
    const idVal = idMatch[1];
    check(!seenIds.has(idVal), `${file}: duplicate id="${idVal}"`);
    seenIds.add(idVal);
  }

  // #7 Heading hierarchy (single h1, no level jump > 1) and img alt attribute check
  const hLevels = [...html.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  const h1Count = hLevels.filter((n) => n === 1).length;
  check(h1Count === 1, `${file}: expected exactly 1 <h1>, found ${h1Count}`);
  for (let i = 1; i < hLevels.length; i += 1) {
    check(
      hLevels[i] - hLevels[i - 1] <= 1,
      `${file}: heading level jump from <h${hLevels[i - 1]}> to <h${hLevels[i]}>`
    );
  }
  for (const imgMatch of html.matchAll(/<img\b[^>]*>/gi)) {
    check(/\balt=/i.test(imgMatch[0]), `${file}: <img> missing alt attribute: ${imgMatch[0].slice(0, 80)}`);
  }

  // #9 Verify every target="_blank" link has rel="noopener noreferrer"
  for (const aMatch of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
    const tag = aMatch[0];
    const relM = tag.match(/\brel="([^"]+)"/i);
    const relTokens = relM ? relM[1].toLowerCase().split(/\s+/) : [];
    check(
      relTokens.includes("noopener") && relTokens.includes("noreferrer"),
      `${file}: target="_blank" link missing rel="noopener noreferrer": ${tag.slice(0, 90)}`
    );
  }

  // Check relative local asset references in script/link/img/data-vrchat-avatar-src tags
  for (const refMatch of html.matchAll(/(?:src|href|data-vrchat-avatar-src)="\.\/([^"?#]+)"/g)) {
    const rel = refMatch[1];
    if (!rel) continue;
    check(fs.existsSync(path.join(ROOT, rel)), `${file}: missing local reference ./${rel}`);
  }

  if (PAGES.includes(file)) {
    check(html.includes('rel="canonical"'), `${file}: missing canonical link`);
    check(html.includes('property="og:locale"'), `${file}: missing og:locale`);
    check(html.includes('property="og:image:width"'), `${file}: missing og:image:width`);
    check(
      html.includes('property="og:image" content="https://'),
      `${file}: og:image must use an absolute https:// URL`
    );

    // #3 & #4 SEO title/description/canonical length, format & uniqueness checks
    const titleM = html.match(/<title>([^<]+)<\/title>/);
    const titleText = titleM ? titleM[1].trim() : "";
    check(titleText.length > 0 && titleText.length <= 60, `${file}: <title> length should be 1..60 (got ${titleText.length})`);
    if (titleText) {
      check(!seenTitles.has(titleText), `${file}: duplicate <title> with ${seenTitles.get(titleText)}`);
      seenTitles.set(titleText, file);
    }

    const descM = html.match(/<meta\s+name="description"\s+content="([^"]+)"\s*\/?>/i);
    const descText = descM ? descM[1].trim() : "";
    check(descText.length >= 20 && descText.length <= 160, `${file}: meta description length should be 20..160 (got ${descText.length})`);
    if (descText) {
      check(!seenDescs.has(descText), `${file}: duplicate meta description with ${seenDescs.get(descText)}`);
      seenDescs.set(descText, file);
    }

    const canonM = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"\s*\/?>/i);
    const canonUrl = canonM ? canonM[1].trim() : "";
    check(
      /^https:\/\/son1do\.github\.io\/Acuerdo\/[^?#]*$/.test(canonUrl),
      `${file}: canonical URL must be query-free absolute URL (got "${canonUrl}")`
    );
    if (canonUrl) {
      check(!seenCanonicals.has(canonUrl), `${file}: duplicate canonical URL with ${seenCanonicals.get(canonUrl)}`);
      seenCanonicals.set(canonUrl, file);
    }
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
  for (const av of data.site?.aboutVrchatPortraits || []) {
    if (av && av.src && av.src.startsWith("./")) {
      check(fs.existsSync(path.join(ROOT, av.src.slice(2))), `data.js: missing VRChat portrait ${av.src}`);
    }
  }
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
    ["movies", data.movies || []],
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

// 3. Verify core assets, manifest JSON validity, RSS feed, sitemap, robots, SW, and OGP image size
for (const asset of ["assets/icon.svg", "assets/ogp.png", "manifest.webmanifest", ".nojekyll", "feed.xml", "robots.txt", "sitemap.xml", "sw.js"]) {
  check(fs.existsSync(path.join(ROOT, asset)), `Missing core asset: ${asset}`);
}

const sitemapPath = path.join(ROOT, "sitemap.xml");
if (fs.existsSync(sitemapPath)) {
  const sitemapXml = fs.readFileSync(sitemapPath, "utf8");
  check(sitemapXml.includes("<urlset "), "sitemap.xml: invalid XML structure");
  for (const page of PAGES) {
    const expectedLoc = page === "index.html"
      ? "https://son1do.github.io/Acuerdo/"
      : `https://son1do.github.io/Acuerdo/${page}`;
    check(sitemapXml.includes(`<loc>${expectedLoc}</loc>`), `sitemap.xml: missing <loc>${expectedLoc}</loc>`);
  }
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

for (const slug of ["works", "notes", "films", "music", "movie", "gallery", "world", "links", "about", "contact"]) {
  const p = path.join(ROOT, "assets", "ogp", `${slug}.png`);
  check(fs.existsSync(p), `Missing per-page OGP image: assets/ogp/${slug}.png`);
  if (fs.existsSync(p)) {
    const buf = fs.readFileSync(p);
    check(buf.length > 1000, `assets/ogp/${slug}.png looks too small (${buf.length} bytes)`);
    if (buf.length >= 24 && buf.toString("ascii", 1, 4) === "PNG") {
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      check(w === 1200 && h === 630, `assets/ogp/${slug}.png unexpected dimensions (${w}x${h}, expected 1200x630)`);
    }
  }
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

// 5. Verify styles.css and css/*.css brace balance & CSS custom property references
const cssDir = path.join(ROOT, "css");
const cssFiles = [
  "styles.css",
  ...(fs.existsSync(cssDir)
    ? fs
        .readdirSync(cssDir)
        .filter((f) => f.endsWith(".css"))
        .sort()
        .map((f) => `css/${f}`)
    : []),
];
const definedVars = new Set([
  "--mx",
  "--my",
  "--dx",
  "--dy",
  "--pl-cover",
  "--note-cover",
  "--bar-delay",
  "--carousel-ambient-rgb",
  "--deck-glow-rgb",
  "--movie-glow-rgb",
  "--brand-glow",
]);
const strippedCssByFile = [];

for (const relCss of cssFiles) {
  const fullCssPath = path.join(ROOT, relCss);
  if (!fs.existsSync(fullCssPath)) continue;
  const cssRaw = fs.readFileSync(fullCssPath, "utf8");
  const cssStripped = cssRaw.replace(/\/\*[\s\S]*?\*\//g, "");
  let depth = 0;
  let negativeDepth = false;
  for (let i = 0; i < cssStripped.length; i++) {
    const ch = cssStripped[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth < 0) negativeDepth = true;
    }
  }
  check(!negativeDepth && depth === 0, `${relCss}: unbalanced braces (depth=${depth})`);
  for (const vmMatch of cssStripped.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
    definedVars.add(vmMatch[1]);
  }
  strippedCssByFile.push({ relCss, cssStripped });
}

for (const { relCss, cssStripped } of strippedCssByFile) {
  const missingVars = new Set();
  for (const useMatch of cssStripped.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*\)/g)) {
    if (!definedVars.has(useMatch[1])) {
      missingVars.add(useMatch[1]);
    }
  }
  for (const v of missingVars) {
    check(false, `${relCss}: undefined CSS custom property var(${v})`);
  }
}

// 6. Verify Service Worker CORE_ASSETS exist
const swPath = path.join(ROOT, "sw.js");
if (fs.existsSync(swPath)) {
  const swSrc = fs.readFileSync(swPath, "utf8");
  const listMatch = swSrc.match(/CORE_ASSETS\s*=\s*\[([\s\S]*?)\]/);
  if (listMatch) {
    for (const entryMatch of listMatch[1].matchAll(/"\.\/([^"]*)"/g)) {
      const rel = entryMatch[1];
      if (!rel) continue; // "./"
      check(fs.existsSync(path.join(ROOT, rel)), `sw.js: missing precached asset ./${rel}`);
    }
  }
}

// 7. Optional external link health check (--check-links)
async function checkExternalLinks() {
  if (!process.argv.includes("--check-links")) return;
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(dataPath, "utf8"), sandbox);
  const data = sandbox.window.SONIDO_DATA || {};
  const urls = new Set();
  for (const list of [data.platforms || [], data.works || [], data.notes || []]) {
    for (const item of list) {
      if (item && typeof item.url === "string" && /^https?:\/\//i.test(item.url)) {
        urls.add(item.url);
      }
    }
  }

  let checked = 0;
  let warned = 0;
  for (const url of urls) {
    checked++;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      let res = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        signal: ctrl.signal,
        headers: { "User-Agent": "SonidoSiteCheck/1.0" },
      });
      if (res.status >= 400) {
        res = await fetch(url, {
          method: "GET",
          redirect: "follow",
          signal: ctrl.signal,
          headers: { "User-Agent": "SonidoSiteCheck/1.0" },
        });
      }
      if (res.status === 404 || res.status === 410) {
        check(false, `Broken external link (HTTP ${res.status}): ${url}`);
      } else if (res.status >= 400) {
        warned++;
        console.warn(`  [warn] External link returned HTTP ${res.status} (bot-protected?): ${url}`);
      }
    } catch (err) {
      warned++;
      console.warn(`  [warn] External link check skipped/timed out (${err.message}): ${url}`);
    } finally {
      clearTimeout(timer);
    }
  }
  console.log(`Checked ${checked} external links (${warned} warnings).`);
}

// #10 Performance budget guard (CSS / JS / individual image size limits)
{
  const cssSize = fs.statSync(path.join(ROOT, "styles.css")).size;
  check(cssSize <= 200 * 1024, `Budget exceeded: styles.css is ${(cssSize / 1024).toFixed(1)} KB (limit 200 KB)`);
  const jsDir = path.join(ROOT, "js");
  if (fs.existsSync(jsDir)) {
    for (const f of fs.readdirSync(jsDir)) {
      if (!f.endsWith(".js")) continue;
      const sz = fs.statSync(path.join(jsDir, f)).size;
      check(sz <= 80 * 1024, `Budget exceeded: js/${f} is ${(sz / 1024).toFixed(1)} KB (limit 80 KB)`);
    }
  }
  const walkImages = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === "readme" || ent.name === "letterboxd") continue;
        walkImages(full);
      } else if (/\.(?:webp|png|jpe?g|gif|avif)$/i.test(ent.name)) {
        const sz = fs.statSync(full).size;
        check(
          sz <= 2 * 1024 * 1024,
          `Budget exceeded: ${path.relative(ROOT, full)} is ${(sz / (1024 * 1024)).toFixed(2)} MB (limit 2.00 MB)`
        );
      }
    }
  };
  walkImages(path.join(ROOT, "assets"));
}

// #11 XML integrity checks (feed.xml, sitemap.xml, opensearch.xml)
{
  const xmlFiles = [
    { file: "feed.xml", rootTag: "rss" },
    { file: "sitemap.xml", rootTag: "urlset" },
    { file: "opensearch.xml", rootTag: "OpenSearchDescription" },
  ];
  for (const { file, rootTag } of xmlFiles) {
    const p = path.join(ROOT, file);
    check(fs.existsSync(p), `Missing XML file: ${file}`);
    if (!fs.existsSync(p)) continue;
    const raw = fs.readFileSync(p, "utf8");
    check(raw.startsWith("<?xml "), `${file}: missing XML declaration`);
    check(raw.includes(`<${rootTag}`), `${file}: missing <${rootTag}> opening tag`);
    check(raw.includes(`</${rootTag}>`), `${file}: missing </${rootTag}> closing tag`);
    check(!/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(raw), `${file}: unescaped '&' entity detected`);
  }
  const smPath = path.join(ROOT, "sitemap.xml");
  if (fs.existsSync(smPath)) {
    const sm = fs.readFileSync(smPath, "utf8");
    for (const p of PAGES) {
      const expectedLoc = p === "index.html" ? "https://son1do.github.io/Acuerdo/" : `https://son1do.github.io/Acuerdo/${p}`;
      check(sm.includes(`<loc>${expectedLoc}</loc>`), `sitemap.xml: missing <loc>${expectedLoc}</loc>`);
    }
  }
}

await checkExternalLinks();

if (errors.length > 0) {
  console.error("Site check FAILED:");
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log("All site checks passed.");
