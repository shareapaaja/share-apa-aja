# Share Apa Aja Studio

AI-powered short-form Education & Motivation creative studio. The workspace connects five creative phases from idea discovery through a sound-design timeline and browser-rendered audio preview. It prepares production assets and handoff data; it does not render a final MP4.

## Phase 1 — Pencari Ide

The seven selectable education pillars are Misteri Sehari-hari, Cara Kerja Benda & Teknologi, Tubuh Manusia, Sains di Sekitar Kita, Hewan & Keajaiban Alam, Mitos vs Fakta, and Fakta Ekstrem & Perbandingan.

Phase 1 keeps three research streams separate in the UI:

- **Ide evergreen / Curiosity Engine:** Gemma-generated educational questions with curated category fallbacks. These are starting points, not verified facts.
- **Tren TikTok Indonesia:** on-demand trend metadata from TokConnect's third-party Indonesia dataset (7-day and 30-day windows). The API validates the market and data shape, rejects stale snapshots, applies a minimum internal score of 60/100, and never labels a score as a virality guarantee. TokConnect is not an official TikTok API.
- **Artikel & Referensi:** category-matched RSS/Atom feeds with Google News RSS discovery fallback. Articles remain separate from trend and curiosity ideas and are evidence candidates, not proof.

Selecting an idea starts source research and fact-checking. Trend metadata is treated as trend context, not as a publisher article. Phase 1 prepares a research brief and hook options; it does not write narration.

RSS/Atom requests use guarded public URLs, manually checked redirects, cross-origin credential stripping, response-size limits, and bounded subrequest concurrency. Source verification remains separate from narration writing.

## Phase 2 — Penulis Narasi

- Writes narration from the selected Phase 1 idea, approved hook, and research brief.
- Preserves the factual scope and creative direction while structuring the story for short-form delivery.
- Does not take over visual generation, sound design, editing, or final rendering.

## Phase 3 — AI Audio Director & Pencetak Suara

- Splits the approved narration into voice scenes and prepares expressive Indonesian delivery direction.
- Uses the Studio voice catalogue and ElevenLabs v3 audio tags for supported performance controls.
- Measures generated audio duration and consumes word/character alignment when available.
- Actual synthesis requires configured provider access and may consume the account's ElevenLabs quota.

## Phase 4 — Cinematographer & Studio Visual

- Converts actual Phase 3 voice durations into scene/shot visual blueprints.
- Supports generated visual shots and manual PNG/JPEG/WebP upload, with local preview before explicit approval and server storage.
- Provides browser-local motion preview and WebM export. Subject/limb animation is conditional on validated segmentation/pose data; safe camera-only or whole-image fallback is used when a reliable rig is unavailable.
- Manual image uploads are not sent to storage until the user approves them.

## Phase 5 — Sound Designer & Hybrid Timeline

- Builds one global BGM plan and per-shot SFX/VFX cues using the Phase 3 voice timeline and Phase 4 shot timing.
- Uses word alignment when available and validates cue timing against actual VO/shot intervals.
- Supports a private asset library, Soundza search/import when configured, asset binding, and browser-local master-mix preview.
- The timeline and derived audio mix are production handoff artifacts; this phase does not render a final MP4.

## Development

```bash
npm install
npm run dev
```

## Build checks

```bash
npm run build
```

The Cloudflare Pages Preview build runs TypeScript project checks and Vite production bundling. A successful build verifies compilation, not live provider availability, browser interaction, TTS generation, upload persistence, or end-to-end behavior. Those require separate Preview runtime tests.

## Environment and safety

- This work is limited to the Preview branch `feat/canva-app-sdk-connection`.
- Production/main, shared database/schema, Cloudflare Access policies, secrets, and paid-provider configuration are not changed by Preview code updates.
- Provider credentials must remain in server-side environment secrets. Never commit `.env`, `.dev.vars`, API keys, access tokens, or private service credentials.
- Workers AI, ElevenLabs, Canva, and Soundza availability depends on the Preview environment configuration and provider quotas.
- Browser workspace state is local to the current device/profile unless a specific storage flow says otherwise.
