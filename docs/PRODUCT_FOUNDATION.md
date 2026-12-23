# Share Apa Aja Studio — Product Foundation

**Document status:** Foundation v1.0 (proposal baseline)  
**Product:** AI-powered short-form Education & Motivation creative studio  
**Primary output:** A production-ready pre-production package — not a rendered MP4.

## 1. Product intent

Help a creator turn a selected topic into accurate, engaging educational and motivational short-form content, from idea discovery through narration and production planning. The system should make the creative decisions traceable and editable instead of returning disconnected AI outputs.

The first target is vertical short-form content (TikTok-style 9:16). The architecture should leave room for other platforms later, without allowing that flexibility to delay the first usable version.

## 2. Core user journey

1. **Pencari Ide (Phase 1)** — user selects one of the 12 content categories; the system discovers relevant ideas, researches and verifies sources, and presents selectable ideas with a Creative Brief. Phase 1 does not write narration.
2. **Penulis Narasi (Phase 2)** — turn the selected, reviewed idea into an educational or motivational narration with a clear hook, logical progression, and payoff.
3. **Direction** — choose the delivery approach, emotional arc, pacing, and visual grammar.
4. **Storyboard** — translate the script into ordered scenes and shots.
5. **Visual plan** — define moodboard, framing, lighting, palette, locations, and reference needs.
6. **Edit plan** — define shot duration, transitions, rhythm, emphasis, and retention beats.
7. **Sound plan** — define voice, music intent, ambience, and scene-specific sound effects.
8. **QC & handoff** — run consistency checks and package the approved plan for a human editor or later production system.

Every stage must support revision without silently overwriting approved work from other stages.

## 3. Creative engines after idea discovery and narration

The engines represent specialist responsibilities and review methods. Named filmmakers and practitioners are methodological references, not claims of affiliation, endorsement, or exact imitation.

| Engine | Responsibility | Method references |
|---|---|---|
| Penulis Narasi (Phase 2) | Hook, premise, conflict, escalation, reveal, payoff | Blake Snyder (beat structure), Robert McKee (causal story progression) |
| Direction Engine | Audience perspective, emotional delivery, suspense, staging | Alfred Hitchcock (controlled information), Steven Spielberg (visual/emotional clarity) |
| Storyboard Engine | Scene/shot breakdown, composition, performance, continuity | Glen Keane (character performance), Walt Stanchfield (gesture and staging) |
| Editing Blueprint Engine | Rhythm, shot length, transitions, visual emphasis, retention | Walter Murch (Rule of Six), Sergei Eisenstein (montage principles) |
| Cinematography Engine | Lens/framing intent, camera movement, lighting, palette | Roger Deakins (motivated composition/lighting), Vittorio Storaro (color storytelling) |
| Sound Blueprint Engine | Dialogue/VO intent, music direction, ambience, designed effects | Ben Burtt (sonic identity), Randy Thom (narrative sound design) |

A separate **Quality & Continuity layer** checks the combined package. It is a gate, not a seventh creative engine.

## 4. TikTok-first narrative guidance

A useful starting pattern for a 60-second video is:
- 0–4s: hook and clear curiosity gap
- 4–15s: context and promise
- 15–35s: conflict, evidence, or escalation
- 35–50s: reveal or strongest turn
- 50–60s: payoff and optional next-step prompt

This is a flexible editorial guide, not a rigid template. The system must adapt timing to the actual story and selected duration. Avoid empty engagement bait and misleading hooks.

## 5. Editable deliverables

A completed project should contain:
- Creative brief and audience promise
- Script with dialogue/VO, on-screen text, and timing estimates
- Scene and shot list with stable IDs
- Storyboard descriptions and visual references/moodboard
- Visual direction: palette, lighting, framing, camera movement, environment and character guidance
- Editing blueprint: duration, cut/transition intent, pacing, emphasis
- Sound blueprint: VO direction, music mood, ambience, SFX cues and timing
- Continuity/QC report
- Version history and approval state
- Exportable handoff document (structured data plus human-readable package)

## 6. MVP boundary

### Included in the first product foundation
- Brief intake and project workspace
- Six-engine pre-production workflow
- Editable script, scenes, shots, and creative plans
- Cross-engine continuity checks
- Versioning and explicit approval states
- Human-readable production handoff

### Explicitly out of scope for this product phase
- Rendering or exporting a final MP4
- Automated publishing to TikTok or other social platforms
- Unreviewed scraping or reuse of copyrighted visual/audio assets
- Paid AI providers or paid infrastructure without explicit approval
- Multi-user collaboration, billing, and public asset marketplace until separately designed

## 7. Product principles

1. **Story before spectacle:** visuals and effects must serve the story.
2. **One source of truth:** shared project data, stable IDs, explicit ownership.
3. **Editable by design:** AI suggestions never make irreversible changes.
4. **Traceable decisions:** record source, version, rationale, and approval state.
5. **Continuity over isolated brilliance:** every engine must respect the approved brief and upstream decisions.
6. **Free-first:** prefer local/open or free-tier options; no paid service activation without approval.
7. **Honest status:** distinguish generated, reviewed, approved, and exported artifacts.
