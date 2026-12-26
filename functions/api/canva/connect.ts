import { canvaConfigured, canvaOauthCookieName, json, pkceChallenge, randomToken, seal, setCookie, type CanvaEnv } from "../../lib/canva";
export const onRequestGet: PagesFunction<CanvaEnv> = async ({ request, env }) => {
  if (!canvaConfigured(env)) return json({ error: "Konfigurasi Canva belum lengkap. Tambahkan CANVA_CLIENT_ID, CANVA_CLIENT_SECRET, dan CANVA_SESSION_SECRET di Cloudflare Pages Preview." }, 503);
  const state = randomToken(32), verifier = randomToken(64), challenge = await pkceChallenge(verifier);
  const redirectUri = new URL("/api/canva/callback", request.url).toString();
  const payload = await seal({ state, verifier, redirectUri, createdAt: Date.now() }, env.CANVA_SESSION_SECRET!);
  const url = new URL("https://www.canva.com/api/oauth/authorize");
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "s256");
  url.searchParams.set("scope", "asset:write profile:read");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", env.CANVA_CLIENT_ID!);
  url.searchParams.set("state", state);
  url.searchParams.set("redirect_uri", redirectUri);
  return new Response(null, { status: 302, headers: { Location: url.toString(), "Set-Cookie": setCookie(canvaOauthCookieName(), payload, 600), "Cache-Control": "no-store" } });
};
