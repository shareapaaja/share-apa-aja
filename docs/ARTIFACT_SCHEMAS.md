# Typed Artifact Contracts

**Status:** Schema blueprint v1.0 — conceptual JSON examples.  
These examples define shape and semantics; they are not deployed API schemas or database migrations.

## 1. Shared envelope

```json
{
  "schema_version": "1.0",
  "artifact_id": "art_example",
  "project_id": "project_example",
  "artifact_type": "story_script",
  "version": 1,
  "status": "draft",
  "based_on": {
    "brief_version": 1,
    "story_version": null,
    "direction_version": null,
    "storyboard_version": null
  },
  "created_at": "ISO-8601 timestamp",
  "created_by": "user or system actor",
  "content": {},
  "warnings": [],
  "change_summary": "Initial generated draft"
}
```

Rules:
- IDs are stable identifiers, not array indexes.
- Version numbers are monotonic within an artifact lineage.
- Status is one of `draft`, `needs_review`, `approved`, `superseded`.
- `based_on` records exact upstream versions.
- Approval metadata is stored separately and references the exact artifact ID/version.
- A schema version change requires an explicit migration/compatibility plan.

## 2. Brief content

```json
{
  "topic": "string",
  "goal": "educate | entertain | persuade | inspire | document",
  "audience": "string",
  "audience_knowledge": "beginner | intermediate | advanced | mixed",
  "platform": "tiktok",
  "aspect_ratio": "9:16",
  "target_duration_seconds": 60,
  "language": "id",
  "tone": ["curious", "energetic"],
  "constraints": ["string"],
  "call_to_action": "optional string",
  "references": ["reference_asset_id"]
}
```

## 3. Story content

The 60-second Story Engine uses five fixed framework phases. Phase boundaries are contractual; script wording may be revised, but the phase timing must total 60 seconds unless the user explicitly selects another duration profile.

```json
{
  "premise": "string",
  "audience_promise": "string",
  "initial_value": "negative | neutral | positive",
  "object_of_desire": "string",
  "beats": [
    {"id": "beat_01", "phase": "hook_inciting_incident", "label": "The Hook & Inciting Incident", "start_seconds": 0, "end_seconds": 5, "snyder_beat": "Opening Image", "mckee_beat": "Inciting Incident", "purpose": "string", "initial_value": "string"}
  ],
  "progressive_complications": ["string"],
  "expectation_reality_gap": {"expectation": "string", "reality": "string", "all_is_lost_moment": "string"},
  "final_image": "string",
  "value_shift": {"from": "string", "to": "string", "meaning": "string"},
  "script_segments": [
    {"id": "segment_01", "beat_id": "beat_01", "spoken_text": "string", "on_screen_text": "string", "delivery_note": "string", "estimated_seconds": 5}
  ],
  "payoff": "string",
  "estimated_total_seconds": 60
}
```

Required phase windows:
- `hook_inciting_incident`: 0–5 seconds.
- `relatable_setup_desire`: 5–15 seconds.
- `fun_games_complications`: 15–35 seconds.
- `all_is_lost_gap`: 35–50 seconds.
- `final_image_value_shift`: 50–60 seconds.

The Story Engine must not force a plot twist when the selected idea does not support one. The gap may be a factual revelation, failed expectation, consequence, or meaningful contrast, provided it is grounded in the selected idea and its sources.

## 4. Direction content

```json
{
  "creative_approach": "string",
  "audience_perspective": "string",
  "emotional_arc": [
    {"id": "emotion_01", "label": "curiosity", "purpose": "string"}
  ],
  "pacing_strategy": "string",
  "performance_notes": "string",
  "visual_grammar": "string",
  "information_reveal_strategy": "string"
}
```

## 5. Storyboard content

```json
{
  "scenes": [
    {
      "id": "scene_01",
      "order": 1,
      "purpose": "string",
      "script_segment_ids": ["segment_01"],
      "estimated_seconds": 4,
      "shots": [
        {
          "id": "shot_01",
          "order": 1,
          "purpose": "string",
          "visual_action": "string",
          "subject": "string",
          "composition": "string",
          "camera_framing": "close_up",
          "camera_movement": "static",
          "on_screen_text": "string",
          "continuity_notes": [],
          "reference_asset_ids": []
        }
      ]
    }
  ]
}
```

## 6. Editing blueprint content

```json
{
  "timeline": [
    {
      "id": "edit_01",
      "shot_id": "shot_01",
      "start_seconds": 0,
      "duration_seconds": 4,
      "cut_intent": "immediate_hook",
      "transition": "hard_cut",
      "emphasis": "high"
    }
  ],
  "pacing_curve": "fast_slow_fast",
  "retention_beats": [],
  "estimated_total_seconds": 60
}
```

## 7. Cinematography content

```json
{
  "visual_identity": {
    "palette": ["#000000"],
    "lighting_motivation": "string",
    "texture": "string",
    "environment_rules": []
  },
  "shot_guidance": [
    {
      "shot_id": "shot_01",
      "framing": "close_up",
      "lens_intent": "intimate perspective",
      "movement": "static",
      "lighting": "soft motivated key",
      "color_notes": "string"
    }
  ]
}
```

## 8. Sound blueprint content

```json
{
  "voice_direction": {
    "delivery": "string",
    "emotion": "curious",
    "pace": "natural",
    "pronunciation_notes": []
  },
  "music_direction": {
    "mood": "string",
    "energy_curve": "string",
    "usage_notes": "direction only; not a cleared asset"
  },
  "cues": [
    {
      "id": "cue_01",
      "scene_id": "scene_01",
      "shot_id": "shot_01",
      "type": "sfx",
      "description": "string",
      "start_seconds": 1.2,
      "duration_seconds": 0.8,
      "priority": "supporting",
      "asset_id": null,
      "rights_status": "not_applicable_until_asset_selected"
    }
  ]
}
```

## 9. Validation rules

- All referenced scene, shot, beat and segment IDs must exist in the same applicable version.
- Durations must be positive and total duration must reconcile within a documented tolerance.
- Timeline intervals must not be negative; overlaps must be explicit.
- An asset reference must resolve to a private asset record with source and rights metadata.
- Unknown rights status blocks representing an asset as cleared for production.
- Text fields have configurable length limits to prevent oversized model output.
- Validate enums and reject unknown critical fields unless a compatible schema version explicitly allows them.
- Do not accept model-provided owner IDs or approval claims as authorization; server assigns actor and approval metadata.
