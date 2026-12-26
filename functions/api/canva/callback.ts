import { canvaOauthCookieName, clearCookie, cookieValue, json, unseal, writeCanvaSession, type CanvaEnv } from "../../lib/canva";
type OAuthState = { state: string; verifier: string; redirectUri: string; createdAt: number };
export const onRequestGet: PagesFunction<CanvaEnv> = async ({ request, env }) => {
  if (!env.CANVA_CLIENT_ID || !env.CANVA_CLIENT_SECRET || !env.CANVA_SESSION_SECRET) return json({ error: "Konfigurasi Canva belum lengkap." }, 503);
  const url = new URL(request.url), code = url.searchParams.get("code"), state = url.searchParams.get("state");
  const stored = cookieValue(request, canvaOauthCookieName());
  const oauth = stored ? await unseal<OAuthState>(stored, env.CANVA_SESSION_SECRET) : null;
  if (!code || !state || !oauth || oauth.state !== state || Date.now() - oauth.createdAt > 10 * 60 * 1000) {
    return new Response(null, { status: 302, headers: { Location: "/?canva=error", "Set-Cookie": clearCookie(canvaOauthCookieName()), "Cache-Control": "no-store" } });
  }
  const basic = btoa(`${env.CANVA_CLIENT_ID}:${env.CANVA_CLIENT_SECRET}`);
  const body = new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: oauth.verifier, redirect_uri: oauth.redirectUri });
  const response = await fetch("https://api.canva.com/rest/v1/oauth/token", { method: "POST", headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" }, body });
  const payload = await response.json() as any;
  if (!response.ok || !payload.access_token || !payload.refresh_token) {
    return new Response(null, { status: 302, headers: { Location: "/?canva=error", "Set-Cookie": clearCookie(canvaOauthCookieName()), "Cache-Control": "no-store" } });
  }
  const sessionCookie = await writeCanvaSession({ accessToken: payload.access_token, refreshToken: payload.refresh_token, expiresAt: Date.now() + Number(payload.expires_in || 14400) * 1000, scope: payload.scope }, env);
  const headers = new Headers({ Location: "/?canva=connected", "Cache-Control": "no-store" });
  headers.append("Set-Cookie", sessionCookie);
  headers.append("Set-Cookie", clearCookie(canvaOauthCookieName()));
  return new Response(null, { status: 302, headers });
};
