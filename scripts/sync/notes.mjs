import {
  NOTE_ID,
  USER_AGENT,
  fetchWithTimeout,
  decodeHtmlEntities,
  stripTags,
  formatDateJst,
  summarizeText,
} from "./common.mjs";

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

export async function fetchNoteArticles(existingNotes = []) {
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
