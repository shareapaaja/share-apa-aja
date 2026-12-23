# Share Apa Aja Studio

AI-powered short-form Education & Motivation creative studio. Phase 1 helps creators discover and verify ideas across twelve categories; Phase 2 turns a selected idea into a narration. Later creative phases prepare the production handoff. The product does not render a final MP4.

## Phase 1 — Pencari Ide

- Twelve categories: Alam; Fesyen & Kecantikan; Gaya hidup; Hewan Peliharaan; Humor; Kesehatan & Kebugaran; Konten Buatan AI; Makanan & Minuman; Olahraga; Perjalanan; Seni Kreatif; Tarian.
- Category-matched RSS/Atom discovery using category feeds, RSSly, Feeder, and a Google News fallback when fewer than three relevant recent articles are found.
- RSS/Atom XML is validated; DTD/entity declarations are rejected; external response bodies have strict byte caps.
- External requests use guarded public URLs, manually checked redirects, cross-origin credential stripping, a 44-subrequest budget, and batches of at most five article/feed fetches.
- Each Raw Seed requires one core fact, one education angle, one motivation angle, and at least two verbatim evidence excerpts from distinct registrable domains whose article text was actually fetched.
- API references are inspiration only, never final evidence. Phase 1 does not write narration, scripts, dialogue, or voice-over.
- Research and source verification remain separate from narration writing.

## Phase 2 — Penulis Narasi

- Writes narration only from the idea selected in Phase 1.
- Preserves educational accuracy and the approved creative brief.
- Does not take over storyboard, cinematography, sound, editing, or rendering responsibilities.

## Run locally

```bash
npm install
npm run dev
```

## Build checks

```bash
npm run typecheck
npm run build
```

The TypeScript build covers the frontend and the three research Pages Functions. The RSS directory pages are external and can change; a feed is operational only after its fetch and XML parse succeed, not merely because it appears in a directory.

**Preview and usage note:** this branch is limited to Cloudflare Pages Preview. The existing Preview Workers AI binding can consume account quota or usage charges when the analysis endpoint is invoked; no AI inference was run during this audit. Browser storage remains local to the current device/profile. No production deployment, database change, paid provider activation, or GitHub Actions run is included in this branch.
