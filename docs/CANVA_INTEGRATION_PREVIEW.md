# Canva integration — Preview setup

Share Apa Aja Studio Phase 4 uses Canva Connect API image generation (currently a Preview API).

## Canva app
1. Create a **private REST API app** in the Canva Developer Portal (Outside Canva).
2. Enable the REST API and configure the scopes `asset:write` and `profile:read`.
3. Add this exact redirect URL to the app:
   `https://feat-android-capcut-handoff.share-apa-aja.pages.dev/api/canva/callback`
4. Keep the Canva client ID and client secret private.

The account that authorizes the app must expose the `image_generation` capability. Phase 4 checks this before showing image generation as available.

## Cloudflare Pages Preview secrets
In the `share-apa-aja` Pages project, add these as **Preview-only encrypted secrets** (do not add them to Production):
- `CANVA_CLIENT_ID`: Canva app client ID.
- `CANVA_CLIENT_SECRET`: Canva app client secret.
- `CANVA_SESSION_SECRET`: a unique random secret (at least 32 characters) used to encrypt the HttpOnly OAuth session cookie.

The OAuth callback URL must match the Preview branch alias above exactly. Re-deploy Preview after adding secrets.

## Runtime flow
- OAuth authorization uses PKCE and requests only `asset:write profile:read`.
- Access/refresh tokens are encrypted into an HttpOnly, Secure, SameSite=Lax cookie; the browser never receives raw Canva tokens.
- Phase 4 sends one shot at a time to `POST /v1/image-generations` with `craft_v1_2k`, then polls the asynchronous job.
- Each image is saved to the user's Canva uploads. The result download URL expires after 24 hours; the Canva asset ID is retained in the Master Timeline JSON.
- Each shot's Generate button is a user-initiated action and consumes the Canva account's AI credit allowance. No generation is started automatically.
- Canva's image-generation API is currently Preview and may change without notice. Do not treat this as a production-stable/publicly approved integration.

## Preview-only safety
No Production secrets, database, main branch, or paid service plan are changed by this integration.
