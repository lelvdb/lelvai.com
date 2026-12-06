/**
 * lyra-api — Cloudflare Worker (module syntax, zero dependencies).
 *
 * Serves the Lyra homepage content out of a KV binding so the site can be
 * updated through the API instead of re-shipping code.
 *
 * KV binding: LYRA_CONTENT (Workers KV namespace)
 * KV key:     "site-content"  (one JSON document, see workers/seed-content.json)
 *
 * Endpoints:
 *   GET /               -> {"ok":true,"service":"lyra-api"}
 *   GET /api/content    -> whole site-content JSON document
 *   GET /api/subdomains -> groups array only
 *   anything else       -> 404 JSON
 *   KV empty / missing  -> 503 JSON {"error":"content not seeded yet"}
 *
 * GET responses allow cross-origin reads (Access-Control-Allow-Origin: *),
 * so the static site on lelvai.com can fetch this Worker on workers.dev.
 * Content responses are JSON with a short public cache (60s).
 *
 * NOTE: content lives ONLY in KV. Nothing is hard-coded in this Worker.
 * To update the site, PUT new JSON into KV key "site-content"
 * (dashboard: Workers & Pages -> KV -> LYRA_CONTENT, or `wrangler kv key put`).
 * No redeploy of the Worker or the site is needed.
 */

const CONTENT_KEY = "site-content";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(body, status, cacheControl) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl || "no-store",
      ...CORS_HEADERS,
    },
  });
}

async function loadContent(env) {
  const raw = await env.LYRA_CONTENT.get(CONTENT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Preflight for cross-origin GETs from the static site.
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...CORS_HEADERS } });
    }

    if (request.method !== "GET") {
      return json({ error: "method not allowed" }, 405);
    }

    if (url.pathname === "/") {
      return json({ ok: true, service: "lyra-api" }, 200);
    }

    if (url.pathname === "/api/content" || url.pathname === "/api/subdomains") {
      const content = await loadContent(env);
      if (!content) {
        return json({ error: "content not seeded yet" }, 503);
      }
      if (url.pathname === "/api/content") {
        return json(content, 200, "public, max-age=60");
      }
      if (!Array.isArray(content.groups)) {
        return json({ error: "content not seeded yet" }, 503);
      }
      return json(content.groups, 200, "public, max-age=60");
    }

    return json({ error: "not found" }, 404);
  },
};
