import fs from "node:fs";
import path from "node:path";
import {
  ROOT_DIR,
  LETTERBOXD_USER,
  USER_AGENT,
  fetchWithTimeout,
  decodeHtmlEntities,
  stripTags,
  formatDateJst,
  summarizeText,
  formatStarRating,
} from "./common.mjs";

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

export async function fetchLetterboxdFilms(existingFilms = []) {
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
