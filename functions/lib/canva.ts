export interface CanvaEnv {
  CANVA_CLIENT_ID?: string;
  CANVA_CLIENT_SECRET?: string;
  CANVA_SESSION_SECRET?: string;
  // Existing namespace is bound only to the Pages Preview environment.
  CANVA_APP_IMAGES?: KVNamespace;
}
export type CanvaSession = { accessToken: string; refreshToken: string; expiresAt: number; scope?: string };
const SESSION_COOKIE = "sas_canva_session";
const OAUTH_COOKIE = "sas_canva_oauth";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
const SESSION_TTL_SECONDS = COOKIE_MAX_AGE;
const SESSION_KEY_PREFIX = "rest-oauth-session:";
function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
async function encryptionKey(secret: string): Promise<CryptoKey> {
  const material = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", material, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
export async function seal(value: unknown, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey(secret);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(value)));
  const packed = new Uint8Array(iv.length + cipher.byteLength);
  packed.set(iv); packed.set(new Uint8Array(cipher), iv.length);
  return b64url(packed);
}
export async function unseal<T>(value: string, secret: string): Promise<T | null> {
  try {
    const packed = fromB64url(value);
    const iv = packed.slice(0, 12), cipher = packed.slice(12);
    const key = await encryptionKey(secret);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
    return JSON.parse(new TextDecoder().decode(plain)) as T;
  } catch { return null; }
}
export function cookieValue(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie") || "";
  const entry = header.split(";").map(part => part.trim()).find(part => part.startsWith(name + "="));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}
export function setCookie(name: string, value: string, maxAge: number): string {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
export function clearCookie(name: string): string {
  return `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
export function canvaConfigured(env: CanvaEnv): boolean {
  return Boolean(env.CANVA_CLIENT_ID && env.CANVA_CLIENT_SECRET && env.CANVA_SESSION_SECRET);
}
export function canvaSessionCookieName(): string { return SESSION_COOKIE; }
export function canvaOauthCookieName(): string { return OAUTH_COOKIE; }
function sessionKey(sessionId: string): string { return SESSION_KEY_PREFIX + sessionId; }
function validSessionId(value: string | null): value is string {
  return Boolean(value && /^[A-Za-z0-9_-]{40,64}$/.test(value));
}
async function persistSession(sessionId: string, session: CanvaSession, env: CanvaEnv): Promise<void> {
  if (!env.CANVA_APP_IMAGES) {
    const error = new Error("Penyimpanan sesi Canva Preview belum dikonfigurasi.");
    error.name = "CanvaSessionStoreMissingError";
    throw error;
  }
  if (!env.CANVA_SESSION_SECRET) {
    const error = new Error("CANVA_SESSION_SECRET belum dikonfigurasi.");
    error.name = "CanvaSessionSecretMissingError";
    throw error;
  }
  let encrypted: string;
  try {
    encrypted = await seal(session, env.CANVA_SESSION_SECRET);
  } catch {
    const error = new Error("Enkripsi sesi Canva gagal.");
    error.name = "CanvaSessionEncryptionError";
    throw error;
  }
  try {
    await env.CANVA_APP_IMAGES.put(sessionKey(sessionId), encrypted, { expirationTtl: SESSION_TTL_SECONDS });
  } catch {
    const error = new Error("Sesi Canva gagal disimpan di penyimpanan server.");
    error.name = "CanvaSessionStoreWriteError";
    throw error;
  }
}
export async function readCanvaSession(request: Request, env: CanvaEnv): Promise<CanvaSession | null> {
  if (!env.CANVA_SESSION_SECRET || !env.CANVA_APP_IMAGES) return null;
  const sessionId = cookieValue(request, SESSION_COOKIE);
  if (!validSessionId(sessionId)) return null;
  try {
    const encrypted = await env.CANVA_APP_IMAGES.get(sessionKey(sessionId));
    return encrypted ? await unseal<CanvaSession>(encrypted, env.CANVA_SESSION_SECRET) : null;
  } catch {
    return null;
  }
}
export async function writeCanvaSession(session: CanvaSession, env: CanvaEnv): Promise<string> {
  const sessionId = randomToken(32);
  await persistSession(sessionId, session, env);
  // The browser receives only a random opaque identifier, never OAuth tokens.
  return setCookie(SESSION_COOKIE, sessionId, COOKIE_MAX_AGE);
}
export async function refreshCanvaSession(session: CanvaSession, env: CanvaEnv): Promise<CanvaSession> {
  if (!env.CANVA_CLIENT_ID || !env.CANVA_CLIENT_SECRET) throw new Error("Konfigurasi aplikasi Canva belum lengkap.");
  if (session.expiresAt > Date.now() + 60_000) return session;
  const basic = btoa(`${env.CANVA_CLIENT_ID}:${env.CANVA_CLIENT_SECRET}`);
  const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: session.refreshToken });
  const response = await fetch("https://api.canva.com/rest/v1/oauth/token", {
    method: "POST", headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" }, body
  });
  const payload = await response.json() as any;
  if (!response.ok || !payload.access_token || !payload.refresh_token) throw new Error("Sesi Canva kedaluwarsa. Hubungkan Canva kembali.");
  return { accessToken: payload.access_token, refreshToken: payload.refresh_token, expiresAt: Date.now() + Number(payload.expires_in || 14400) * 1000, scope: payload.scope || session.scope };
}
export async function getCanvaSession(request: Request, env: CanvaEnv): Promise<{ session: CanvaSession | null; setCookie?: string }> {
  const sessionId = cookieValue(request, SESSION_COOKIE);
  if (!validSessionId(sessionId)) return { session: null };
  const current = await readCanvaSession(request, env);
  if (!current) return { session: null };
  const refreshed = await refreshCanvaSession(current, env);
  if (refreshed !== current) {
    // Rotate the opaque ID after token rotation so edge caches cannot serve the
    // previous encrypted refresh-token payload under the same KV key.
    const nextSessionId = randomToken(32);
    await persistSession(nextSessionId, refreshed, env);
    try { await env.CANVA_APP_IMAGES?.delete(sessionKey(sessionId)); } catch { /* old key expires by TTL */ }
    return { session: refreshed, setCookie: setCookie(SESSION_COOKIE, nextSessionId, COOKIE_MAX_AGE) };
  }
  return { session: current };
}
export async function deleteCanvaSession(request: Request, env: CanvaEnv): Promise<void> {
  const sessionId = cookieValue(request, SESSION_COOKIE);
  if (!validSessionId(sessionId) || !env.CANVA_APP_IMAGES) return;
  try { await env.CANVA_APP_IMAGES.delete(sessionKey(sessionId)); } catch { /* cookie is still cleared below */ }
}
export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...Object.fromEntries(new Headers(headers).entries()) } });
}
export function randomToken(bytes = 48): string { return b64url(crypto.getRandomValues(new Uint8Array(bytes))); }
export async function pkceChallenge(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}
export async function checkCanvaCapability(accessToken: string): Promise<{ canGenerate: boolean; capabilities: string[] }> {
  const response = await fetch("https://api.canva.com/rest/v1/users/me/capabilities", { headers: { Authorization: `Bearer ${accessToken}` } });
  const payload = await response.json() as { capabilities?: string[]; message?: string };
  if (!response.ok) throw new Error(payload.message || "Tidak dapat memeriksa izin Canva.");
  const capabilities = Array.isArray(payload.capabilities) ? payload.capabilities : [];
  return { canGenerate: capabilities.includes("image_generation"), capabilities };
}
export { SESSION_COOKIE, OAUTH_COOKIE };
