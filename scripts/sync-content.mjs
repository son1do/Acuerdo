import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT_DIR = process.cwd();
const DATA_PATH = path.join(ROOT_DIR, "data.js");

const GITHUB_USER = process.env.GITHUB_USER || "son1do";
const NOTE_ID = process.env.NOTE_ID || "sonido3";
const LETTERBOXD_USER = process.env.LETTERBOXD_USER || "Sonido3";
const YOUTUBE_CHANNEL_ID = process.env.YOUTUBE_CHANNEL_ID || "UCO-IT09I8v0uWT8fhXIvDpw";
const YOUTUBE_HANDLE = process.env.YOUTUBE_HANDLE || "sonido333";
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";

const USER_AGENT = "Acuerdo-Sync/1.0";
const FETCH_TIMEOUT_MS = 15000;

function fetchWithTimeout(url, options = {}) {
  return fetch(url, {
    ...options,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
}

function loadCurrentData() {
  const source = fs.readFileSync(DATA_PATH, "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(source, sandbox);
  if (!sandbox.window.SONIDO_DATA) {
    throw new Error("Failed to read window.SONIDO_DATA from data.js");
  }
  return sandbox.window.SONIDO_DATA;
}

function decodeHtmlEntities(text) {
  return String(text || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/");
}

function stripTags(html) {
  return decodeHtmlEntities(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDateJst(pubDate) {
  const d = new Date(pubDate);
  if (Number.isNaN(d.getTime())) return "";
  const jst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const yyyy = jst.getUTCFullYear();
  const mm = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(jst.getUTCDate()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd}`;
}

function summarizeText(rawText, fallbackTitle) {
  let cleaned = stripTags(rawText)
    .replace(/続きをみる\s*$/u, "")
    .trim();
  if (!cleaned) {
    return `${fallbackTitle} についての記事です。`;
  }
  if (cleaned.length > 110) {
    cleaned = `${cleaned.slice(0, 108).trim()}…`;
  }
  return cleaned;
}

function extractNoteLead(rawHtml) {
  const cleaned = decodeHtmlEntities(String(rawHtml || ""))
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<a[^>]*>\s*続きをみる\s*<\/a>/gi, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>\s*<p>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/続きをみる\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  const maxLen = 260;
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trim()}…`;
}

async function fetchNoteHashtags(url) {
  const m = String(url || "").match(/\/n\/([a-zA-Z0-9_-]+)/);
  if (!m) return null;
  try {
    const apiUrl = `https://note.com/api/v3/notes/${m[1]}`;
    const res = await fetchWithTimeout(apiUrl, {
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const list = json && json.data && Array.isArray(json.data.hashtag_notes)
      ? json.data.hashtag_notes
      : [];
    const tags = list
      .map((entry) =>
        entry && entry.hashtag && typeof entry.hashtag.name === "string"
          ? entry.hashtag.name.replace(/^#/, "").trim()
          : ""
      )
      .filter((t) => Boolean(t) && !/^\d+$/.test(t));
    return Array.from(new Set(tags));
  } catch {
    return null;
  }
}

async function fetchNoteArticles(existingNotes = []) {
  const rssUrl = `https://note.com/${NOTE_ID}/rss`;
  const res = await fetchWithTimeout(rssUrl, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`Note RSS request failed: HTTP ${res.status}`);
  }
  const xml = await res.text();
  const existingByUrl = new Map((existingNotes || []).map((n) => [n.url, n]));

  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  const fetched = [];
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const descMatch = block.match(/<description>([\s\S]*?)<\/description>/);
    const thumbMatch =
      block.match(/<media:thumbnail[^>]*>([\s\S]*?)<\/media:thumbnail>/) ||
      block.match(/<media:thumbnail[^>]+url="([^"]+)"/);

    const title = decodeHtmlEntities(titleMatch ? titleMatch[1] : "").trim();
    const url = decodeHtmlEntities(linkMatch ? linkMatch[1] : "").trim();
    const date = formatDateJst(dateMatch ? dateMatch[1].trim() : "");
    const thumbnail = decodeHtmlEntities(thumbMatch ? thumbMatch[1] : "").trim();
    const existing = existingByUrl.get(url);

    if (!title || !url) continue;

    const rssLead = extractNoteLead(descMatch ? descMatch[1] : "");
    const summary =
      rssLead.length >= 30
        ? rssLead
        : existing && existing.summary
          ? existing.summary
          : summarizeText(descMatch ? descMatch[1] : "", title);

    const article = { title, date, summary, url };
    if (thumbnail || (existing && existing.thumbnail)) {
      article.thumbnail = thumbnail || existing.thumbnail;
    }
    const fetchedTags = await fetchNoteHashtags(url);
    if (Array.isArray(fetchedTags) && fetchedTags.length > 0) {
      article.tags = fetchedTags;
    } else if (existing && Array.isArray(existing.tags) && existing.tags.length > 0) {
      article.tags = existing.tags;
    }
    fetched.push(article);
  }

  // Merge with existing notes so older articles past Note RSS's 25-item cap are preserved
  const mergedByUrl = new Map();
  (existingNotes || []).forEach((n) => {
    if (n && n.url) mergedByUrl.set(n.url, { ...n });
  });
  fetched.forEach((n) => {
    mergedByUrl.set(n.url, n);
  });

  return Array.from(mergedByUrl.values()).sort((a, b) =>
    (b.date || "").localeCompare(a.date || "")
  );
}

function sanitizeRepoDescription(raw) {
  return decodeHtmlEntities(String(raw || ""))
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[-*+•・]\s+/, "")
    .trim();
}

async function fetchReadmeLead(repoName, defaultBranch) {
  if (!defaultBranch) return "";
  try {
    const rmRes = await fetchWithTimeout(
      `https://raw.githubusercontent.com/${GITHUB_USER}/${repoName}/${defaultBranch}/README.md`,
      { headers: { "User-Agent": USER_AGENT } }
    );
    if (!rmRes.ok) return "";
    const md = await rmRes.text();
    const firstParagraph = md
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(
        (l) =>
          l.length > 0 &&
          !l.startsWith("#") &&
          !l.startsWith("<") &&
          !l.startsWith("![") &&
          !l.startsWith("---") &&
          !l.startsWith("```")
      );
    if (!firstParagraph) return "";
    return sanitizeRepoDescription(firstParagraph);
  } catch {
    return "";
  }
}

function normalizeHomepageUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return "";
}

async function fetchRepoSummary(repoName) {
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: "application/vnd.github+json",
  };
  if (GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  }

  const res = await fetchWithTimeout(
    `https://api.github.com/repos/${GITHUB_USER}/${repoName}`,
    { headers }
  );
  if (!res.ok) {
    return { description: "", language: "", topics: [], stars: 0, createdAt: "", updatedAt: "", homepage: "" };
  }
  const repo = await res.json();
  let description = sanitizeRepoDescription(repo.description || "");
  if (!description) {
    description = await fetchReadmeLead(repoName, repo.default_branch);
  }

  return {
    description,
    language: repo.language || "",
    topics: Array.isArray(repo.topics) ? repo.topics : [],
    stars: typeof repo.stargazers_count === "number" ? repo.stargazers_count : 0,
    createdAt: repo.created_at ? formatDateJst(repo.created_at) : "",
    updatedAt: repo.pushed_at ? formatDateJst(repo.pushed_at) : "",
    homepage: normalizeHomepageUrl(repo.homepage),
  };
}

async function fetchLatestRelease(repoName, headers) {
  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/repos/${GITHUB_USER}/${repoName}/releases/latest`,
      { headers }
    );
    if (!res.ok) return null;
    const rel = await res.json();
    if (rel && rel.tag_name) {
      return {
        releaseTag: String(rel.tag_name).trim(),
        releaseUrl: normalizeHomepageUrl(rel.html_url) || `https://github.com/${GITHUB_USER}/${repoName}/releases/latest`,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchAllPublicRepos(existingAllWorks, pinnedWorks) {
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: "application/vnd.github+json",
  };
  if (GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  }

  const res = await fetchWithTimeout(
    `https://api.github.com/users/${GITHUB_USER}/repos?type=owner&sort=pushed&per_page=100`,
    { headers }
  );
  if (!res.ok) {
    throw new Error(`GitHub repos list request failed: HTTP ${res.status}`);
  }
  const repos = await res.json();
  if (!Array.isArray(repos)) return existingAllWorks;

  const pinnedByUrl = new Map(pinnedWorks.map((w) => [w.url, w]));
  const existingByUrl = new Map(existingAllWorks.map((w) => [w.url, w]));
  const visibleRepos = repos.filter((repo) => !repo.fork && !repo.private);

  // #15 Fetch missing README leads & latest releases in parallel
  const result = await Promise.all(
    visibleRepos.map(async (repo) => {
      const url = repo.html_url;
      const pinned = pinnedByUrl.get(url);
      const existing = existingByUrl.get(url);
      const language = repo.language || "";
      const createdAt = repo.created_at ? formatDateJst(repo.created_at) : "";
      const updatedAt = repo.pushed_at ? formatDateJst(repo.pushed_at) : "";
      const stars = typeof repo.stargazers_count === "number" ? repo.stargazers_count : 0;
      const homepage = normalizeHomepageUrl(repo.homepage) || (pinned && pinned.homepage) || "";
      const topics = Array.isArray(repo.topics)
        ? repo.topics.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
        : existing && Array.isArray(existing.topics)
          ? existing.topics
          : [];

      let description = sanitizeRepoDescription(
        (pinned && pinned.description) ||
          (existing && existing.description) ||
          (repo.description || "")
      );

      if (!description) {
        description = await fetchReadmeLead(repo.name, repo.default_branch);
      }
      if (!description) {
        description = `${repo.name} の公開リポジトリです。`;
      }

      const release = await fetchLatestRelease(repo.name, headers);
      const releaseTag =
        (release && release.releaseTag) || (existing && existing.releaseTag) || "";
      const releaseUrl =
        (release && release.releaseUrl) || (existing && existing.releaseUrl) || "";

      const item = {
        title: repo.name,
        category:
          (pinned && pinned.category) ||
          (existing && existing.category) ||
          (topics[0] || language || "Repository"),
        language: language || "Other",
        stack: (pinned && pinned.stack) || language || "Repository",
        description,
        stars,
        createdAt,
        updatedAt,
        pinned: Boolean(pinned),
        url,
      };
      if (homepage) item.homepage = homepage;
      if (topics.length > 0) item.topics = topics;
      if (releaseTag) {
        item.releaseTag = releaseTag;
        item.releaseUrl = releaseUrl;
      }
      return item;
    })
  );

  return result;
}

async function fetchPinnedWorks(existingWorks) {
  const profileUrl = `https://github.com/${GITHUB_USER}`;
  const res = await fetchWithTimeout(profileUrl, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) {
    throw new Error(`GitHub profile request failed: HTTP ${res.status}`);
  }
  const html = await res.text();
  const listMatch = html.match(
    /<ol[^>]*js-pinned-items-reorder-list[^>]*>([\s\S]*?)<\/ol>/
  );
  if (!listMatch) {
    throw new Error("Pinned repositories list not found on GitHub profile");
  }

  const existingByUrl = new Map(existingWorks.map((w) => [w.url, w]));
  const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/g;
  const works = [];
  let match;

  while ((match = liRegex.exec(listMatch[1])) !== null) {
    const li = match[1];
    const hrefMatch = li.match(/href="(\/[^"/]+\/[^"/]+)"/);
    if (!hrefMatch) continue;

    const repoPath = hrefMatch[1];
    const repoName = repoPath.split("/")[2];
    const url = `https://github.com${repoPath}`;
    const langMatch = li.match(
      /itemprop="programmingLanguage"[^>]*>([^<]+)</
    );
    const descMatch = li.match(/pinned-item-desc[^>]*>([\s\S]*?)<\/p>/);

    const existing = existingByUrl.get(url);
    const scrapedLang = langMatch ? stripTags(langMatch[1]) : "";
    const scrapedDesc = descMatch ? stripTags(descMatch[1]) : "";
    const meta = await fetchRepoSummary(repoName);

    if (existing) {
      const item = {
        title: repoName,
        category: existing.category || meta.topics[0] || "GitHub",
        stack: existing.stack || scrapedLang || meta.language || "GitHub",
        description:
          existing.description ||
          scrapedDesc ||
          meta.description ||
          `${repoName} のリポジトリです。`,
        stars: meta.stars,
        createdAt: meta.createdAt || existing.createdAt || "",
        updatedAt: meta.updatedAt || existing.updatedAt || "",
        url,
      };
      if (meta.homepage) item.homepage = meta.homepage;
      works.push(item);
      continue;
    }

    const description =
      scrapedDesc || meta.description || `${repoName} のリポジトリです。`;
    const language = scrapedLang || meta.language || "Repository";

    const item = {
      title: repoName,
      category: meta.topics[0] || "Project",
      stack: language,
      description,
      stars: meta.stars,
      createdAt: meta.createdAt || "",
      updatedAt: meta.updatedAt || "",
      url,
    };
    if (meta.homepage) item.homepage = meta.homepage;
    works.push(item);
  }

  return works;
}

function formatStarRating(numericRating) {
  const num = Number(numericRating);
  if (!Number.isFinite(num) || num <= 0) return "";
  const full = Math.floor(num);
  const half = num - full >= 0.5 ? "½" : "";
  return "★".repeat(full) + half;
}

async function fetchWikidataJapaneseTitles(tmdbMovieIds, tmdbTvIds) {
  const movieMap = new Map();
  const tvMap = new Map();

  async function queryByProp(ids, prop, targetMap) {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    if (unique.length === 0) return;
    const CHUNK_SIZE = 20;
    for (let i = 0; i < unique.length; i += CHUNK_SIZE) {
      const chunk = unique.slice(i, i + CHUNK_SIZE);
      const vals = chunk.map((id) => `"${String(id).replace(/"/g, "")}"`).join(" ");
      const sparql = `SELECT ?tmdb ?jaLabel WHERE { VALUES ?tmdb { ${vals} } ?item wdt:${prop} ?tmdb . ?item rdfs:label ?jaLabel . FILTER(LANG(?jaLabel) = "ja") }`;
      try {
        const res = await fetchWithTimeout(
          `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
          {
            headers: {
              "User-Agent": `${USER_AGENT} (https://github.com/${GITHUB_USER}/Acuerdo)`,
              Accept: "application/sparql-results+json",
            },
          }
        );
        if (!res.ok) continue;
        const json = await res.json();
        const bindings = (json && json.results && json.results.bindings) || [];
        for (const row of bindings) {
          const id = row.tmdb && row.tmdb.value;
          const ja = row.jaLabel && row.jaLabel.value;
          if (id && ja && !targetMap.has(id)) {
            targetMap.set(id, ja.trim());
          }
        }
      } catch {
        // Gracefully fall back if Wikidata is temporarily unreachable
      }
    }
  }

  await Promise.all([
    queryByProp(tmdbMovieIds, "P4947", movieMap),
    queryByProp(tmdbTvIds, "P4983", tvMap),
  ]);

  return { movieMap, tvMap };
}

async function fetchLetterboxdFilms(existingFilms = []) {
  const rssUrl = `https://letterboxd.com/${LETTERBOXD_USER}/rss/`;
  const res = await fetchWithTimeout(rssUrl, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) {
    throw new Error(`Letterboxd RSS request failed: HTTP ${res.status}`);
  }
  const xml = await res.text();
  const existingByUrl = new Map(existingFilms.map((f) => [f.url, f]));
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  const rawItems = [];
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const filmTitleMatch = block.match(
      /<letterboxd:filmTitle>([\s\S]*?)<\/letterboxd:filmTitle>/
    );
    if (!filmTitleMatch) continue;

    const title = decodeHtmlEntities(filmTitleMatch[1]).trim();
    const yearMatch = block.match(
      /<letterboxd:filmYear>([\s\S]*?)<\/letterboxd:filmYear>/
    );
    const ratingMatch = block.match(
      /<letterboxd:memberRating>([\s\S]*?)<\/letterboxd:memberRating>/
    );
    const watchedMatch = block.match(
      /<letterboxd:watchedDate>([\s\S]*?)<\/letterboxd:watchedDate>/
    );
    const tmdbMovieMatch = block.match(
      /<tmdb:movieId>([\s\S]*?)<\/tmdb:movieId>/
    );
    const tmdbTvMatch = block.match(
      /<tmdb:tvId>([\s\S]*?)<\/tmdb:tvId>/
    );
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const descMatch = block.match(/<description>([\s\S]*?)<\/description>/);

    const descHtml = decodeHtmlEntities(descMatch ? descMatch[1] : "");
    const posterMatch = descHtml.match(/<img[^>]+src="([^"]+)"/);
    const poster = posterMatch ? posterMatch[1] : "";

    const reviewText = descHtml
      .replace(/<p>\s*<img[^>]*>\s*<\/p>/gi, "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/p>\s*<p>/gi, " ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();

    const isWatchedOnly = /^Watched on /i.test(reviewText);
    const review = isWatchedOnly ? "" : reviewText;

    const rawDate = watchedMatch ? watchedMatch[1].trim() : "";
    const watchedDate = rawDate ? rawDate.replace(/-/g, ".") : "";
    const rating = ratingMatch ? ratingMatch[1].trim() : "";
    const url = decodeHtmlEntities(linkMatch ? linkMatch[1] : "").trim();
    const existing = existingByUrl.get(url);

    rawItems.push({
      title,
      existingTitleJa: existing && existing.titleJa ? existing.titleJa : "",
      tmdbMovieId: tmdbMovieMatch ? tmdbMovieMatch[1].trim() : "",
      tmdbTvId: tmdbTvMatch ? tmdbTvMatch[1].trim() : "",
      year: yearMatch ? yearMatch[1].trim() : "",
      rating,
      ratingText: formatStarRating(rating),
      watchedDate,
      poster,
      review,
      url,
    });

    if (rawItems.length >= 50) break;
  }

  const missingMovieIds = rawItems
    .filter((item) => !item.existingTitleJa && item.tmdbMovieId)
    .map((item) => item.tmdbMovieId);
  const missingTvIds = rawItems
    .filter((item) => !item.existingTitleJa && item.tmdbTvId)
    .map((item) => item.tmdbTvId);

  const { movieMap, tvMap } = await fetchWikidataJapaneseTitles(
    missingMovieIds,
    missingTvIds
  );

  const fetchedFilms = rawItems.map((item) => {
    const titleJa =
      item.existingTitleJa ||
      (item.tmdbMovieId ? movieMap.get(item.tmdbMovieId) || "" : "") ||
      (item.tmdbTvId ? tvMap.get(item.tmdbTvId) || "" : "");

    const film = { title: item.title };
    if (titleJa && titleJa !== item.title) {
      film.titleJa = titleJa;
    }
    film.year = item.year;
    film.rating = item.rating;
    film.ratingText = item.ratingText;
    film.watchedDate = item.watchedDate;
    film.poster = item.poster;
    film.review = item.review;
    film.url = item.url;
    return film;
  });

  // Merge with local Letterboxd CSV exports (assets/letterboxd/{ratings,diary,reviews}.csv)
  const csvFilms = loadLetterboxdCsvFilms();
  const normalizeFilmKey = (title, year) =>
    `${String(title || "").trim().toLowerCase()}|${String(year || "").trim()}`;

  const mergedByKey = new Map();
  const upsertFilm = (incoming, preferIncoming = true) => {
    if (!incoming || !incoming.title) return;
    const key = normalizeFilmKey(incoming.title, incoming.year);
    const prev = mergedByKey.get(key);
    if (!prev) {
      mergedByKey.set(key, { ...incoming });
      return;
    }
    const merged = { ...prev };
    const prevManual = new Set(Array.isArray(prev.manualFields) ? prev.manualFields : []);
    const incManual = new Set(Array.isArray(incoming.manualFields) ? incoming.manualFields : []);
    const pick = (a, b) => (preferIncoming ? a || b : b || a);
    const pickProtected = (field, a, b) => {
      if (prevManual.has(field) && !incManual.has(field)) return b;
      return pick(a, b);
    };
    merged.title = pick(incoming.title, prev.title);
    merged.titleJa = pickProtected("titleJa", incoming.titleJa, prev.titleJa);
    merged.year = pick(incoming.year, prev.year);
    merged.rating = pickProtected("rating", incoming.rating, prev.rating);
    merged.ratingText = formatStarRating(merged.rating);
    merged.watchedDate = pick(incoming.watchedDate, prev.watchedDate);
    merged.poster = pick(incoming.poster, prev.poster);
    merged.review = pickProtected("review", incoming.review, prev.review);
    const combinedManual = Array.from(new Set([...prevManual, ...incManual]));
    if (combinedManual.length > 0) merged.manualFields = combinedManual;
    else delete merged.manualFields;
    // Prefer canonical letterboxd.com URLs over short boxd.it links
    const prevIsCanonical = /letterboxd\.com\//.test(prev.url || "");
    const incIsCanonical = /letterboxd\.com\//.test(incoming.url || "");
    if (incIsCanonical && !prevIsCanonical) merged.url = incoming.url;
    else if (prevIsCanonical && !incIsCanonical) merged.url = prev.url;
    else merged.url = pick(incoming.url, prev.url);
    mergedByKey.set(key, merged);
  };

  existingFilms.forEach((f) => upsertFilm(f, true));
  csvFilms.forEach((f) => upsertFilm(f, true));
  fetchedFilms.forEach((f) => upsertFilm(f, true));

  // Enrich any films missing poster or Japanese title via iTunes US / TVMaze / Wikidata
  const mergedList = Array.from(mergedByKey.values());
  for (const film of mergedList) {
    if (!film.poster) {
      film.poster = await fetchFallbackPoster(film.title, film.year);
    }
    if (!film.titleJa) {
      const ja = await fetchWikidataJapaneseTitleByName(film.title, film.year);
      if (ja && ja !== film.title) {
        film.titleJa = ja;
      }
    }
    if (!film.titleJa) delete film.titleJa;
  }

  return mergedList.sort((a, b) => {
    const da = a.watchedDate || "";
    const db = b.watchedDate || "";
    if (db !== da) return db.localeCompare(da);
    const ra = Number(a.rating || 0);
    const rb = Number(b.rating || 0);
    if (rb !== ra) return rb - ra;
    const ya = Number(a.year || 0);
    const yb = Number(b.year || 0);
    if (yb !== ya) return yb - ya;
    return (a.title || "").localeCompare(b.title || "");
  });
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const s = String(text || "").replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = (cols[idx] || "").trim();
    });
    return obj;
  });
}

function loadLetterboxdCsvFilms() {
  const dir = path.join(ROOT_DIR, "assets", "letterboxd");
  if (!fs.existsSync(dir)) return [];
  const readCsvFile = (name) => {
    const full = path.join(dir, name);
    if (!fs.existsSync(full)) return [];
    return parseCsv(fs.readFileSync(full, "utf8"));
  };

  const byKey = new Map();
  const keyOf = (r) => `${String(r.Name || "").trim().toLowerCase()}|${String(r.Year || "").trim()}`;
  const ensure = (r) => {
    const key = keyOf(r);
    if (!key || key === "|") return null;
    if (!byKey.has(key)) {
      byKey.set(key, {
        title: (r.Name || "").trim(),
        year: (r.Year || "").trim(),
        rating: "",
        ratingText: "",
        watchedDate: "",
        poster: "",
        review: "",
        url: "",
      });
    }
    return byKey.get(key);
  };

  // 1. ratings.csv (all rated films including rating-only items)
  readCsvFile("ratings.csv").forEach((r) => {
    const item = ensure(r);
    if (!item) return;
    if (r.Rating) {
      item.rating = String(Number(r.Rating).toFixed(1));
      item.ratingText = formatStarRating(item.rating);
    }
    if (r["Letterboxd URI"]) item.url = r["Letterboxd URI"];
  });

  // 2. diary.csv (exact Watched Date — keep latest date across rewatches)
  readCsvFile("diary.csv").forEach((r) => {
    const item = ensure(r);
    if (!item) return;
    if (r.Rating) {
      item.rating = String(Number(r.Rating).toFixed(1));
      item.ratingText = formatStarRating(item.rating);
    }
    if (r["Watched Date"]) {
      const candidate = r["Watched Date"].replace(/-/g, ".");
      if (!item.watchedDate || candidate >= item.watchedDate) {
        item.watchedDate = candidate;
      }
    }
    if (r["Letterboxd URI"]) item.url = r["Letterboxd URI"];
  });

  // 3. reviews.csv (review text + watched date — keep latest date across rewatches)
  readCsvFile("reviews.csv").forEach((r) => {
    const item = ensure(r);
    if (!item) return;
    if (r.Rating) {
      item.rating = String(Number(r.Rating).toFixed(1));
      item.ratingText = formatStarRating(item.rating);
    }
    if (r["Watched Date"]) {
      const candidate = r["Watched Date"].replace(/-/g, ".");
      if (!item.watchedDate || candidate >= item.watchedDate) {
        item.watchedDate = candidate;
      }
    }
    if (r.Review) {
      item.review = r.Review.replace(/\s+/g, " ").trim();
    }
    if (r["Letterboxd URI"]) item.url = r["Letterboxd URI"];
  });

  return Array.from(byKey.values());
}

async function fetchFallbackPoster(title, year) {
  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  const targetNorm = norm(title);
  const targetYear = Number(year || 0);

  // 1. IMDb Suggestion API (movies, anime movies, and TV series with exact year matching)
  try {
    const q = encodeURIComponent(
      String(title || "")
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    );
    if (q) {
      const url = `https://v3.sg.media-imdb.com/suggestion/x/${q}.json`;
      const res = await fetchWithTimeout(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (res.ok) {
        const json = await res.json();
        const items = (json.d || []).filter((x) => x && x.i && x.i.imageUrl && x.y);
        const exact = items.find(
          (x) => (!targetYear || Number(x.y) === targetYear) && norm(x.l) === targetNorm
        );
        const yearMatch = items.find((x) => targetYear && Number(x.y) === targetYear);
        const nearMatch = items.find(
          (x) =>
            (!targetYear || Math.abs(Number(x.y) - targetYear) <= 1) &&
            (norm(x.l) === targetNorm || norm(x.l).includes(targetNorm))
        );
        const hit = exact || yearMatch || nearMatch;
        if (hit && hit.i && hit.i.imageUrl) {
          return hit.i.imageUrl.replace(/\._V1_\.jpg$/i, "._V1_UX600_.jpg");
        }
      }
    }
  } catch {
    // Fallback to TVMaze
  }

  // 2. TVMaze API (TV series / anime / dramas — strict normalized title match)
  try {
    const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(title)}`;
    const res = await fetchWithTimeout(url, { headers: { "User-Agent": "SonidoHomepage/1.0" } }, 7000);
    if (res.ok) {
      const list = await res.json();
      const hit = (list || []).find((entry) => {
        const s = entry && entry.show;
        if (!s || !s.image || (!s.image.original && !s.image.medium)) return false;
        const n = norm(s.name);
        const y = Number(String(s.premiered || "").slice(0, 4));
        const yearOk = !targetYear || !y || Math.abs(y - targetYear) <= 1;
        return yearOk && n === targetNorm;
      });
      if (hit) {
        return hit.show.image.original || hit.show.image.medium;
      }
    }
  } catch {
    // Ignore poster lookup error
  }

  return "";
}

async function fetchWikidataJapaneseTitleByName(title, year) {
  try {
    const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      title
    )}&language=en&format=json&limit=5`;
    const res = await fetchWithTimeout(
      searchUrl,
      { headers: { "User-Agent": "SonidoHomepage/1.0" } },
      7000
    );
    if (!res.ok) return "";
    const json = await res.json();
    const candidates = (json.search || []).filter((item) => {
      const desc = String(item.description || "").toLowerCase();
      return /film|movie|anime|television|tv series|drama|series/.test(desc);
    });
    const best =
      candidates.find((c) => year && String(c.description || "").includes(String(year))) ||
      candidates[0];
    if (!best || !best.id) return "";

    const entUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${best.id}&props=labels&languages=ja&format=json`;
    const entRes = await fetchWithTimeout(
      entUrl,
      { headers: { "User-Agent": "SonidoHomepage/1.0" } },
      7000
    );
    if (!entRes.ok) return "";
    const entJson = await entRes.json();
    const ja = entJson.entities && entJson.entities[best.id] && entJson.entities[best.id].labels && entJson.entities[best.id].labels.ja;
    return ja && ja.value ? String(ja.value).trim() : "";
  } catch {
    return "";
  }
}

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

function scanLocalScreenshots(existingScreenshots) {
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

function scanLocalPhotos(existingPhotos) {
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

function scanLocalArt(existingArt) {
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

function scanLocalWorlds(existingWorlds = []) {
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

async function fetchYoutubeTracksFromPage(listId) {
  const res = await fetchWithTimeout(
    `https://www.youtube.com/playlist?list=${encodeURIComponent(listId)}`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "ja,en;q=0.9",
      },
    }
  );
  if (!res.ok) return [];
  const html = await res.text();
  const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!match) return [];
  const parsed = JSON.parse(match[1]);
  const tracks = [];
  const seen = new Set();

  function walk(node) {
    if (!node || typeof node !== "object") return;
    if (node.playlistVideoRenderer) {
      const v = node.playlistVideoRenderer;
      const vid = v.videoId;
      const title =
        (v.title && Array.isArray(v.title.runs) && v.title.runs.map((x) => x.text).join("")) ||
        (v.title && v.title.simpleText) ||
        "";
      const author =
        (v.shortBylineText &&
          Array.isArray(v.shortBylineText.runs) &&
          v.shortBylineText.runs.map((x) => x.text).join("")) ||
        "";
      if (vid && title && !seen.has(vid)) {
        seen.add(vid);
        tracks.push({
          id: vid,
          title: title.trim(),
          author: author.trim(),
          thumb: `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`,
          url: `https://www.youtube.com/watch?v=${vid}&list=${listId}`,
        });
      }
    }
    for (const val of Object.values(node)) {
      walk(val);
    }
  }

  walk(parsed);
  return tracks;
}

async function fetchYoutubeTracksFromRss(listId) {
  const res = await fetchWithTimeout(
    `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(listId)}`,
    { headers: { "User-Agent": USER_AGENT } }
  );
  if (!res.ok) return [];
  const xml = await res.text();
  const tracks = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let m;
  while ((m = entryRegex.exec(xml)) !== null) {
    const block = m[1];
    const idMatch = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const authorMatch = block.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/);
    const vid = idMatch ? idMatch[1].trim() : "";
    const title = decodeHtmlEntities(titleMatch ? titleMatch[1] : "").trim();
    const author = decodeHtmlEntities(authorMatch ? authorMatch[1] : "").trim();
    if (!vid || !title) continue;
    tracks.push({
      id: vid,
      title,
      author,
      thumb: `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${vid}&list=${listId}`,
    });
  }
  return tracks;
}

async function fetchSpotifyPlaylistDetails(playlistId) {
  let cover = "";
  try {
    const oeRes = await fetchWithTimeout(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(
        `https://open.spotify.com/playlist/${playlistId}`
      )}`,
      { headers: { "User-Agent": USER_AGENT } }
    );
    if (oeRes.ok) {
      const oe = await oeRes.json();
      if (oe && oe.thumbnail_url) cover = oe.thumbnail_url;
    }
  } catch {
    // Ignore oEmbed failure
  }

  const tracks = [];
  try {
    const res = await fetchWithTimeout(
      `https://open.spotify.com/embed/playlist/${encodeURIComponent(playlistId)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept-Language": "ja,en;q=0.9",
        },
      }
    );
    if (res.ok) {
      const html = await res.text();
      const nd = html.match(
        /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
      );
      if (nd) {
        const parsed = JSON.parse(nd[1]);
        const ent =
          parsed &&
          parsed.props &&
          parsed.props.pageProps &&
          parsed.props.pageProps.state &&
          parsed.props.pageProps.state.data &&
          parsed.props.pageProps.state.data.entity;
        const list = (ent && Array.isArray(ent.trackList) && ent.trackList) || [];
        for (const t of list) {
          const title = String(t.title || "").trim();
          const author = String(t.subtitle || "").trim();
          const uriMatch = String(t.uri || "").match(/spotify:track:([a-zA-Z0-9]+)/);
          const url = uriMatch
            ? `https://open.spotify.com/track/${uriMatch[1]}`
            : `https://open.spotify.com/playlist/${playlistId}`;
          if (!title) continue;
          tracks.push({ title, author, url });
        }
      }
    }
  } catch {
    // Ignore embed metadata fetch failure
  }

  return { cover, tracks };
}

async function syncYoutubePlaylistTracks(playlists) {
  if (!Array.isArray(playlists) || playlists.length === 0) return playlists;
  const updated = [];
  for (const pl of playlists) {
    const rawUrl = String(pl && pl.url ? pl.url : "");
    const spMatch = rawUrl.match(/open\.spotify\.com\/playlist\/([a-zA-Z0-9]+)/);
    if (spMatch) {
      const spId = spMatch[1];
      try {
        const { cover, tracks } = await fetchSpotifyPlaylistDetails(spId);
        const nextPl = { ...pl };
        if (cover) nextPl.cover = cover;
        if (tracks.length > 0) {
          nextPl.tracks = tracks;
          console.log(`Synced ${tracks.length} Spotify tracks for "${pl.title || spId}".`);
        }
        updated.push(nextPl);
      } catch {
        updated.push(pl);
      }
      continue;
    }

    const listMatch = rawUrl.match(/(?:youtube\.com|youtu\.be)\/.*[?&]list=([a-zA-Z0-9_-]+)/);
    if (!listMatch) {
      updated.push(pl);
      continue;
    }
    const listId = listMatch[1];
    try {
      let tracks = await fetchYoutubeTracksFromPage(listId);
      if (tracks.length === 0) {
        tracks = await fetchYoutubeTracksFromRss(listId);
      }
      if (tracks.length > 0) {
        updated.push({ ...pl, tracks });
        console.log(`Synced ${tracks.length} YouTube tracks for "${pl.title || listId}".`);
      } else {
        updated.push(pl);
      }
    } catch {
      updated.push(pl);
    }
  }
  return updated;
}

function serializeDataJs(data) {
  return `/**
 * Sonido ホームページ設定ファイル
 * URLやプロフィール、Noteの記事一覧はこのファイルを編集するだけで更新できます。
 * works・notes・films は GitHub Actions (scripts/sync-content.mjs) により自動同期されます。
 */
window.SONIDO_DATA = ${JSON.stringify(data, null, 2)};
`;
}

function inferMovieCategory(title) {
  const t = String(title || "");
  if (/(?:ff14|絶竜詩|絶バハムート|絶アレキ|零式|アルカディア|パンデモニウム|極[一-龥ァ-ヶー]+)/i.test(t)) {
    return "FF14";
  }
  if (/(?:\blol\b|league of legends|scrim)/i.test(t)) return "LoL";
  if (/(?:vrchat|\bvrc\b)/i.test(t)) return "VRChat";
  return "Video";
}

async function fetchYoutubeVideoMeta(videoId) {
  try {
    const res = await fetchWithTimeout(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept-Language": "ja,en;q=0.9",
        Cookie: "CONSENT=YES+cb.20210328-17-p0.en+FX+417",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const titleMatch =
      html.match(/<meta name="title" content="([^"]+)"/) ||
      html.match(/<title>([\s\S]*?) - YouTube<\/title>/);
    const dateMatch =
      html.match(/"publishDate":"(\d{4}-\d{2}-\d{2})/) ||
      html.match(/"uploadDate":"(\d{4}-\d{2}-\d{2})/);
    const title = decodeHtmlEntities(titleMatch ? titleMatch[1].trim() : "");
    const publishedAt = dateMatch ? dateMatch[1].replace(/-/g, ".") : "";
    return { title, publishedAt };
  } catch {
    return null;
  }
}

async function fetchYoutubeChannelVideos(existingMovies = []) {
  const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${YOUTUBE_CHANNEL_ID}`;
  const res = await fetchWithTimeout(rssUrl, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) {
    throw new Error(`YouTube RSS request failed: HTTP ${res.status}`);
  }
  const xml = await res.text();
  const byId = new Map();
  (Array.isArray(existingMovies) ? existingMovies : []).forEach((m) => {
    if (m && m.id) byId.set(m.id, { ...m });
  });

  const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  for (const block of entryMatches) {
    const idMatch = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const pubMatch = block.match(/<published>([^<]+)<\/published>/);
    if (!idMatch) continue;
    const id = idMatch[1].trim();
    const title = decodeHtmlEntities(titleMatch ? titleMatch[1].trim() : "");
    const publishedAt = pubMatch ? formatDateJst(pubMatch[1].trim()) : "";
    const prev = byId.get(id) || {};
    const prevManual = new Set(Array.isArray(prev.manualFields) ? prev.manualFields : []);
    const nextTitle = prevManual.has("title") && prev.title ? prev.title : title || prev.title || id;
    const nextCategory =
      prevManual.has("category") && prev.category
        ? prev.category
        : prev.category || inferMovieCategory(nextTitle);
    const movieRec = {
      id,
      title: nextTitle,
      publishedAt: publishedAt || prev.publishedAt || "",
      category: nextCategory,
      thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${id}`,
    };
    if (prevManual.size > 0) movieRec.manualFields = Array.from(prevManual);
    byId.set(id, movieRec);
  }

  // Also discover older videos beyond the 15-item RSS cap from the channel /videos page
  try {
    const chRes = await fetchWithTimeout(`https://www.youtube.com/@${YOUTUBE_HANDLE}/videos`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept-Language": "ja,en;q=0.9",
        Cookie: "CONSENT=YES+cb.20210328-17-p0.en+FX+417",
      },
    });
    if (chRes.ok) {
      const chHtml = await chRes.text();
      const pageIds = Array.from(
        new Set([...chHtml.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map((m) => m[1]))
      );
      for (const id of pageIds) {
        if (byId.has(id) && byId.get(id).title && byId.get(id).publishedAt) continue;
        const meta = await fetchYoutubeVideoMeta(id);
        const prev = byId.get(id) || {};
        const prevManual = new Set(Array.isArray(prev.manualFields) ? prev.manualFields : []);
        const title =
          prevManual.has("title") && prev.title
            ? prev.title
            : (meta && meta.title) || prev.title || id;
        const publishedAt = (meta && meta.publishedAt) || prev.publishedAt || "";
        const category =
          prevManual.has("category") && prev.category
            ? prev.category
            : prev.category || inferMovieCategory(title);
        const movieRec = {
          id,
          title,
          publishedAt,
          category,
          thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          url: `https://www.youtube.com/watch?v=${id}`,
        };
        if (prevManual.size > 0) movieRec.manualFields = Array.from(prevManual);
        byId.set(id, movieRec);
      }
    }
  } catch {
    // Non-fatal: RSS items are still preserved
  }

  return Array.from(byId.values()).sort((a, b) =>
    (b.publishedAt || "").localeCompare(a.publishedAt || "")
  );
}

async function main() {
  const current = loadCurrentData();
  let nextWorks = current.works || [];
  let nextAllWorks = current.allWorks || [];
  let nextNotes = current.notes || [];
  let nextFilms = current.films || [];
  let failures = 0;

  try {
    const fetchedWorks = await fetchPinnedWorks(nextWorks);
    if (fetchedWorks.length > 0) {
      nextWorks = fetchedWorks;
      console.log(`Synced ${fetchedWorks.length} pinned GitHub repositories.`);
    } else {
      console.warn("No pinned repositories returned; keeping existing works.");
    }
  } catch (err) {
    failures++;
    console.error("Failed to sync GitHub pinned repos:", err.message);
  }

  try {
    const fetchedAllWorks = await fetchAllPublicRepos(nextAllWorks, nextWorks);
    if (fetchedAllWorks.length > 0) {
      nextAllWorks = fetchedAllWorks;
      console.log(`Synced ${fetchedAllWorks.length} public GitHub repositories.`);
    }
  } catch (err) {
    console.error("Failed to sync all public GitHub repos:", err.message);
  }

  try {
    const fetchedNotes = await fetchNoteArticles(nextNotes);
    if (fetchedNotes.length > 0) {
      nextNotes = fetchedNotes;
      console.log(`Synced ${fetchedNotes.length} Note articles.`);
    } else {
      console.warn("No Note articles returned; keeping existing notes.");
    }
  } catch (err) {
    failures++;
    console.error("Failed to sync Note RSS:", err.message);
  }

  try {
    const fetchedFilms = await fetchLetterboxdFilms(nextFilms);
    if (fetchedFilms.length > 0) {
      nextFilms = fetchedFilms;
      console.log(`Synced ${fetchedFilms.length} Letterboxd films.`);
    } else {
      console.warn("No Letterboxd films returned; keeping existing films.");
    }
  } catch (err) {
    failures++;
    console.error("Failed to sync Letterboxd RSS:", err.message);
  }

  if (failures === 3) {
    process.exit(1);
  }

  let nextMovies = Array.isArray(current.movies) ? current.movies : [];
  try {
    const fetchedMovies = await fetchYoutubeChannelVideos(nextMovies);
    if (fetchedMovies.length > 0) {
      nextMovies = fetchedMovies;
      console.log(`Synced ${fetchedMovies.length} YouTube channel videos.`);
    }
  } catch (err) {
    console.warn("Failed to sync YouTube channel RSS:", err.message);
  }

  const nextScreenshots = scanLocalScreenshots(current.screenshots || []);
  const nextPhotos = scanLocalPhotos(current.photos || []);
  const nextArt = scanLocalArt(current.art || []);
  const nextWorlds = scanLocalWorlds(current.worlds || []);
  const nextPlaylists = await syncYoutubePlaylistTracks(current.site.spotifyPlaylists || []);

  const payloadWithoutSyncedAt = {
    site: { ...current.site, spotifyPlaylists: nextPlaylists },
    platforms: current.platforms,
    works: nextWorks,
    allWorks: nextAllWorks,
    notes: nextNotes,
    films: nextFilms,
    movies: nextMovies,
    screenshots: nextScreenshots,
    photos: nextPhotos,
    art: nextArt,
    worlds: nextWorlds,
  };
  delete payloadWithoutSyncedAt.site.syncedAt;

  const currentWithoutSyncedAt = {
    ...current,
    site: { ...current.site },
  };
  delete currentWithoutSyncedAt.site.syncedAt;

  const hasContentChange =
    JSON.stringify(payloadWithoutSyncedAt) !== JSON.stringify(currentWithoutSyncedAt);

  const syncedAt = hasContentChange
    ? formatDateJst(new Date().toISOString())
    : current.site.syncedAt || formatDateJst(new Date().toISOString());

  const updated = {
    site: {
      ...current.site,
      spotifyPlaylists: nextPlaylists,
      syncedAt,
    },
    platforms: current.platforms,
    works: nextWorks,
    allWorks: nextAllWorks,
    notes: nextNotes,
    films: nextFilms,
    movies: nextMovies,
    screenshots: nextScreenshots,
    photos: nextPhotos,
    art: nextArt,
    worlds: nextWorlds,
  };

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

function writeFeedIfChanged(data) {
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

function writeSitemapIfChanged(data) {
  const sitemapPath = path.join(ROOT_DIR, "sitemap.xml");
  const nextXml = generateSitemapXml(data);
  const prevXml = fs.existsSync(sitemapPath) ? fs.readFileSync(sitemapPath, "utf8") : "";
  if (nextXml !== prevXml) {
    fs.writeFileSync(sitemapPath, nextXml, "utf8");
    console.log("Updated sitemap.xml successfully.");
  }
}

function writeSwVersionIfChanged() {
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

  const nextContent = serializeDataJs(updated);
  const prevContent = fs.readFileSync(DATA_PATH, "utf8");

  writeFeedIfChanged(updated);
  writeSitemapIfChanged(updated);
  writeSwVersionIfChanged();

  if (nextContent === prevContent) {
    console.log("No changes detected in data.js.");
    return;
  }

  fs.writeFileSync(DATA_PATH, nextContent, "utf8");
  console.log("Updated data.js successfully.");
}

main();
