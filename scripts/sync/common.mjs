import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

export const ROOT_DIR = process.cwd();
export const DATA_PATH = path.join(ROOT_DIR, "data.js");

export const GITHUB_USER = process.env.GITHUB_USER || "son1do";
export const NOTE_ID = process.env.NOTE_ID || "sonido3";
export const LETTERBOXD_USER = process.env.LETTERBOXD_USER || "Sonido3";
export const YOUTUBE_CHANNEL_ID = process.env.YOUTUBE_CHANNEL_ID || "UCO-IT09I8v0uWT8fhXIvDpw";
export const YOUTUBE_HANDLE = process.env.YOUTUBE_HANDLE || "sonido333";
export const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";

export const USER_AGENT = "Acuerdo-Sync/1.0";
export const FETCH_TIMEOUT_MS = 15000;

export function fetchWithTimeout(url, options = {}) {
  return fetch(url, {
    ...options,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
}

export function loadCurrentData() {
  const source = fs.readFileSync(DATA_PATH, "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(source, sandbox);
  if (!sandbox.window.SONIDO_DATA) {
    throw new Error("Failed to read window.SONIDO_DATA from data.js");
  }
  return sandbox.window.SONIDO_DATA;
}

export function decodeHtmlEntities(text) {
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

export function stripTags(html) {
  return decodeHtmlEntities(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatDateJst(pubDate) {
  const d = new Date(pubDate);
  if (Number.isNaN(d.getTime())) return "";
  const jst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const yyyy = jst.getUTCFullYear();
  const mm = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(jst.getUTCDate()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd}`;
}

export function summarizeText(rawText, fallbackTitle) {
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

export function formatStarRating(numericRating) {
  const num = Number(numericRating);
  if (!Number.isFinite(num) || num <= 0) return "";
  const full = Math.floor(num);
  const half = num - full >= 0.5 ? "½" : "";
  return "★".repeat(full) + half;
}

export function serializeDataJs(data) {
  return `/**
 * Sonido ホームページ設定ファイル
 * URLやプロフィール、Noteの記事一覧はこのファイルを編集するだけで更新できます。
 * works・notes・films は GitHub Actions (scripts/sync-content.mjs) により自動同期されます。
 */
window.SONIDO_DATA = ${JSON.stringify(data, null, 2)};
`;
}
