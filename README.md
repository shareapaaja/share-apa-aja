# Share Apa Aja Studio

AI-powered short-form Education & Motivation creative studio. Phase 1 helps creators discover and verify ideas across twelve categories; Phase 2 turns a selected idea into a narration. Later creative phases prepare the production handoff. The product does not render a final MP4.

## Phase 1 — Pencari Ide

- Twelve categories: Alam; Fesyen & Kecantikan; Gaya hidup; Hewan Peliharaan; Humor; Kesehatan & Kebugaran; Konten Buatan AI; Makanan & Minuman; Olahraga; Perjalanan; Seni Kreatif; Tarian.
- Category-matched RSS discovery using publisher feeds and the RSSly and Feeder directories.
- Deduplication by normalized feed URL and relevance filtering before ideas are shown.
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

**Preview note:** the RSS directory pages are external and can change. A feed is considered operational only after its fetch and RSS/Atom parse succeed; the number of listed feeds is not the number of live feeds. Browser storage remains local to the current device/profile. No production deployment or paid provider activation is included in this branch.
