export interface CanvaAppEnv {
  CANVA_APP_ID?: string;
  CANVA_APP_IMAGES?: KVNamespace;
}

export interface CanvaAppUser {
  userId: string;
  brandId: string;
}

export type CanvaAppAuthFailureCode =
  | "APP_ID_MISSING"
  | "BEARER_MISSING"
  | "TOKEN_MALFORMED"
  | "TOKEN_HEADER_INVALID"
  | "TOKEN_CLAIMS_INVALID"
  | "JWKS_UNAVAILABLE"
  | "JWKS_KEY_NOT_FOUND"
  | "TOKEN_SIGNATURE_INVALID"
  | "TOKEN_VERIFICATION_FAILED";

export type CanvaAppAuthResult =
  | { ok: true; user: CanvaAppUser }
  | { ok: false; code: CanvaAppAuthFailureCode; message: string };

type JwkSet = { keys?: Array<JsonWebKey & { kid?: string }> };
type CachedKeys = { expiresAt: number; keys: Array<JsonWebKey & { kid?: string }> };
const jwksCache = new Map<string, CachedKeys>();

class CanvaAuthError extends Error {
  constructor(readonly code: CanvaAppAuthFailureCode, message: string) {
    super(message);
    this.name = "CanvaAuthError";
  }
}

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
    let response: Response;
    try {
      response = await fetch(`https://api.canva.com/rest/v1/apps/${encodeURIComponent(appId)}/jwks`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new CanvaAuthError("JWKS_UNAVAILABLE", "Server tidak dapat menghubungi layanan verifikasi Canva. Coba lagi sebentar.");
    }
    if (!response.ok) {
      throw new CanvaAuthError("JWKS_UNAVAILABLE", "Layanan verifikasi Canva sedang tidak tersedia.");
    }
    let payload: JwkSet;
    try {
      payload = await response.json() as JwkSet;
    } catch {
      throw new CanvaAuthError("JWKS_UNAVAILABLE", "Respons kunci verifikasi Canva tidak valid.");
    }
    if (!Array.isArray(payload.keys) || payload.keys.length === 0) {
      throw new CanvaAuthError("JWKS_UNAVAILABLE", "Canva tidak mengembalikan kunci verifikasi yang valid.");
    }
    keys = payload.keys;
    jwksCache.set(appId, { keys, expiresAt: Date.now() + 60 * 60 * 1000 });
  }
  const key = keys.find((item) => item.kid === kid);
  if (!key) {
    jwksCache.delete(appId);
    throw new CanvaAuthError("JWKS_KEY_NOT_FOUND", "Kunci token Canva tidak dikenali. Muat ulang panel lalu coba lagi.");
  }
  return key;
}

export async function authenticateCanvaAppUser(request: Request, env: CanvaAppEnv): Promise<CanvaAppAuthResult> {
  const appId = env.CANVA_APP_ID?.trim();
  if (!appId) {
    return { ok: false, code: "APP_ID_MISSING", message: "CANVA_APP_ID belum dikonfigurasi pada environment Preview." };
  }
  const token = bearerToken(request);
  if (!token) {
    return { ok: false, code: "BEARER_MISSING", message: "Token pengguna Canva tidak ditemukan. Muat ulang panel Canva lalu coba lagi." };
  }

  try {
    const parts = token.split(".");
    if (parts.length !== 3) {
      return { ok: false, code: "TOKEN_MALFORMED", message: "Format token Canva tidak valid. Muat ulang panel Canva lalu coba lagi." };
    }

    let header: { alg?: string; kid?: string };
    let claims: { aud?: string | string[]; exp?: number; nbf?: number; userId?: string; brandId?: string };
    try {
      header = decodeJsonPart(parts[0]);
      claims = decodeJsonPart(parts[1]);
    } catch {
      return { ok: false, code: "TOKEN_MALFORMED", message: "Token Canva tidak dapat dibaca. Muat ulang panel Canva lalu coba lagi." };
    }

    if (header.alg !== "RS256" || !header.kid) {
      return { ok: false, code: "TOKEN_HEADER_INVALID", message: "Header keamanan token Canva tidak valid." };
    }

    const audienceValid = claims.aud === appId || (Array.isArray(claims.aud) && claims.aud.includes(appId));
    const now = Math.floor(Date.now() / 1000);
    if (!audienceValid || !Number.isFinite(claims.exp) || (claims.exp || 0) <= now ||
      (typeof claims.nbf === "number" && claims.nbf > now + 30) ||
      typeof claims.userId !== "string" || !claims.userId ||
      typeof claims.brandId !== "string" || !claims.brandId) {
      return { ok: false, code: "TOKEN_CLAIMS_INVALID", message: "Identitas atau masa berlaku token Canva tidak cocok dengan aplikasi ini. Muat ulang panel Canva lalu coba lagi." };
    }

    const jwk = await getCanvaJwk(appId, header.kid);
    let publicKey: CryptoKey;
    try {
      publicKey = await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
    } catch {
      throw new CanvaAuthError("JWKS_UNAVAILABLE", "Kunci publik Canva tidak dapat diproses.");
    }

    const valid = await crypto.subtle.verify(
      { name: "RSASSA-PKCS1-v1_5" },
      publicKey,
      decodeBase64Url(parts[2]),
      new TextEncoder().encode(parts.slice(0, 2).join(".")),
    );
    if (!valid) {
      return { ok: false, code: "TOKEN_SIGNATURE_INVALID", message: "Tanda tangan token Canva tidak valid. Muat ulang panel dan coba lagi." };
    }
    return { ok: true, user: { userId: claims.userId, brandId: claims.brandId } };
  } catch (error) {
    if (error instanceof CanvaAuthError) {
      return { ok: false, code: error.code, message: error.message };
    }
    return { ok: false, code: "TOKEN_VERIFICATION_FAILED", message: "Verifikasi token Canva gagal. Coba muat ulang panel." };
  }
}

export async function verifyCanvaAppUser(request: Request, env: CanvaAppEnv): Promise<CanvaAppUser | null> {
  const result = await authenticateCanvaAppUser(request, env);
  return result.ok ? result.user : null;
}

function normalizedOrigin(value: string): string | null {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) return null;
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

export function expectedCanvaAppOrigin(env: CanvaAppEnv): string | null {
  const appId = env.CANVA_APP_ID?.trim().toLowerCase();
  return appId ? `https://app-${appId}.canva-apps.com` : null;
}

function canvaCorsHeaders(request: Request, env: CanvaAppEnv): Headers {
  const headers = new Headers();
  const origin = request.headers.get("Origin");
  const expectedOrigin = expectedCanvaAppOrigin(env);
  const normalizedRequestOrigin = origin ? normalizedOrigin(origin) : null;
  const originAllowed = Boolean(normalizedRequestOrigin && expectedOrigin && normalizedRequestOrigin === expectedOrigin);

  if (originAllowed && expectedOrigin) {
    headers.set("Access-Control-Allow-Origin", expectedOrigin);
    headers.set("Vary", "Origin, Access-Control-Request-Method, Access-Control-Request-Headers");
    headers.set("Access-Control-Expose-Headers", "X-Request-ID, X-Canva-Cors-Status");
    headers.set("X-Canva-Cors-Status", "allowed");
  } else if (origin) {
    headers.set("X-Canva-Cors-Status", expectedOrigin ? "origin-mismatch" : "app-id-missing");
    console.warn(JSON.stringify({
      event: "canva_app_cors_origin_rejected",
      requestOrigin: normalizedRequestOrigin || "invalid-origin",
      expectedOrigin: expectedOrigin || "not-configured",
      method: request.method,
    }));
  }

  headers.set("Access-Control-Allow-Headers", "authorization, content-type");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Max-Age", "600");
  return headers;
}

export function canvaAppJson(data: unknown, status = 200, request?: Request, env?: CanvaAppEnv): Response {
  const headers = request && env ? canvaCorsHeaders(request, env) : new Headers();
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  headers.set("x-request-id", crypto.randomUUID());
  return new Response(JSON.stringify(data), { status, headers });
}

export function canvaAppOptions(request: Request, env: CanvaAppEnv): Response {
  const headers = canvaCorsHeaders(request, env);
  const origin = request.headers.get("Origin");
  const requestedMethod = request.headers.get("Access-Control-Request-Method")?.toUpperCase();
  const requestedHeaders = (request.headers.get("Access-Control-Request-Headers") || "")
    .split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
  const methodAllowed = !requestedMethod || ["GET", "POST"].includes(requestedMethod);
  const headersAllowed = requestedHeaders.every((value) => ["authorization", "content-type"].includes(value));
  const originAllowed = !origin || headers.has("Access-Control-Allow-Origin");

  if (!originAllowed || !methodAllowed || !headersAllowed) {
    console.warn(JSON.stringify({
      event: "canva_app_preflight_rejected",
      requestOrigin: origin ? normalizedOrigin(origin) || "invalid-origin" : "missing-origin",
      expectedOrigin: expectedCanvaAppOrigin(env) || "not-configured",
      requestedMethod: requestedMethod || "not-specified",
      requestedHeaders,
      methodAllowed,
      headersAllowed,
    }));
    return new Response(null, { status: 403, headers });
  }
  return new Response(null, { status: 204, headers });
}
