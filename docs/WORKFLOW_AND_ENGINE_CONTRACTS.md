# Workflow & Engine Contracts

**Status:** Foundation v1.0

## Pipeline overview

`Brief → Story → Direction → Storyboard → Edit Blueprint + Cinematography + Sound Blueprint → QC → Approval → Handoff`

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

### 1. Story Engine
**Input:** brief, audience, platform, duration, constraints.  
**Output:** premise, audience promise, hook options, beat outline, script, spoken words, on-screen text, estimated timing, payoff.  
**Must:** establish a meaningful hook and deliver on it; maintain causal logic; avoid unsupported factual claims.  
**Must not:** invent research facts or silently change the brief.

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
