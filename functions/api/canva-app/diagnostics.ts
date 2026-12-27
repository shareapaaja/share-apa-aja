import type { CanvaAppEnv } from "../../lib/canva-app-auth";

function normalizeCanvaOrigin(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    if (!url.hostname.endsWith(".canva-apps.com")) return null;
    return url.origin.toLowerCase();
  } catch {
    return null;
  }
}

export const onRequestGet: PagesFunction<CanvaAppEnv> = async ({ request, env }) => {
  const origin = normalizeCanvaOrigin(request.headers.get("Origin"));
  const appId = env.CANVA_APP_ID?.trim() || "";
  const expectedOrigin = appId ? `https://app-${appId.toLowerCase()}.canva-apps.com` : null;
  const originMatches = Boolean(origin && expectedOrigin && origin === expectedOrigin);
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });

  // Diagnostic endpoint deliberately accepts only HTTPS Canva app origins.
  // It uses a simple GET (no Authorization header) so the browser can report
  // CORS reachability separately from authenticated POST preflight.
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }

  return new Response(JSON.stringify({
    endpointReachable: true,
    appIdConfigured: Boolean(appId),
    imageStoreConfigured: Boolean(env.CANVA_APP_IMAGES),
    requestOriginRecognizedAsCanva: Boolean(origin),
    originMatchesConfiguredApp: originMatches,
    expectedOrigin,
    observedOrigin: origin,
    nextCheck: !appId
      ? "Set CANVA_APP_ID in Cloudflare Pages Preview."
      : !origin
        ? "The request Origin is missing or is not a valid HTTPS Canva app origin."
        : !originMatches
          ? "The Canva app origin does not match the Preview CANVA_APP_ID."
          : "Basic reachability and origin match passed; test authenticated token and POST preflight next.",
  }), { status: 200, headers });
};
