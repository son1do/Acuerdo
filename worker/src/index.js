/**
 * Cloudflare Worker: Contact Form -> Discord Webhook Proxy
 *
 * Keeps DISCORD_WEBHOOK_URL in Cloudflare Worker Secrets (never exposed to browser).
 * Set secret with:
 *   npx wrangler secret put DISCORD_WEBHOOK_URL
 */

const MAX_BODY_BYTES = 8 * 1024;
const MAX_NAME_LEN = 80;
const MAX_CONTACT_LEN = 120;
const MAX_CATEGORY_LEN = 40;
const CATEGORY_COLORS = {
  "ご感想・メッセージ": 0xf5ebd2,
  "制作・開発の相談": 0x7aa7ff,
  "ゲーム": 0x8be9b8,
  "ゲーム・VRChat": 0x8be9b8,
  "その他": 0xa0a0ad,
};
const MAX_MESSAGE_LEN = 1500;
const RATE_LIMIT_SECONDS = 10;

function parseAllowedOrigins(env) {
  const raw = String(env.ALLOWED_ORIGINS || "https://son1do.github.io");
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function buildCorsHeaders(origin, allowedOrigins) {
  const headers = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowedOrigins.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(body, status, corsHeaders, requestId = "") {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(requestId ? { "X-Request-Id": requestId } : {}),
      ...corsHeaders,
    },
  });
}

function sanitizeField(value, maxLength) {
  return String(value || "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, maxLength);
}

export default {
  async fetch(request, env) {
    const requestId = crypto.randomUUID();
    const origin = request.headers.get("Origin") || "";
    const allowedOrigins = parseAllowedOrigins(env);
    const corsHeaders = {
      ...buildCorsHeaders(origin, allowedOrigins),
      "X-Request-Id": requestId,
    };

    if (request.method === "GET" && new URL(request.url).pathname === "/health") {
      return jsonResponse(
        {
          ok: true,
          service: "sonido-contact-webhook",
          turnstileEnabled: Boolean((env.TURNSTILE_SECRET || "").trim()),
        },
        200,
        { "Cache-Control": "no-store" }
      );
    }

    if (request.method === "OPTIONS") {
      if (origin && !allowedOrigins.includes(origin)) {
        return jsonResponse({ ok: false, error: "Origin not allowed." }, 403, corsHeaders);
      }
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return jsonResponse({ ok: false, error: "Method not allowed." }, 405, corsHeaders);
    }

    if (!origin || !allowedOrigins.includes(origin)) {
      console.log(
        JSON.stringify({ level: "warn", event: "origin_blocked", requestId, origin: origin || "(empty)" })
      );
      return jsonResponse({ ok: false, error: "Origin not allowed." }, 403, corsHeaders);
    }

    // Lightweight per-IP cooldown using Cloudflare Cache API
    const clientIp = request.headers.get("CF-Connecting-IP") || "";
    let rateCacheKey = null;
    if (clientIp && typeof caches !== "undefined" && caches.default) {
      rateCacheKey = new Request(
        `https://rate-limit.internal/contact/${encodeURIComponent(clientIp)}`
      );
      const cached = await caches.default.match(rateCacheKey);
      if (cached) {
        console.log(
          JSON.stringify({ level: "warn", event: "rate_limited", requestId })
        );
        return jsonResponse(
          { ok: false, error: "連続送信を防ぐため、少し時間をおいてから再度お試しください。" },
          429,
          { ...corsHeaders, "Retry-After": String(RATE_LIMIT_SECONDS) }
        );
      }
    }

    const webhookUrl = String(env.DISCORD_WEBHOOK_URL || "").trim();
    if (!webhookUrl) {
      console.error(
        JSON.stringify({ level: "error", event: "missing_webhook_secret", requestId })
      );
      return jsonResponse(
        { ok: false, error: "Contact endpoint is not configured yet." },
        503,
        corsHeaders
      );
    }

    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: "Payload too large." }, 413, corsHeaders);
    }

    let rawText = "";
    try {
      rawText = await request.text();
    } catch {
      return jsonResponse({ ok: false, error: "Failed to read request body." }, 400, corsHeaders);
    }

    if (new TextEncoder().encode(rawText).length > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: "Payload too large." }, 413, corsHeaders);
    }

    let payload;
    try {
      payload = JSON.parse(rawText);
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON payload." }, 400, corsHeaders);
    }

    // Honeypot check: silently accept bot submissions without forwarding to Discord
    if (payload && typeof payload.website === "string" && payload.website.trim().length > 0) {
      console.log(
        JSON.stringify({ level: "info", event: "honeypot_triggered", requestId })
      );
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }

    // Optional Cloudflare Turnstile verification (active whenever TURNSTILE_SECRET is configured)
    const turnstileSecret = (env.TURNSTILE_SECRET || "").trim();
    if (turnstileSecret) {
      const token =
        typeof payload?.turnstileToken === "string"
          ? payload.turnstileToken
          : typeof payload?.["cf-turnstile-response"] === "string"
            ? payload["cf-turnstile-response"]
            : "";
      const expectedHostnames = new Set(
        (env.TURNSTILE_HOSTNAMES || "son1do.github.io")
          .split(",")
          .map((h) => h.trim())
          .filter(Boolean)
      );
      if (token.length === 0 || token.length > 2048 || expectedHostnames.size === 0) {
        return jsonResponse(
          { ok: false, error: "認証トークンを確認できませんでした。もう一度お試しください。" },
          403,
          corsHeaders
        );
      }
      let verifyResult;
      try {
        const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          signal: AbortSignal.timeout(10000),
          body: new URLSearchParams({
            secret: turnstileSecret,
            response: token,
            ...(clientIp ? { remoteip: clientIp } : {}),
          }),
        });
        if (!verifyRes.ok) throw new Error(`siteverify ${verifyRes.status}`);
        verifyResult = await verifyRes.json();
      } catch (err) {
        console.log(
          JSON.stringify({ level: "warn", event: "turnstile_verify_error", requestId, message: String(err) })
        );
        return jsonResponse(
          { ok: false, error: "ボット認証に失敗しました。時間をおいて再度お試しください。" },
          403,
          corsHeaders
        );
      }
      if (
        !verifyResult?.success ||
        verifyResult.action !== "contact" ||
        !expectedHostnames.has(verifyResult.hostname)
      ) {
        console.log(
          JSON.stringify({
            level: "warn",
            event: "turnstile_rejected",
            requestId,
            hostname: verifyResult?.hostname || "",
            action: verifyResult?.action || "",
          })
        );
        return jsonResponse(
          { ok: false, error: "ボット認証に失敗しました。ページを再読み込みしてお試しください。" },
          403,
          corsHeaders
        );
      }
    }

    const category = sanitizeField(payload?.category, MAX_CATEGORY_LEN) || "ご感想・メッセージ";
    const name = sanitizeField(payload?.name, MAX_NAME_LEN);
    const contact = sanitizeField(payload?.contact, MAX_CONTACT_LEN);
    const message = sanitizeField(payload?.message, MAX_MESSAGE_LEN);

    if (!name || !message) {
      return jsonResponse(
        { ok: false, error: "お名前とメッセージを入力してください。" },
        400,
        corsHeaders
      );
    }

    const embedColor = CATEGORY_COLORS[category] || 0xf5ebd2;
    const fields = [
      { name: "カテゴリ", value: category, inline: true },
      { name: "お名前", value: name, inline: true },
      { name: "返信先", value: contact || "（未記入）", inline: true },
    ];

    const discordPayload = {
      username: "Sonido/Acuerdo Contact",
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: `[${category}] 新しいメッセージが届きました`,
          color: embedColor,
          fields,
          description: message,
          footer: { text: `Sonido/Acuerdo · ${requestId.slice(0, 8)}` },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    try {
      const discordRes = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(discordPayload),
      });

      if (!discordRes.ok) {
        console.error(
          JSON.stringify({
            level: "error",
            event: "discord_webhook_failed",
            requestId,
            status: discordRes.status,
          })
        );
        return jsonResponse(
          { ok: false, error: "送信に失敗しました。時間をおいて再度お試しください。" },
          502,
          corsHeaders
        );
      }

      if (rateCacheKey && typeof caches !== "undefined" && caches.default) {
        await caches.default.put(
          rateCacheKey,
          new Response("1", {
            headers: { "Cache-Control": `public, max-age=${RATE_LIMIT_SECONDS}` },
          })
        );
      }

      console.log(
        JSON.stringify({
          level: "info",
          event: "contact_forwarded",
          requestId,
          messageLength: message.length,
        })
      );
      return jsonResponse({ ok: true }, 200, corsHeaders);
    } catch (err) {
      console.error(
        JSON.stringify({
          level: "error",
          event: "discord_fetch_exception",
          requestId,
          message: err instanceof Error ? err.message : String(err),
        })
      );
      return jsonResponse(
        { ok: false, error: "通信エラーが発生しました。時間をおいて再度お試しください。" },
        502,
        corsHeaders
      );
    }
  },
};
