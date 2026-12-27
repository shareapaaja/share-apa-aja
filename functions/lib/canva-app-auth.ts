export interface CanvaAppEnv {
  CANVA_APP_ID?: string;
  CANVA_APP_IMAGES?: KVNamespace;
}

export interface CanvaAppUser {
  userId: string;
  brandId: string;
}

type JwkSet = { keys?: Array<JsonWebKey & { kid?: string }> };
type CachedKeys = { expiresAt: number; keys: Array<JsonWebKey & { kid?: string }> };
const jwksCache = new Map<string, CachedKeys>();

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeJsonPart<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value))) as T;
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+([A-Za-z0-9._~-]+)$/i.exec(header);
  return match?.[1] || null;
}

async function getCanvaJwk(appId: string, kid: string): Promise<JsonWebKey> {
  const cached = jwksCache.get(appId);
  let keys = cached && cached.expiresAt > Date.now() ? cached.keys : null;
  if (!keys) {
    const response = await fetch(`https://api.canva.com/rest/v1/apps/${encodeURIComponent(appId)}/jwks`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error("Kunci verifikasi Canva tidak dapat diambil.");
    const payload = await response.json() as JwkSet;
    if (!Array.isArray(payload.keys) || payload.keys.length === 0) {
      throw new Error("Canva tidak mengembalikan kunci verifikasi yang valid.");
    }
    keys = payload.keys;
    jwksCache.set(appId, { keys, expiresAt: Date.now() + 60 * 60 * 1000 });
  }
  const key = keys.find((item) => item.kid === kid);
  if (!key) {
    jwksCache.delete(appId);
    throw new Error("Kunci token Canva tidak dikenali. Muat ulang panel dan coba lagi.");
  }
  return key;
}

export async function verifyCanvaAppUser(request: Request, env: CanvaAppEnv): Promise<CanvaAppUser | null> {
  const appId = env.CANVA_APP_ID?.trim();
  const token = bearerToken(request);
  if (!appId || !token) return null;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const header = decodeJsonPart<{ alg?: string; kid?: string }>(parts[0]);
    const claims = decodeJsonPart<{ aud?: string | string[]; exp?: number; nbf?: number; userId?: string; brandId?: string }>(parts[1]);
    if (header.alg !== "RS256" || !header.kid) return null;

    const audienceValid = claims.aud === appId || (Array.isArray(claims.aud) && claims.aud.includes(appId));
    const now = Math.floor(Date.now() / 1000);
    if (!audienceValid || !Number.isFinite(claims.exp) || (claims.exp || 0) <= now ||
      (typeof claims.nbf === "number" && claims.nbf > now + 30) ||
      typeof claims.userId !== "string" || !claims.userId ||
      typeof claims.brandId !== "string" || !claims.brandId) return null;

    const jwk = await getCanvaJwk(appId, header.kid);
    const publicKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const valid = await crypto.subtle.verify(
      { name: "RSASSA-PKCS1-v1_5" },
      publicKey,
      decodeBase64Url(parts[2]),
      new TextEncoder().encode(parts.slice(0, 2).join(".")),
    );
    if (!valid) return null;
    return { userId: claims.userId, brandId: claims.brandId };
  } catch {
    return null;
  }
}

function canvaCorsHeaders(request: Request, env: CanvaAppEnv): Headers {
  const headers = new Headers();
  const origin = request.headers.get("Origin");
  const appId = env.CANVA_APP_ID?.trim().toLowerCase();
  const expectedOrigin = appId ? `https://app-${appId}.canva-apps.com` : "";
  if (origin && expectedOrigin && origin === expectedOrigin) {
    headers.set("Access-Control-Allow-Origin", expectedOrigin);
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Max-Age", "86400");
  return headers;
}

export function canvaAppJson(data: unknown, status = 200, request?: Request, env?: CanvaAppEnv): Response {
  const headers = request && env ? canvaCorsHeaders(request, env) : new Headers();
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  return new Response(JSON.stringify(data), { status, headers });
}

export function canvaAppOptions(request: Request, env: CanvaAppEnv): Response {
  return new Response(null, { status: 204, headers: canvaCorsHeaders(request, env) });
}
