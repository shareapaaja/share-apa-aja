# Workflow & Engine Contracts

**Status:** Foundation v1.0

## Pipeline overview

`Idea + Educational Hook → Story → Direction → Storyboard → Edit Blueprint + Cinematography + Sound Blueprint → QC → Approval → Handoff`

The workflow is sequential for required decisions, but revision is selective. A user may revise one scene or one deliverable without regenerating unrelated approved content.

## Shared project context

Every engine receives a versioned context envelope:
- project ID and owner ID
- brief version and approved constraints
- target platform, aspect ratio, duration range, language and audience
- current script/story version
- current scene/shot IDs and order
- upstream approval states
- user-provided references and their usage notes

Engines must return structured output with:
- `artifact_type`, `project_id`, `version`
- `based_on_versions` (upstream versions used)
- `status` (`draft`, `needs_review`, `approved`, `superseded`)
- `content` and stable item IDs
- `warnings` and unresolved questions
- `change_summary`

## Engine contracts

### 1. Penulis Narasi
**Input:** selected Pencari Ide artifact, brief, audience, platform, target duration (default 120 seconds), language and constraints.

**Scope:** scriptwriting only. VO production, voice selection, visual direction, storyboard, image/video assets, sound design, editing, subtitles and rendering belong to later engines.

**Mandatory narrative persona prompts:** the backend stores four separate persona instruction blocks and injects the selected block into the Phase 2 model prompt whenever the router chooses a style. The same selected persona is preserved during whole-script and single-phase revisions.

- **Detective / Mystery:** treat the educational core as a genuine mystery whose answer is revealed in the final 25% of the video; use natural investigative transitions such as "Anehnya...", "Tapi begitu diteliti lebih dalam...", and "Jawabannya ternyata tersembunyi di..."; sustain curiosity without lecturing. Clues must be evidence-led, and safety-critical information must never be withheld.
- **Contrarian:** use a firm, intelligent, slightly provocative, data-grounded voice; contrast a genuinely prevalent belief with the sourced facts; prefer short, pointed sentences. Never invent a myth, majority opinion, or public belief to create a contrast.
- **Object POV:** mandatory first-person ("gue" or "aku") narration as the main object/subject; explain educational mechanisms through what the object experiences and does. Adapt the Phase 1 hook to flow naturally in first person without changing its factual meaning. Clearly mark fictionalized object narration as dramatization.
- **Raw Slice-of-Life:** write like friends having an honest, lightly satirical conversation about everyday habits; avoid poetic, dramatic, or cliché motivational language; let the educational fact near the ending deliver a subtle realization.

The selected persona is a style layer, not a replacement for the mandatory five-phase Snyder/McKee structure, evidence constraints, or factual accuracy rules. The persona applies to generation and subsequent revisions; revision requests must preserve the draft's existing selected mode rather than silently randomizing it.

**Mandatory narrative framework:** every script, regardless of target duration, must contain these five phases in this exact order. The paired Blake Snyder and Robert McKee beats and their narrative functions are mandatory:
1. **The Hook & Inciting Incident** — Snyder: Opening Image (attention-grabbing opening image or opening line); McKee: Inciting Incident (establishes the initial value/state and triggering problem).
2. **Relatable Setup & Desire** — Snyder: Save the Cat (builds empathy/relatability); McKee: Object of Desire (establishes a clear goal).
3. **Fun & Games + Complications** — Snyder: Fun & Games (delivers the story promise with dynamic pacing); McKee: Progressive Complications (develops attempts and escalating complications).
4. **All Is Lost + The Gap** — Snyder: All Is Lost (meaningful low point or surprise); McKee: The Gap (sharp contrast between expectation and reality).
5. **Final Image & Value Shift** — Snyder: Final Image (contrasts with the opening); McKee: Value Shift (shows the final change in value toward a solution or intentionally chosen ending).

**Adaptive timing, word targets and subdivision:**
- The target duration is configurable; default is 120 seconds.
- News TikTok narration uses an indicative spoken pace of 130–155 Indonesian words per minute, with calibrated ranges: 30s 65–80 words; 45s 95–115; 60s 125–155; 90s 190–230; 120s 260–310; 150s 325–385; 180s 390–465; 240s 520–620; 300s 650–775. Other durations scale proportionally.
- Allocate indicative word budgets across phases at approximately 12.5%, 16.7%, 37.5%, 20.8%, and 12.5%; the model may adapt slightly to the source and pacing.
- For short durations compress sentences and focus on one central conflict; for longer durations deepen context, evidence and complications rather than adding filler.
- If source material is insufficient, accuracy takes priority over word count and the engine must flag the limitation.
- Allocate time across the five mandatory phases according to story complexity and pacing; the sample weight split is not a fixed rule.
- Add as many internal sub-beats as needed inside a phase, especially for longer stories. Sub-beats never replace, reorder, omit, or change the paired mandatory phase functions.
- The five phases must appear in every script, in order, and total estimated timing must match the requested duration.
- Every script must plant one specific Open Loop in the opening and pay it off near the end. Do not create a false mystery or promise an answer unsupported by the source.
- For factual/news topics, source URLs are references only: the model must not claim to have read an article unless its contents were supplied. Use only provided facts, distinguish claims from verified facts, and flag missing evidence.
- The fourth phase must not force a catastrophe: for positive or low-conflict topics, use a genuine limitation, risk, unresolved question, or expectation/reality gap.
- Internal quality control checks hook strength, audience relevance, clear objective, causal escalation, factual turning point, emotional/value shift, Open Loop payoff, natural spoken language and duration fit.
- A shorter duration requires tighter writing, not deletion of a phase. A longer duration allows deeper development, not filler.

**Output:** title, premise, audience promise, one complete flowing script column, estimated total duration, internal five-phase records, word count/target metadata, source/evidence references where factual claims are used, and warnings for unsupported facts. Internal phase records and narrative checks are never exposed as separate UI columns, headings, labels, or explanations to end users.

**Must:** generate a complete coherent script automatically from the selected idea; preserve its evidence and scope; connect all five phases causally; make the ending answer the opening; support whole-script revisions; require user approval before handoff. The UI presents only one continuous manuscript column. Internal frameworks, phase names, beat labels, prompts, and structural breakdowns remain confidential implementation details.

**Must not:** ask the user to fill empty phase forms; invent research facts; force an artificial twist; reorder or remove a phase; create VO/visual/sound/editing deliverables; or claim AI generation when no model provider is connected. Preview-only sample content must be explicitly labeled as a local example, not live AI output.

### 2. Direction Engine
**Input:** approved story/script and visual constraints.  
**Output:** delivery strategy, emotional arc, pacing intent, narrator/performance direction, suspense/information strategy, visual approach.  
**Must:** explain why the approach suits the story and audience.  
**Must not:** rewrite approved story content without requesting a Story revision.

### 3. Storyboard Engine
**Input:** approved script and direction.  
**Output:** ordered scenes and shots; shot purpose; visual action; composition; subject position; camera framing/movement; on-screen text placement; continuity notes; reference prompts.  
**Must:** cover the script completely and keep stable scene/shot IDs across non-destructive revisions.  
**Must not:** omit dialogue or create visual events that contradict the script.

### 4. Editing Blueprint Engine
**Input:** approved storyboard and target duration.  
**Output:** shot duration estimates, cut points, transition intent, pacing curve, emphasis moments, retention beats, and timing totals.  
**Must:** keep total timing within the user-approved duration range or flag the mismatch.  
**Must not:** change story meaning through arbitrary cuts.

### 5. Cinematography Engine
**Input:** approved storyboard, visual direction and references.  
**Output:** shot-level framing, camera/lens intent, movement, lighting motivation, color/palette, depth and texture guidance.  
**Must:** maintain visual identity and feasible continuity.  
**Must not:** require unavailable or unlicensed assets as if they were already cleared.

### 6. Sound Blueprint Engine
**Input:** approved script, storyboard, edit timing and emotional direction.  
**Output:** VO delivery notes, music mood/energy map, ambience plan, per-scene SFX cues, cue timing and mix priorities.  
**Must:** distinguish creative direction from a licensed/cleared audio asset.  
**Must not:** claim an asset is licensed or available unless verified.

## Revision and dependency rules

- A revision creates a new artifact version; it does not overwrite history.
- Revisions are scoped: selected scene, selected shot, selected section, or whole artifact.
- Unselected approved content remains unchanged.
- When an upstream change affects downstream work, mark only impacted artifacts as `needs_review` or `superseded`.
- Never present stale downstream work as approved.
- User can compare versions and restore a prior version.
- Each approval records who approved it and which exact version was approved.

## Quality gates

Before handoff, verify:
1. Every script beat is represented in scenes/shots.
2. Every scene has a purpose and a plausible duration.
3. Total timing is internally consistent.
4. Visual direction is consistent across scenes.
5. On-screen text is readable and not overloaded.
6. Sound cues map to actual scene/shot IDs and timing.
7. References have source/rights notes; unverified assets are flagged.
8. No unresolved critical continuity or safety warning remains.
9. The handoff package references the exact approved versions.

A failed gate blocks final approval but should explain the issue and point to the affected item.


### Penulis Narasi AI runtime — Preview implementation
- Provider: Cloudflare Workers AI, invoked only from the Pages Function `/api/story-generate`; browser code never receives provider credentials.
- Preview model: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`, requested in JSON mode and validated server-side before returning the draft.
- The server enforces the immutable five-phase Snyder + McKee sequence and normalizes the five phase durations to the requested total. The model may add internal sub-beats only within their parent phase.
- Whole-script AI revision receives the current complete manuscript and returns one revised continuous script. The user-facing UI never displays phase cards, framework names, beat labels, internal sub-beats, or technique explanations.
- No application-level daily request counter or fixed request cap. The endpoint may be called repeatedly; actual availability and any provider-side usage limits are governed by the Cloudflare account and Workers AI service.
- The Workers AI binding is configured under Wrangler `env.preview` only. No binding is added to `env.production`; production branch and deployment remain unchanged.
- Cloudflare provider-side allocation, rate limits, and billing remain applicable. Removing the application request cap does not guarantee unlimited provider capacity or authorize a paid plan/upgrade. Check account usage and billing settings before any paid usage.
- The Preview does not persist scripts to a database. Drafts and approvals remain in the current browser session until a persistence workflow is separately designed and approved.


## Share Apa Aja Studio — Education & Motivation

Share Apa Aja Studio focuses on educational and motivational short-form content. The top-level product workflow has two clear phases before downstream creative production:

1. **Phase 1 — Pencari Ide:** contains the twelve user-facing categories, discovers category-matched ideas, researches and verifies sources, and prepares three distinct educational hook suggestions and retains the Raw Seed/source evidence internally. It must not write narration, story prose, dialogue, or VO.
2. **Phase 2 — Penulis Narasi:** receives only the idea selected from Phase 1 and writes the educational or motivational narration. It owns script structure, hooks, progression, emotional arc, and payoff. It does not perform source discovery or replace the upstream evidence record.

The twelve categories are exactly: Alam; Fesyen & Kecantikan; Gaya hidup; Hewan Peliharaan; Humor; Kesehatan & Kebugaran; Konten Buatan AI; Makanan & Minuman; Olahraga; Perjalanan; Seni Kreatif; Tarian.

- The category selected in the UI is passed unchanged to the news and trend endpoints. Each endpoint must map it to relevant sources and category-specific terms; legacy category slugs must not leak into the user-facing category picker.
- A category may use more than one RSSly directory topic where necessary. Feeder's popular-feed directory is also searched for feeds whose names match the selected category. The source registry deduplicates normalized feed URLs across RSSly, Feeder, and existing publisher feeds.
- RSSly currently describes its directory as 152 curated feeds across 15 topics. Directory content may change; do not hardcode the directory count as a permanent total. Feeder's list is a separate popular-feed collection. Feed URLs discovered from either directory are candidates, not proof of operational status.
- A feed is operational only when its fetch succeeds and RSS/Atom parsing returns entries. A listed feed that is blocked, malformed, or unavailable must be reported as failed and must not be counted as a successful source.
- After ingestion, filter by the selected category's relevance terms, freshness, source credibility, and content quality. Deduplicate articles by canonical URL and normalized title. Never fill the results with unrelated items.
- RSS metadata is discovery evidence only. Before three educational hooks are generated for a news-based idea, read substantive article text and compare at least two independently published sources. If the minimum research gate is not met, return diagnostics and block hook generation.
- Trend data, if available, is a separate signal from publisher RSS. Do not present news frequency or RSS popularity as TikTok virality.
- Motivation content must remain grounded and constructive. Do not fabricate personal success stories, quotations, statistics, guarantees, or manipulative fear/shame-based hooks.


## Local script persistence and history

Penulis Narasi drafts are persisted in browser IndexedDB under the Share Apa Aja local database. A script record stores the source idea, complete structured five-phase draft, full-script override when present, target duration, approval status, creation/update timestamps, and up to 50 script versions. Successful AI generation, AI revision, manual edit, and approval changes trigger automatic persistence. The Script Library lists saved scripts, supports reopening and continuing a draft, restoring an earlier version, and deleting a script with confirmation.

- Persistence is local to the current browser profile and device; it is not cloud sync and does not require a server database or authentication.
- Clearing site data/browser storage or using a different browser/device can remove or hide the local records. The UI must communicate this limitation.
- A visible save state reports saving, saved, or failed persistence. Do not claim a script is saved if IndexedDB write fails.


## 3. AI Director Engine — Scene Breakdown Contract

**Input:** approved Narration Engine script (15–900-second VO), idea/source context, and five-phase story structure.

**Purpose:** translate the approved narration into a psychologically intentional scene breakdown for the Storyboard Engine. The Director decides what the audience should feel, understand, anticipate, and notice; it does not design the final image or camera execution.

**Mandatory framework:** combine Alfred Hitchcock's information control, suspense, juxtaposition, and evidence-led visual storytelling with Steven Spielberg's eye-trace, human scale, emotional attention, and pacing control.

**Three non-negotiable adjustments:**
1. **Zero-Edit Rule:** every scene's VO excerpt must be a contiguous, verbatim substring of the Phase 2 narration. Preserve spelling, punctuation, capitalization, whitespace, and order. Concatenating all excerpts with no inserted separator must reproduce the original script byte-for-byte. Server-side validation blocks output when this invariant fails.
2. **Engine boundary:** Director may define psychological intent, suspense/information strategy, contrast, audience focus, eye-trace, human scale, and pacing. It must not specify camera/lens/framing/movement techniques or detailed image composition. Those belong to the Cinematographer and Storyboard Artist contracts respectively.
3. **Mid-video retention:** Director chooses the scene count freely based on narrative beats, information changes, emotional turns, pacing, and source length. There is no fixed minimum, target, or maximum scene count. The selected duration controls the total timeline, not an eligibility range for word count. Phase 3 (Fun & Games + Complications) must be broken into dynamic visual beats rather than one long block. Data/complication beats may move quickly; emotional turns and reveals may be held when justified.

**Per-scene output:** sequential scene number; source phase (1–5); estimated duration; exact VO excerpt; Director's Intent; Hitchcock/Spielberg visual strategy; one primary attention focus for vertical 9:16 eye-trace; and pacing (`Cepat`, `Sedang`, `Melambat`, `Jeda Tahan`).

**Timing and validation:** scene durations must total exactly the Narration Engine input duration (15–900 seconds); all five phases must be represented in non-decreasing order; there must be at least one scene; there is no fixed scene-count limit. Every scene must have a positive integer duration, so the exact total-duration rule naturally constrains the timeline. The Director must not invent evidence, people, events, props, or visual facts not supported by the narration/source. Suspense may delay a visual reveal but must not mislead or hide material evidence manipulatively.

**Output boundary:** the Director output is a structured handoff to Phase 4. It does not generate storyboard frames, shot composition, camera/lens directions, VO performance/recording, music, SFX, editing, or rendered media.

**Preview implementation:** `/api/director-generate` uses the preview Workers AI binding. The endpoint accepts the Narration Engine duration (15–900 seconds) and treats source word count as informational only and validates a non-empty scene list without imposing a scene-count target or cap, phase order, timing total, required fields, pacing enum, and exact VO reconstruction. It must not reject a script because its word count differs from a duration-based speaking-rate estimate. A failed Zero-Edit validation is returned as an error; no altered narration is accepted as valid.


## Narrative Quality Gate — Anti-Repetition & Ending Payoff

Penulis Narasi generation and full-script revision run an additional server-side narrative quality check before returning the draft. The check compares sentence-level content across the five phases and compares the opening with the ending to flag likely repeated ideas. When issues are detected, the system requests one constrained AI repair pass using the original idea context and existing five-phase draft; the repair must preserve the five-phase order and must not invent facts. The ending must answer the opening's specific open loop and add a new insight, consequence, or value shift rather than restating the hook. The check is a heuristic safeguard, not a guarantee of editorial perfection; any remaining detected issue is returned as a warning for user review. The quality gate applies to generation and full-script revision, not isolated phase revision, because isolated revision must preserve all untouched phases.


## Phase 1 — Pencari Ide: 3 Hook Edukatif + Raw Seed Internal

Phase 1 is a research and idea-discovery stage, not a scriptwriting stage. After the user selects an idea, the system researches and verifies its factual basis, retains a concise Raw Seed internally, and presents exactly three distinct educational hook suggestions for the user to choose from.

**User-facing output:**
- The selected idea and its context.
- Exactly three one-sentence educational hook options, each with a distinct approach.
- A clear selection state; the user must choose one hook before continuing to Phase 2.
- The AI may mark one option as its recommendation, but must not preselect it on the user's behalf.

**Internal research context (not a Creative Brief shown to the user):**
- Exactly one core fact supported by article content actually read.
- One educational angle and one constructive motivational angle.
- Verifiable evidence excerpts and URLs from at least two independent publishers for news-based ideas.
- Source comparison, factual limits, claims to avoid, and unresolved verification notes for Phase 2.

The three hooks must all remain educational: curiosity-led, connected to a verifiable fact or concept, and designed to make the audience want to understand something. They must use meaningfully different approaches (for example, a curiosity-provoking fact, a cause-and-effect question, and a supported misconception/contrast). Avoid generic openers, fear-based manipulation, unsupported statistics, exaggerated claims, and empty clickbait.

**Hard boundary — no writing:** Phase 1 must not produce narration, story prose, dialogue, voice-over, transitions, scene sequences, or a full script. A hook is one short alternative opening sentence only. All scriptwriting belongs exclusively to Phase 2 — Penulis Narasi.

The selected hook is saved on the selected idea and passed to Phase 2. Phase 2 must use it as the opening sentence or make only the smallest accuracy-preserving edit; it must not silently replace or ignore the user's choice. Raw Seed and source evidence remain internal data and are supplied to Phase 2 as factual context, not as a script or an additional source of truth.

**Research gate:** Before generating hooks for a news-based idea, attempt to read substantive article content and compare at least two independently published sources. RSS metadata, search snippets, and URLs alone are not proof that an article was read. If fewer than two independent publishers can be read or the evidence is insufficient, block hook generation and return diagnostics. User-supplied text may add context but does not replace independent research.

The Idea Discovery UI may accept up to 9,000 characters of optional source text. When supplied, it is supporting evidence only and remains subject to the same verification and source-independence rules.

## News ingestion freshness and source coverage

Phase 1 news ingestion uses a multi-publisher RSS/Atom registry: Indonesian newsrooms and public broadcasters (including ANTARA, CNN Indonesia, Detik, Republika, Kumparan, Liputan6, RRI, CNA Indonesia, CNBC Indonesia and Kontan), plus international/public-science sources (BBC section feeds, NASA, ScienceDaily, Phys.org, Scientific American and Mongabay). Feeds are selected by the 12 education categories; shared feeds broaden coverage but do not bypass category relevance checks. A source is considered operational only when its feed fetch and parse succeeds; configured feed count must never be presented as live-source count.

Freshness policy: valid publication timestamps are required; items more than 3 hours in the future or older than 7 days are excluded. Articles up to 48 hours are prioritized and sorted newest-first. Articles 2–7 days old may fill remaining slots only when fewer than three fresh articles exist, and must be labeled as archive. Maximum seven articles; do not pad results with unrelated or undated content. Response and CDN caching are disabled for the news endpoint. Diagnostics expose attempted feeds, feeds that returned parseable items, failed feeds, raw items, matched items and fresh-item counts. RSS/Atom parsing must support namespaced elements, CDATA, HTML entities, RSS and Atom link/date variants.

This registry is an initial verified-source candidate set, not a guarantee that every publisher feed remains reachable. Runtime failures must be reported and used to maintain the source registry; never silently claim all configured feeds are active.


### Search resilience and source verification

- The idea analyzer uses the selected idea's title, summary, existing hook, hashtag, and trend topic to construct search context; a trend-only idea is not expected to carry a publisher article URL.
- Primary free search providers are Google News RSS and Bing News RSS.
- When primary search returns fewer than two candidate articles, issue one conditional GDELT DOC API RSS request as a fallback. Do not fan out multiple simultaneous GDELT requests; respect its public service rate limits.
- Category-specific publisher RSS feeds remain a separate fallback and are matched against the full idea context, not only the short display title.
- GDELT, Google News, Bing News, and RSS metadata only discover candidate URLs. None of them counts as article evidence until the destination publisher article is fetched and substantive text is successfully extracted.
- The hard requirement remains at least two independent publisher domains with readable article content and verifiable excerpts. If that cannot be met, block hook generation and return transparent diagnostics; never fabricate hooks or weaken the evidence gate.

## Phase 1 — Research-only and hook-selection contract

- Start from the selected idea and use free search/RSS sources to locate independent coverage.
- Attempt to open and read article content, not just titles, snippets, feed metadata, or URLs.
- Compare at least two independently published sources; identify agreement, disagreement, single-source claims, and missing context.
- Preserve publisher, article title, publication date when available, and exact URL for every source actually read.
- Do not count blocked, inaccessible, or unread sources toward the evidence threshold.
- If fewer than two independent articles can be read, or evidence is materially insufficient/contradictory, block hook generation and return a clear research-insufficient status with diagnostics.
- Raw Seed evidence excerpts must match the text of the article actually read and must point to the exact verified source URL.
- Trend records are interest signals, not verified news facts. Do not use trend rank, views, or post counts as proof of an educational claim.
- Keep the user-facing output limited to exactly three distinct educational hooks and a selection action. Do not expose the internal research packet or editorial analysis as a Creative Brief.
- Preserve all factual limits and evidence URLs in the selected idea so Phase 2 can use them.

## Phase 2 — Penulis Narasi

Phase 2 — Penulis Narasi — is an Educational Storyteller and Motivational Narrator. Its purpose is to turn one selected idea into a light, visual, curiosity-driven educational or motivational narration for the intended Indonesian audience. The default target duration remains 120 seconds; the user may choose another supported duration. For 90–120 seconds, the editorial target is approximately 220–280 words, while other durations use the existing proportional word-range calibration.

The five-stage structure and Snyder/McKee pairings remain fixed and in order:
1. **Hook & Open Loop** — Opening Image + Inciting Incident: break a relevant myth or introduce a relatable problem, then plant one specific question to answer at the end.
2. **Stakes: Why It Matters** — Save the Cat + Object of Desire: connect the topic to the audience's everyday life and define the learning goal.
3. **Core Concept & Aha Moment** — Fun & Games + Progressive Complications: explain one central concept step by step, using accurate everyday analogies for difficult terms, and build toward an Aha Moment.
4. **The Twist: Common Misconception** — All Is Lost + The Gap: reveal a genuine misconception, mistaken assumption, limitation, or exception. Do not manufacture tragedy or a false conflict.
5. **Payoff & Actionable Step** — Final Image + Value Shift: answer the opening Open Loop directly, add a new insight/value shift, and give exactly one relevant, safe practical action.

Language must be conversational, anti-lecturing, concise, and easy to understand on first listen. Micro-hooks may connect major beats but must be varied and not formulaic. Analogies must clarify rather than distort the underlying concept. Accuracy takes priority over drama: distinguish established facts, theories, hypotheses, and disputed claims; do not invent figures, studies, quotes, mechanisms, outcomes, or advice. Sensitive/high-stakes topics require safe general education and clear limits, not individualized high-risk advice.
 
The four mandatory narrative strategies are **In Media Res** (enter the action or consequence immediately; no generic openers), **Trojan Horse** (lead with entertainment or mystery and reveal the educational/motivational meaning with a genuine payoff), **POV Narrative** (use a relevant first-person subject perspective and clearly frame fictional POV as dramatization), and **Contradiction Loop** (connect two seemingly unrelated or contradictory ideas through a source-supported explanation). The selected strategy must shape the actual opening and progression, not merely appear as a label.

The mandatory **Narrative Style Randomizer** offers four modes: **Detective / Mystery**, **Object POV**, **Contrarian**, and **Raw Slice-of-Life**. Automatic selection uses category/topic fit and avoids repeating the previous mode where an alternative is available; users may manually override the mode and strategy before generation. The mode and strategy used are saved as manuscript metadata. Category fit is a recommendation, not a factual shortcut: Detective/Mystery must not withhold essential safety information, Contrarian must not invent a popular belief, Object POV must not impersonate a real witness, and Raw Slice-of-Life must remain accurate rather than cynical for its own sake.

The AI may retain five internal structured phases for narrative quality and downstream continuity, but the user-facing Penulis Narasi output is always **one continuous, complete manuscript**. The UI must not split the result into Segmen/Part 1–5, show phase timestamps, or offer automatic part splitting. The duration is selected by the user before generation and controls the target word range and narrative depth; one generation produces one whole narration at that selected duration. The joined VO text is the exact manuscript passed to AI Director. Manual edits remain one continuous manuscript.

Phase 2 — Penulis Narasi — remains writing-only. It does not create voice production, voice selection, storyboard, shot list, production visual direction, images/video, music, SFX, subtitles, editing, or rendering. All five internal stages remain present even for short durations; duration changes allocation and depth, not the stage order.


### Phase 1 research resilience — independent publisher RSS fallback

If web-news search providers return zero results, time out, or are temporarily unavailable, Idea Engine also searches a small category-specific set of public publisher RSS/Atom feeds (for example ScienceDaily, BBC, NASA, Scientific American, Smithsonian, Mongabay, and relevant Indonesian publishers). Feed entries are candidate discovery only: matching titles are used to locate original publisher articles, which must still be fetched and have substantive article text extracted before counting as read evidence. Feed metadata alone is not treated as article verification.

The selected article's direct URL remains the first candidate. A publisher HTTP 403 or extraction failure does not count as a successful read; the system continues with other candidate publishers. The two-independent-publisher gate remains mandatory, with final publisher identity determined from the resolved article URL after redirects. Diagnostics distinguish search-provider results, publisher-feed matches, article fetch failures, and successful article reads. This fallback is best-effort and does not guarantee that every topic will have two accessible independent articles.
