// A browser Origin is the site that opened this request. Only this app origin is
// allowed by default; set ALLOWED_ORIGIN in Worker settings when the site changes.
const DEFAULT_APP_ORIGIN = "https://marciunicorn86.github.io";
// This external catalog accepts a UPC and returns possible product information.
const UPC_LOOKUP_URL = "https://api.upcitemdb.com/prod/trial/lookup";

// Return JSON plus CORS headers. CORS is the browser rule that lets the configured
// app origin read this Worker's response; other websites should not be allowed.
function jsonResponse(body, status, origin) {
  const headers = {"content-type": "application/json; charset=utf-8"};
  if (origin) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-methods"] = "GET, OPTIONS";
    headers["access-control-allow-headers"] = "Accept, Content-Type";
    headers["access-control-max-age"] = "86400";
    headers["vary"] = "Origin";
  }
  return new Response(JSON.stringify(body), {status, headers});
}

export default {
  // Cloudflare calls fetch for each request. Handle the health check, browser
  // preflight, and UPC lookup here, then return only candidates for the app to show.
  async fetch(request, env) {
    const requestUrl = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || DEFAULT_APP_ORIGIN;

    if (origin && origin !== allowedOrigin) {
      return jsonResponse({error: "Origin not allowed."}, 403, "");
    }
    if (request.method === "OPTIONS") {
      return new Response(null, {status: 204, headers: {
        "access-control-allow-origin": origin || allowedOrigin,
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-allow-headers": "Accept, Content-Type",
        "access-control-max-age": "86400",
        "vary": "Origin"
      }});
    }
    if (requestUrl.pathname === "/health" && request.method === "GET") {
      return jsonResponse({ok: true}, 200, origin || allowedOrigin);
    }
    if (requestUrl.pathname !== "/lookup" || request.method !== "GET") {
      return jsonResponse({error: "Use GET /lookup?upc=..."}, 404, origin || allowedOrigin);
    }

    const upc = requestUrl.searchParams.get("upc") || "";
    if (!/^\d{8,14}$/.test(upc)) {
      return jsonResponse({error: "UPC/EAN must contain 8 to 14 digits."}, 400, origin || allowedOrigin);
    }

    try {
      const upstreamUrl = new URL(UPC_LOOKUP_URL);
      upstreamUrl.searchParams.set("upc", upc);
      const upstream = await fetch(upstreamUrl, {
        headers: {accept: "application/json"},
        signal: AbortSignal.timeout(8000)
      });
      if (upstream.status === 404) {
        return jsonResponse({items: [], source: "UPCitemdb"}, 200, origin || allowedOrigin);
      }
      if (!upstream.ok) {
        return jsonResponse({error: "The product catalog is temporarily unavailable."}, 502, origin || allowedOrigin);
      }

      const data = await upstream.json();
      const items = (Array.isArray(data.items) ? data.items : []).slice(0, 5).map((item) => ({
        title: String(item.title || "").slice(0, 240),
        brand: String(item.brand || "").slice(0, 80),
        size: String(item.size || "").slice(0, 80),
        description: String(item.description || "").slice(0, 400)
      })).filter((item) => item.title);
      return jsonResponse({items, source: "UPCitemdb", confirmAgainstPackage: true}, 200, origin || allowedOrigin);
    } catch (error) {
      return jsonResponse({error: "The product catalog is temporarily unavailable."}, 502, origin || allowedOrigin);
    }
  }
};
