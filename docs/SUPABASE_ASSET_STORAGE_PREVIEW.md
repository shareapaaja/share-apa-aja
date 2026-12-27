# Supabase Production Asset Storage — Preview

## Purpose

Share Apa Aja Studio archives original production files in Supabase Storage before the files are handed to Canva. The archive is the source of truth; Canva receives temporary signed URLs or uploads derived from the archived originals.

## Provisioned resources

Supabase project: `shareapaaja's Project`  
Project ref: `bnzwtyxdogymmgahxhik`  
Region: `ap-southeast-2`

- Private Storage bucket: `saa-production-assets`
- Metadata table: `public.saa_production_assets`
- RLS is enabled on the metadata table. No public/client policies are added; the Preview backend accesses the table and private bucket using a server-only Supabase Secret API key (`SUPABASE_SECRET_KEY`).
- Bucket-level maximum file size: 250 MiB.
- Preview upload endpoint currently enforces a stricter 25 MiB per-file limit.

Supported asset types: `vo`, `image`, `sfx`, `bgm`, `visual_effect`, `audio_mix`, and `master_timeline`.

## Object layout

```
{production_id}/{asset_type}/scene-{scene_id}/shot-{shot_id}/{uuid}-{filename}
```

Original VO, image, SFX, BGM, and visual-effect files are stored as independent objects. Any later audio mix is a separate derived asset and never replaces the originals.

Metadata records the production ID, phase, scene/shot IDs, original filename, MIME type, byte size, audio duration or image dimensions where available, SHA-256 checksum, source provider/asset ID, Canva asset ID, status, and additional JSON metadata.

## Preview backend configuration

Add these values to **Cloudflare Pages → share-apa-aja → Settings → Variables and Secrets → Preview**:

- `SUPABASE_URL`: `https://bnzwtyxdogymmgahxhik.supabase.co`
- `SUPABASE_SECRET_KEY`: the Supabase Secret API key for the Share Apa Aja project. Set it as a **secret**; never put it in frontend code, GitHub, a URL, or chat.
- `STUDIO_UPLOAD_PASSWORD`: a separate, strong password created by the project owner and stored as a **Preview secret**. It authenticates first-party Studio uploads independently of Canva OAuth.

The browser sends `STUDIO_UPLOAD_PASSWORD` only as the `X-Studio-Upload-Key` request header after the user enters it in the Studio prompt. The value is verified server-side and is not persisted in frontend storage. Canva REST OAuth is not required to archive production assets. The browser never receives the Supabase Secret API key.

## Implemented flow

1. Phase 3 renders a VO scene.
2. Before the scene is marked ready or the VO can be approved, the browser sends its MP3 bytes to `POST /api/production-assets/upload`.
3. The backend validates the same-origin request and Studio upload password, stores the file in the private bucket, calculates SHA-256, and inserts the metadata row.
4. If the upload fails, the browser retains the current audio data for the session and offers a storage-only retry; it does not regenerate TTS just to retry storage.
5. Phase 4 image generation completes through Canva. The backend immediately fetches the generated image, stores a separate copy in Supabase, and records the storage path in Preview KV.
6. The Canva App requests a fresh one-hour signed URL for each archived image. The app then uploads the image into the current Canva design. AI disclosure is marked as app-generated.

## API contract

`POST /api/production-assets/upload` accepts a raw file body and query metadata:

- `productionId`, `assetType`, `sourcePhase`, `filename`
- optional `sceneId`, `shotId`, `durationMs`, `widthPx`, `heightPx`, `sourceProvider`, `sourceAssetId`

Allowed file types are MP3/WAV/AAC/OGG, PNG/JPEG/WebP, MP4/WebM/QuickTime, and JSON. Maximum request size is 25 MiB.

## Not yet complete / test gates

- Preview secrets `SUPABASE_SECRET_KEY` and `STUDIO_UPLOAD_PASSWORD` must be configured. After changing Preview secrets, create a fresh Preview deployment so the runtime receives the updated configuration.
- No real VO file has been uploaded or tested in this implementation turn.
- No new Canva AI generation credits have been consumed.
- Phase 5 has not yet implemented SFX, BGM, or visual-effect generation/selection. The storage API and metadata schema already accept those asset types; wire them when Phase 5 produces actual files.
- Batch transfer of VO, SFX, BGM, and visual effects into Canva, plus exact audio-track synchronization, remains a separate Canva Apps SDK implementation. Image insertion is wired to the Supabase archive.
- Signed URLs are short-lived and should be generated on demand. Never store a signed URL as the permanent asset locator.
