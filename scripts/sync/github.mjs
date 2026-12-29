import {
  GITHUB_USER,
  GITHUB_TOKEN,
  USER_AGENT,
  fetchWithTimeout,
  decodeHtmlEntities,
  stripTags,
  formatDateJst,
  summarizeText,
} from "./common.mjs";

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

export async function fetchAllPublicRepos(existingAllWorks, pinnedWorks) {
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

export async function fetchPinnedWorks(existingWorks) {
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
