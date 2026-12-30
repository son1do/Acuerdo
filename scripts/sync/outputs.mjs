import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ROOT_DIR } from "./common.mjs";

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function dotDateToRfc822(dotDate) {
  const m = String(dotDate || "").match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
  if (!m) return new Date().toUTCString();
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 3, 0, 0)).toUTCString();
}

function generateRssFeed(data) {
  const siteUrl = "https://son1do.github.io/Acuerdo/";
  const entries = [];

  (data.allWorks || data.works || []).forEach((w) => {
    if (!w.updatedAt || !w.url) return;
    entries.push({
      date: w.updatedAt,
      title: `[Work] ${w.title}`,
      link: w.url,
      description: w.description || `${w.title} (${w.language || w.stack || "Repository"})`,
      guid: `work:${w.url}:${w.updatedAt}`,
    });
  });

  (data.notes || []).forEach((n) => {
    if (!n.date || !n.url) return;
    entries.push({
      date: n.date,
      title: `[Note] ${n.title}`,
      link: n.url,
      description: n.summary || n.title,
      guid: `note:${n.url}`,
    });
  });

  (data.films || []).forEach((f) => {
    if (!f.watchedDate || !f.url) return;
    const label = f.titleJa ? `${f.titleJa} (${f.title})` : f.title;
    entries.push({
      date: f.watchedDate,
      title: `[Film] ${label} ${f.ratingText || ""}`.trim(),
      link: f.url,
      description: f.review || `${label} の視聴ログ`,
      guid: `film:${f.url}`,
    });
  });

  (data.movies || []).forEach((m) => {
    if (!m.publishedAt || !m.id) return;
    entries.push({
      date: m.publishedAt,
      title: `[Movie] ${m.title}`,
      link: `${siteUrl}movie.html?v=${encodeURIComponent(m.id)}`,
      description: `${m.category || "Video"} · ${m.title}`,
      guid: `movie:${m.id}`,
    });
  });

  entries.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const top = entries.slice(0, 25);

  const itemsXml = top
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="false">${escapeXml(item.guid)}</guid>
      <pubDate>${escapeXml(dotDateToRfc822(item.date))}</pubDate>
      <description>${escapeXml(item.description)}</description>
    </item>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(data.site.name)}</title>
    <link>${siteUrl}</link>
    <description>${escapeXml(data.site.subtitle || "Small artifacts of a wandering mind.")}</description>
    <language>ja</language>
${itemsXml}
  </channel>
</rss>
`;
}

export function writeFeedIfChanged(data) {
  const feedPath = path.join(ROOT_DIR, "feed.xml");
  const nextFeed = generateRssFeed(data);
  const prevFeed = fs.existsSync(feedPath) ? fs.readFileSync(feedPath, "utf8") : "";
  if (nextFeed !== prevFeed) {
    fs.writeFileSync(feedPath, nextFeed, "utf8");
    console.log("Updated feed.xml successfully.");
  }
}

function generateSitemapXml(data) {
  const siteUrl = "https://son1do.github.io/Acuerdo";
  const lastmod = String((data.site && data.site.syncedAt) || "")
    .replace(/\./g, "-")
    .match(/^\d{4}-\d{2}-\d{2}$/)
    ? String(data.site.syncedAt).replace(/\./g, "-")
    : new Date().toISOString().slice(0, 10);
  const routes = [
    { path: "/", changefreq: "daily", priority: "1.0" },
    { path: "/works.html", changefreq: "weekly", priority: "0.8" },
    { path: "/notes.html", changefreq: "weekly", priority: "0.8" },
    { path: "/films.html", changefreq: "weekly", priority: "0.8" },
    { path: "/music.html", changefreq: "weekly", priority: "0.7" },
    { path: "/movie.html", changefreq: "weekly", priority: "0.8" },
    { path: "/gallery.html", changefreq: "weekly", priority: "0.8" },
    { path: "/world.html", changefreq: "weekly", priority: "0.8" },
    { path: "/links.html", changefreq: "monthly", priority: "0.6" },
    { path: "/about.html", changefreq: "monthly", priority: "0.7" },
    { path: "/contact.html", changefreq: "monthly", priority: "0.5" },
  ];
  const urls = routes
    .map(
      (r) => `  <url>
    <loc>${siteUrl}${r.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function writeSitemapIfChanged(data) {
  const sitemapPath = path.join(ROOT_DIR, "sitemap.xml");
  const nextXml = generateSitemapXml(data);
  const prevXml = fs.existsSync(sitemapPath) ? fs.readFileSync(sitemapPath, "utf8") : "";
  if (nextXml !== prevXml) {
    fs.writeFileSync(sitemapPath, nextXml, "utf8");
    console.log("Updated sitemap.xml successfully.");
  }
}

export function writeSplitDataJsonIfChanged(data) {
  const outDir = path.join(ROOT_DIR, "data");
  fs.mkdirSync(outDir, { recursive: true });
  const payloads = {
    "summary.json": {
      name: data.site?.name || "Sonido/Acuerdo",
      subtitle: data.site?.subtitle || "",
      syncedAt: data.site?.syncedAt || "",
      counts: {
        works: (data.allWorks || data.works || []).length,
        notes: (data.notes || []).length,
        films: (data.films || []).length,
        movies: (data.movies || []).length,
        gallery:
          (data.screenshots || []).length +
          (data.photos || []).length +
          (data.art || []).length,
        worlds: (data.worlds || []).length,
      },
    },
    "works.json": data.allWorks || data.works || [],
    "notes.json": data.notes || [],
    "films.json": data.films || [],
    "movies.json": data.movies || [],
    "gallery.json": {
      screenshots: data.screenshots || [],
      photos: data.photos || [],
      art: data.art || [],
      worlds: data.worlds || [],
    },
  };
  let changed = 0;
  for (const [name, obj] of Object.entries(payloads)) {
    const filePath = path.join(outDir, name);
    const next = JSON.stringify(obj, null, 2) + "\n";
    const prev = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
    if (next !== prev) {
      fs.writeFileSync(filePath, next, "utf8");
      changed += 1;
    }
  }
  if (changed > 0) {
    console.log(`Updated ${changed} split JSON file(s) under data/.`);
  }
}

export function writeSwVersionIfChanged() {
  const swPath = path.join(ROOT_DIR, "sw.js");
  if (!fs.existsSync(swPath)) return;
  const swSrc = fs.readFileSync(swPath, "utf8");
  const coreMatch = swSrc.match(/const CORE_ASSETS = \[([\s\S]*?)\];/);
  if (!coreMatch) return;
  const relPaths = [...coreMatch[1].matchAll(/"\.\/([^"]+)"/g)]
    .map((m) => m[1])
    .filter((p) => p && p !== "data.js");
  const hash = crypto.createHash("sha256");
  for (const rel of relPaths.sort()) {
    const abs = path.join(ROOT_DIR, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      hash.update(rel);
      hash.update("\0");
      hash.update(fs.readFileSync(abs));
    }
  }
  const nextTag = `sonido-shell-${hash.digest("hex").slice(0, 8)}`;
  const nextSrc = swSrc.replace(
    /const SHELL_CACHE = "sonido-shell-[^"]+";/,
    `const SHELL_CACHE = "${nextTag}";`
  );
  if (nextSrc !== swSrc) {
    fs.writeFileSync(swPath, nextSrc, "utf8");
    console.log(`Updated sw.js cache tag to ${nextTag}.`);
  }
}
