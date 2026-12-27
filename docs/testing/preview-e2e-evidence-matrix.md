# Share Apa Aja Studio — Preview E2E Evidence Matrix

**Scope:** Preview branch only. Never run destructive scenarios against existing productions or Production.

## Evidence states
- PASS: runtime evidence captured and all assertions true.
- FAIL: runtime evidence contradicts an assertion.
- BLOCKED: a required account, fixture, asset, or device is unavailable.
- NOT RUN: no execution evidence exists. A successful build is not E2E evidence.

## Isolated fixture
Use production ID `production-test-01`. Use five test scenes and five test images. Do not reuse or mutate any existing production. Keep test files small and clearly named. Use owned/licensed SFX, BGM, and VFX fixtures only. Do not call paid generators merely to create fixtures.

## Matrix

| ID | Phase | Evidence required | Expected result | Current status |
|---|---|---|---|---|
| E2E-1.1 | 1–2 | Five scene records, ordered scene IDs, non-empty narration and visual prompts | IDs 1–5, all fields present | NOT RUN |
| E2E-1.2 | 1–2 | Supabase rows + downloaded file hashes + unauthenticated public-object probe | Five stored images, SHA-256 matches bytes, private buckets | BLOCKED: fixture images not uploaded |
| E2E-2.1 | 3 | UI disabled state before archive, enabled after all scenes archived | Approval remains disabled until 5/5 stored | CODE CHECK: approval requires stored assets |
| E2E-2.2 | 3 | Network fault after Scene 2, DB rows before/after retry, ElevenLabs request count | Retry starts at Scene 3; no duplicate rows or TTS requests | NOT RUN: requires browser network throttling |
| E2E-3.1 | 4 | Missing/failed VO fixture and gate response | Phase 5 blocked with missing scene IDs/durations | NOT RUN |
| E2E-4.1 | 5 | Matcher output for mid-sentence trigger | Correct SFX/VFX and non-zero proportional offset | CODE CHECK ONLY; runtime fixture pending |
| E2E-4.2 | 5 | UI state before/after slider change and render | Save disabled when dirty; enabled only after fresh render | NOT RUN |
| E2E-4.3 | 5 | DB row IDs/types/checksums before/after derived mix | VO/SFX/BGM/VFX rows remain separate from derived_mix | NOT RUN |
| E2E-5.1 | 6 | OPTIONS response, no-token 401, foreign-owner 403, owner 200, URL expiry and bucket evidence | JWT + owner isolation; 1-hour signed URLs from both private buckets | CODE CHECK ONLY; Canva runtime token needed |
| E2E-5.2 | 6 | Canva Editor run with 12 scenes and timestamps | 12 pages, at least 1.1 s between successful addPage calls, no 429 | BLOCKED: Canva Editor runtime |
| E2E-5.3 | 6 | Ledger before/after forced interruption and resumed import | Confirmed refs reused; uncertain side effects stop safely; no duplicate upload/page | NOT RUN |
| E2E-5.4 | 6 | Whiteboard and Docs feature-support result | Clear unsupported-feature warning; no uncaught crash | NOT RUN |

## Integrity verifier
Preview-only endpoint: `POST /api/production-assets/verify-integrity`
- Headers: `X-Studio-Upload-Key`, `Content-Type: application/json`
- Body: `{"productionId":"production-test-01"}`
- Re-downloads each stored object server-side and compares SHA-256 and byte size with metadata.
- Probes the public-object route without credentials; a private bucket must not return the object.
- Returns per-asset evidence. It does not mutate records or files.

## Retry contract
Upload identity is content-addressed by production, asset type, phase, scene, shot, and SHA-256 unless an explicit source asset ID is provided. A retry returns the original asset row only after the stored object is downloaded and its SHA-256 matches. A mismatch or ambiguous duplicate fails closed.

## Merge gate
No merge until every required test is PASS or formally waived by the owner. BLOCKED and NOT RUN are not PASS. Do not run destructive fault injection against production data.
