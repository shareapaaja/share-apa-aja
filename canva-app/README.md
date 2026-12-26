# Share Apa Aja Studio — Canva App

A separate Canva Apps SDK project. It does not modify the main Share Apa Aja Studio Vite/Cloudflare application.

## Build the JavaScript bundle

Requirements: Node.js 22, 24, or 26 and npm.

```bash
cd canva-app
npm install
npm run build
```

The Canva Apps SDK build should produce a single `dist/app.js` bundle. Canva does not support code-splitting for uploaded app bundles, and the bundle must be no larger than 5 MB.

## Upload for Android preview

In Canva Developer Portal:

1. Open the Share Apa Aja Studio Canva App.
2. Open **Inside Canva → Code upload**.
3. Under **App source**, select **JavaScript bundle**.
4. Upload `canva-app/dist/app.js`.
5. Open Canva on Android and preview the draft app.

Do not use `localhost:8080` for mobile preview.

## Current milestone

- Canva Apps SDK v2 Design Editor intent scaffold.
- Panel UI for Share Apa Aja Studio.
- A user-triggered sample image upload and insertion test.
- No production API credentials, account secrets, or paid service calls are embedded in the bundle.

Next milestone: connect this panel to the Share Apa Aja Studio Preview backend and list generated Phase 4 images.
