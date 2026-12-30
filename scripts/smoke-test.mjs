import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const PAGES = [
  "index.html",
  "works.html",
  "notes.html",
  "films.html",
  "music.html",
  "movie.html",
  "gallery.html",
  "world.html",
  "links.html",
  "about.html",
  "contact.html",
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
};

function findBrowser() {
  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        ]
      : [
          "/usr/bin/google-chrome",
          "/usr/bin/google-chrome-stable",
          "/usr/bin/chromium",
          "/usr/bin/chromium-browser",
        ];
  return candidates.find((p) => fs.existsSync(p)) || "";
}

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent(new URL(req.url || "/", "http://127.0.0.1").pathname);
      const safe = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
      let filePath = path.join(ROOT, safe === "/" || safe === "\\" ? "index.html" : safe);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function launchChrome(browserPath) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      browserPath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--remote-debugging-port=0",
        "about:blank",
      ],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    let stderr = "";
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error(`Timed out waiting for DevTools WebSocket. stderr=${stderr}`));
    }, 15000);
    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve({ proc, wsUrl: m[1] });
      }
    });
    proc.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || "CDP error"));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params || {});
      }
    });
  }
  send(method, params = {}, sessionId = undefined) {
    const id = ++this.id;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
}

async function main() {
  const browser = findBrowser();
  if (!browser) {
    console.error("No Chrome/Chromium/Edge executable found for smoke test.");
    process.exit(1);
  }

  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const { proc, wsUrl } = await launchChrome(browser);

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  const cdp = new CdpClient(ws);
  const failures = [];

  try {
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);
    await cdp.send("Network.enable", {}, sessionId);

    let currentErrors = [];
    cdp.on("Runtime.exceptionThrown", (p) => {
      currentErrors.push(`JS exception: ${p.exceptionDetails?.text || "unknown"}`);
    });
    cdp.on("Runtime.consoleAPICalled", (p) => {
      if (p.type === "error") {
        const text = (p.args || []).map((a) => a.value ?? a.description ?? "").join(" ");
        currentErrors.push(`console.error: ${text}`);
      }
    });
    cdp.on("Network.responseReceived", (p) => {
      const url = p.response?.url || "";
      const status = p.response?.status || 0;
      if (url.startsWith(baseUrl) && status >= 400) {
        currentErrors.push(`HTTP ${status}: ${url}`);
      }
    });

    const viewports = [
      { label: "desktop", width: 1440, height: 900, mobile: false },
      { label: "mobile", width: 390, height: 844, mobile: true },
    ];

    for (const vp of viewports) {
      await cdp.send(
        "Emulation.setDeviceMetricsOverride",
        { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile },
        sessionId
      );
      for (const page of PAGES) {
        currentErrors = [];
        await cdp.send("Page.navigate", { url: `${baseUrl}/${page}` }, sessionId);
        await new Promise((r) => setTimeout(r, 450));

        const evalRes = await cdp.send(
          "Runtime.evaluate",
          {
            expression: `JSON.stringify({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })`,
            returnByValue: true,
          },
          sessionId
        );
        const dims = JSON.parse(evalRes.result?.value || '{"sw":0,"iw":0}');
        if (dims.sw > dims.iw + 2) {
          currentErrors.push(`Horizontal overflow: scrollWidth=${dims.sw} > innerWidth=${dims.iw}`);
        }
        if (currentErrors.length > 0) {
          failures.push(`[${vp.label}] ${page}: ${currentErrors.join(" | ")}`);
        }
      }
    }
  } finally {
    ws.close();
    proc.kill();
    server.close();
  }

  if (failures.length > 0) {
    console.error("Smoke test FAILED:");
    failures.forEach((f) => console.error(`  - ${f}`));
    process.exit(1);
  }
  console.log(`Smoke test passed: ${PAGES.length} pages x 2 viewports (0 console errors, 0 404s, 0 horizontal overflow).`);
}

main().catch((err) => {
  console.error("Smoke test error:", err);
  process.exit(1);
});
