# Share Apa Aja Studio — Canva App

A separate Canva Apps SDK project. It does not modify the main Share Apa Aja Studio Vite/Cloudflare application.

## Build the JavaScript bundle

Requirements: Node.js 22, 24, or 26 and npm.

```bash
cd canva-app
npm install
npm run typecheck
npm run build
```

The Canva Apps SDK build should produce a single `dist/app.js` bundle. Canva does not support code-splitting for uploaded app bundles, and the bundle must be no larger than 5 MB.

Upload `canva-app/dist/app.js` in Canva Developer Portal → Inside Canva → Code upload → App source → JavaScript bundle. For Android preview, do not use `localhost:8080`.

## Preview backend setup

The Canva panel uses Canva's Apps SDK user token through `@canva/user`. The Preview backend verifies the JWT signature against Canva's app-specific JWKS endpoint and checks the token audience against `CANVA_APP_ID`. The token is never trusted or decoded as identity on the client alone.

Configure these in Cloudflare Pages → `share-apa-aja` → Preview environment:

1. Secret `CANVA_APP_ID`: the app ID shown in Canva Developer Portal (not the REST API client secret).
2. KV namespace binding `CANVA_APP_IMAGES`: create a Preview-only Cloudflare KV namespace and bind it with this exact variable name.

The existing Canva REST OAuth connection in Share Apa Aja Studio is still used by Phase 4 to register completed image metadata. The Canva panel's Connect button independently verifies the Canva Apps SDK identity. These two credentials/flows are separate and are not interchangeable.

## Current integration

- `Connect ke Share Apa Aja Studio` verifies the current Canva user with the Preview backend.
- The button changes to `Putuskan Koneksi` while the local app connection is active.
- Phase 4 registers completed image metadata in the Preview KV namespace after successful Canva image generation.
- The Canva panel lists non-expired rendered images and inserts a selected image into the active design.
- Backend connection records are scoped by Canva user and team, and expire after 30 days unless the panel reconnects.
- Canva image-generation URLs are temporary. The Preview image list expires each link after approximately 23 hours; the asset itself remains saved in the user's Canva account.
- The Canva app connection is stored in Preview KV and scoped to the verified Canva user and team. Disconnecting removes that backend connection record and clears the local panel preference; it does not revoke the user's Canva account or the separate Canva REST OAuth grant.

No production credentials or secrets are included in this bundle.
