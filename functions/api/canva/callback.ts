import { canvaOauthCookieName, clearCookie, cookieValue, json, unseal, writeCanvaSession, type CanvaEnv } from "../../lib/canva";

type OAuthState = { state: string; verifier: string; redirectUri: string; createdAt: number };

const SAFE_PROVIDER_ERRORS = new Set([
  "access_denied",
  "invalid_client",
  "invalid_grant",
  "invalid_request",
  "invalid_scope",
  "unauthorized_client",
  "unsupported_response_type",
  "server_error",
  "temporarily_unavailable",
]);

function callbackFailure(request: Request, reason: string, stage: string, status?: number): Response {
  const url = new URL("/", request.url);
  url.searchParams.set("canva", "error");
  url.searchParams.set("stage", stage);
  url.searchParams.set("reason", reason);
  if (status !== undefined) url.searchParams.set("http", String(status));
  console.warn("[canva-oauth] callback failure", { stage, reason, httpStatus: status ?? null });
  return new Response(null, {
    status: 302,
    headers: {
      Location: url.toString(),
      "Set-Cookie": clearCookie(canvaOauthCookieName()),
      "Cache-Control": "no-store",
    },
  });
}

export const onRequestGet: PagesFunction<CanvaEnv> = async ({ request, env }) => {
  if (!env.CANVA_CLIENT_ID || !env.CANVA_CLIENT_SECRET || !env.CANVA_SESSION_SECRET) {
    return json({ error: "Konfigurasi Canva belum lengkap." }, 503);
  }

  const url = new URL(request.url);
  const providerError = url.searchParams.get("error");
  if (providerError) {
    const safeReason = SAFE_PROVIDER_ERRORS.has(providerError) ? providerError : "provider_error";
    return callbackFailure(request, safeReason, "provider");
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return callbackFailure(request, "authorization_response_incomplete", "callback");
  }

  const stored = cookieValue(request, canvaOauthCookieName());
  if (!stored) {
    return callbackFailure(request, "pkce_cookie_missing", "pkce");
  }

  let oauth: OAuthState | null = null;
  try {
    oauth = await unseal<OAuthState>(stored, env.CANVA_SESSION_SECRET);
  } catch {
    return callbackFailure(request, "pkce_cookie_unreadable", "pkce");
  }
  if (!oauth) {
    return callbackFailure(request, "pkce_cookie_unreadable", "pkce");
  }
  if (oauth.state !== state) {
    return callbackFailure(request, "state_mismatch", "pkce");
  }
  if (!Number.isFinite(oauth.createdAt) || Date.now() - oauth.createdAt > 10 * 60 * 1000 || Date.now() < oauth.createdAt) {
    return callbackFailure(request, "state_expired", "pkce");
  }

  const basic = btoa(`${env.CANVA_CLIENT_ID}:${env.CANVA_CLIENT_SECRET}`);
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    code_verifier: oauth.verifier,
    redirect_uri: oauth.redirectUri,
  });

  let response: Response;
  try {
    response = await fetch("https://api.canva.com/rest/v1/oauth/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
  } catch {
    return callbackFailure(request, "token_endpoint_unreachable", "token");
  }

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    return callbackFailure(request, "token_response_not_json", "token", response.status);
  }

  if (!response.ok) {
    const providerCode = typeof payload?.error === "string" && SAFE_PROVIDER_ERRORS.has(payload.error)
      ? payload.error
      : "token_exchange_rejected";
    return callbackFailure(request, providerCode, "token", response.status);
  }
  if (!payload?.access_token || !payload?.refresh_token) {
    return callbackFailure(request, "token_payload_incomplete", "token", response.status);
  }

  try {
    const sessionCookie = await writeCanvaSession({
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
      expiresAt: Date.now() + Number(payload.expires_in || 14400) * 1000,
      scope: payload.scope,
    }, env);
    const headers = new Headers({
      Location: "/?canva=connected&resume=1",
      "Cache-Control": "no-store",
    });
    headers.append("Set-Cookie", sessionCookie);
    headers.append("Set-Cookie", clearCookie(canvaOauthCookieName()));
    return new Response(null, { status: 302, headers });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "";
    if (errorName === "CanvaSessionCookieTooLargeError") {
      const cookieLength = Number((error as Error & { cookieLength?: number }).cookieLength || 0);
      console.warn("[canva-oauth] session cookie exceeds safe size", { cookieLength, maxLength: 3500 });
      return callbackFailure(request, "session_cookie_too_large", "session");
    }
    if (errorName === "CanvaSessionEncryptionError") {
      return callbackFailure(request, "session_encrypt_failed", "session");
    }
    if (errorName === "CanvaSessionSecretMissingError") {
      return callbackFailure(request, "session_secret_missing", "session");
    }
    if (errorName === "CanvaSessionStoreMissingError") {
      return callbackFailure(request, "session_store_missing", "session");
    }
    if (errorName === "CanvaSessionStoreWriteError") {
      return callbackFailure(request, "session_store_write_failed", "session");
    }
    return callbackFailure(request, "session_cookie_write_failed", "session");
  }
};
