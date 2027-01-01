import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "assets", "ogp");

function findBrowser() {
  const envBin = process.env.CHROME_PATH || process.env.CHROMIUM_PATH;
  if (envBin && fs.existsSync(envBin)) return envBin;
  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        ]
      : process.platform === "darwin"
        ? [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
          ]
        : [
            "/usr/bin/google-chrome",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
          ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function loadSiteData() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data.js"), "utf8"), sandbox);
  return sandbox.window.SONIDO_DATA || {};
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildCardHtml({ title, subtitle, eyebrow, metric, accent, iconSvg, urlPath }) {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Noto+Sans+JP:wght@400;500;600&family=Playfair+Display:ital,wght@0,500;0,600;1,500&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #08080a;
    color: #ffffff;
    font-family: "Geist", "Noto Sans JP", sans-serif;
  }
  .stage {
    position: relative;
    width: 1200px;
    height: 630px;
    padding: 58px 72px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background:
      radial-gradient(680px 440px at 84% 26%, ${accent}2b 0%, transparent 72%),
      radial-gradient(560px 380px at 14% 88%, rgba(245, 235, 210, 0.08) 0%, transparent 70%),
      #08080a;
  }
  .dot-grid {
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(255, 255, 255, 0.14) 1px, transparent 1px);
    background-size: 28px 28px;
    opacity: 0.28;
    mask-image: radial-gradient(ellipse 85% 80% at 74% 38%, black 15%, transparent 78%);
    -webkit-mask-image: radial-gradient(ellipse 85% 80% at 74% 38%, black 15%, transparent 78%);
    pointer-events: none;
  }
  .ring {
    position: absolute;
    right: -110px;
    top: 50%;
    transform: translateY(-50%);
    width: 540px;
    height: 540px;
    border-radius: 50%;
    border: 1px solid rgba(245, 235, 210, 0.12);
    box-shadow:
      0 0 0 56px rgba(255, 255, 255, 0.02),
      inset 0 0 90px ${accent}1f;
    pointer-events: none;
  }
  .frame {
    position: absolute;
    inset: 24px;
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 22px;
    pointer-events: none;
  }
  .top {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 14px;
    font-family: "Playfair Display", Georgia, serif;
    font-size: 24px;
    font-weight: 600;
    letter-spacing: 0.01em;
    color: #ffffff;
  }
  .brand-dim {
    color: rgba(255, 255, 255, 0.48);
    font-weight: 500;
  }
  .brand-mark {
    width: 34px;
    height: 34px;
    display: grid;
    place-items: center;
  }
  .brand-mark svg {
    width: 32px;
    height: 32px;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    border-radius: 999px;
    border: 1px solid rgba(245, 235, 210, 0.22);
    background: rgba(16, 16, 19, 0.72);
    color: #f5ebd2;
    font-size: 13px;
    font-weight: 500;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .pill-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${accent};
    box-shadow: 0 0 12px ${accent};
  }
  .center {
    position: relative;
    z-index: 2;
    max-width: 820px;
  }
  .eyebrow {
    font-size: 14px;
    letter-spacing: 0.28em;
    text-transform: uppercase;
    color: #f5ebd2;
    opacity: 0.82;
    margin-bottom: 18px;
  }
  .title {
    font-family: "Playfair Display", Georgia, serif;
    font-size: 86px;
    font-weight: 600;
    line-height: 1.04;
    letter-spacing: -0.02em;
    color: #ffffff;
    text-shadow: 0 10px 36px rgba(0, 0, 0, 0.55);
  }
  .subtitle {
    margin-top: 22px;
    font-size: 22px;
    line-height: 1.55;
    color: rgba(255, 255, 255, 0.72);
    max-width: 760px;
  }
  .bottom {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 22px;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
  }
  .url {
    font-size: 16px;
    letter-spacing: 0.04em;
    color: rgba(255, 255, 255, 0.5);
  }
  .tagline {
    font-family: "Playfair Display", Georgia, serif;
    font-style: italic;
    font-size: 18px;
    color: rgba(245, 235, 210, 0.72);
  }
</style>
</head>
<body>
  <div class="stage">
    <div class="dot-grid"></div>
    <div class="ring"></div>
    <div class="frame"></div>
    <div class="top">
      <div class="brand">
        <span class="brand-mark">${iconSvg}</span>
        <span>Sonido<span class="brand-dim">/Acuerdo</span></span>
      </div>
      <div class="pill"><span class="pill-dot"></span><span>${escapeHtml(metric)}</span></div>
    </div>
    <div class="center">
      <div class="eyebrow">${escapeHtml(eyebrow)}</div>
      <h1 class="title">${escapeHtml(title)}</h1>
      <p class="subtitle">${escapeHtml(subtitle)}</p>
    </div>
    <div class="bottom">
      <span class="url">son1do.github.io/Acuerdo/${escapeHtml(urlPath)}</span>
      <span class="tagline">Small artifacts of a wandering mind.</span>
    </div>
  </div>
</body>
</html>`;
}

function main() {
  const browser = findBrowser();
  if (!browser) {
    console.error("No Chromium/Chrome/Edge executable found. Set CHROME_PATH and retry.");
    process.exit(1);
  }

  const data = loadSiteData();
  const iconSvg = fs.readFileSync(path.join(ROOT, "assets", "icon-mark.svg"), "utf8");
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const mediaCount =
    (data.screenshots || []).length +
    (data.photos || []).length +
    (data.art || []).length;
  const trackCount = (data.site?.spotifyPlaylists || []).reduce(
    (sum, p) => sum + ((p.tracks || []).length),
    0
  );

  const specs = [
    {
      slug: "works",
      title: "Works",
      eyebrow: "Repositories · Code Archive",
      subtitle: "GitHub で公開している個人開発ツール・アプリ・実験プロジェクトの一覧。",
      metric: `${(data.allWorks || []).length} Repositories`,
      accent: "#8be9b8",
      urlPath: "works.html",
    },
    {
      slug: "notes",
      title: "Note",
      eyebrow: "Essays · Dev Logs",
      subtitle: "Note に投稿した開発記録・ツール紹介・日々のメモをタグと全文検索で辿る。",
      metric: `${(data.notes || []).length} Articles`,
      accent: "#f5ebd2",
      urlPath: "notes.html",
    },
    {
      slug: "films",
      title: "Films",
      eyebrow: "Letterboxd · Cinema Log",
      subtitle: "視聴した映画の評価分布・レビュー・ファンスタック Deck で振り返る記録。",
      metric: `${(data.films || []).length} Films`,
      accent: "#fb923c",
      urlPath: "films.html",
    },
    {
      slug: "music",
      title: "Music",
      eyebrow: "Spotify · YouTube Playlists",
      subtitle: "作業中や深夜によく聴いているお気に入りのプレイリストと楽曲コレクション。",
      metric: `${trackCount} Tracks`,
      accent: "#a5b4fc",
      urlPath: "music.html",
    },
    {
      slug: "movie",
      title: "Movie",
      eyebrow: "YouTube · @sonido333",
      subtitle: "YouTube に投稿している FF14 クリア記録やゲームプレイ動画のシアターアーカイブ。",
      metric: `${(data.movies || []).length} Videos`,
      accent: "#f87171",
      urlPath: "movie.html",
    },
    {
      slug: "gallery",
      title: "Gallery",
      eyebrow: "FF14 · VRChat · Art",
      subtitle: "ゲームのスクリーンショットやイラストをグリッドと 3D カルーセルで鑑賞。",
      metric: `${mediaCount} Captures`,
      accent: "#7dd3fc",
      urlPath: "gallery.html",
    },
    {
      slug: "world",
      title: "World",
      eyebrow: "Liquid Glass Ring · VRChat",
      subtitle: "リキッドガラスのリングで VRChat ワールドの情景を巡るインタラクティブ空間。",
      metric: `${(data.worlds || []).length} Scenes`,
      accent: "#d8b4fe",
      urlPath: "world.html",
    },
    {
      slug: "links",
      title: "Links",
      eyebrow: "Accounts · Profiles",
      subtitle: "X・GitHub・Note・Bluesky・YouTube・Twitch・Letterboxd・VRChat の導線集。",
      metric: `${(data.platforms || []).length} Platforms`,
      accent: "#f5ebd2",
      urlPath: "links.html",
    },
    {
      slug: "about",
      title: "About",
      eyebrow: "Profile · FF14 · VRChat",
      subtitle: "プロフィール・Favorites・使用環境、FinalFantasy XIV・VRChat アバター紹介のまとめ。",
      metric: (() => {
        try {
          const aboutHtml = fs.readFileSync(path.join(ROOT, "about.html"), "utf8");
          const count = (aboutHtml.match(/data-vrchat-avatar-idx="\d+"/g) || []).length;
          return count > 0 ? `3 Tabs · ${count} Portraits` : "3 Tabs · Profile";
        } catch {
          return "3 Tabs · Profile";
        }
      })(),
      accent: "#e5d6b8",
      urlPath: "about.html",
    },
    {
      slug: "contact",
      title: "Contact",
      eyebrow: "Message · Orbital Rhythm",
      subtitle: "感想・制作のご相談・ひとことメッセージの送信フォームとミニゲーム。",
      metric: "Direct Message",
      accent: "#f5ebd2",
      urlPath: "contact.html",
    },
  ];

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sonido-ogp-"));
  try {
    for (const spec of specs) {
      const htmlPath = path.join(tmpDir, `${spec.slug}.html`);
      const outPath = path.join(OUT_DIR, `${spec.slug}.png`);
      fs.writeFileSync(htmlPath, buildCardHtml({ ...spec, iconSvg }), "utf8");

      const fileUrl = `file:///${htmlPath.replace(/\\/g, "/")}`;
      execFileSync(
        browser,
        [
          "--headless=new",
          "--disable-gpu",
          "--hide-scrollbars",
          "--force-device-scale-factor=1",
          "--window-size=1200,630",
          `--screenshot=${outPath}`,
          fileUrl,
        ],
        { stdio: "pipe", timeout: 30000 }
      );
      const stat = fs.statSync(outPath);
      console.log(`Generated assets/ogp/${spec.slug}.png (${Math.round(stat.size / 1024)} KB)`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
