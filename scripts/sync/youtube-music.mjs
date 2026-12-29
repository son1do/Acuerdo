import {
  YOUTUBE_CHANNEL_ID,
  YOUTUBE_HANDLE,
  USER_AGENT,
  fetchWithTimeout,
  decodeHtmlEntities,
  formatDateJst,
} from "./common.mjs";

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

export async function syncYoutubePlaylistTracks(playlists) {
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

export async function fetchYoutubeChannelVideos(existingMovies = []) {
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
