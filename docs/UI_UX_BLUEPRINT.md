# UI / UX Blueprint

**Status:** UI Blueprint v1.0 — proposed for review.  
**Primary design target:** Mobile-first, responsive web workspace for creators.

## 1. Experience principles

- The user should always know **what stage they are in, what is ready, and what needs attention**.
- One primary action per screen; secondary actions stay visually quieter.
- Keep AI output editable. Never make "Generate" equivalent to "Approve".
- Preserve work automatically where possible and show save/sync state clearly.
- Use progressive disclosure: simple defaults first, detailed controls when requested.
- Avoid dense desktop-only tables; scene and shot information must work on a phone.
- Make warnings actionable and link them to the affected scene, shot or artifact.
- Provide keyboard navigation, visible focus, semantic labels and adequate contrast.

## 2. Global navigation

### Desktop
- Left sidebar: Home, Projects, Templates (later), Settings.
- Project workspace top bar: project title, current status, version history, help.
- Project step navigation: Brief, Story, Direction, Storyboard, Visual Plan, Edit Plan, Sound Plan, QC & Handoff.
- Main canvas: current editor or review surface.
- Context panel: selected scene/shot details, references, warnings and history.

### Mobile
- Compact top bar with project title and save state.
- Primary workflow steps in a horizontally scrollable step strip with clear current/completed/blocked states.
- Main content in a single column.
- Bottom navigation for Home, Projects and current Project.
- Detail panels open as full-height sheets or dedicated pages, not tiny sidebars.
- Keep primary action visible without covering content; respect safe areas and virtual keyboard.

## 3. Screen inventory

| Screen | Main purpose | Primary action |
|---|---|---|
| Sign in / account recovery | Secure access | Continue |
| Home / dashboard | Recent projects and create entry point | New project |
| Project creation | Name, idea, platform, duration, language, audience | Create project |
| Project overview | Progress, latest artifacts, next recommended step | Continue workflow |
| Brief editor | Goal, audience, topic, tone, constraints, references | Save brief / Generate story |
| Story workspace | Hooks, beats, script, VO and on-screen text | Generate / Revise |
| Direction workspace | Emotional arc, pacing and delivery approach | Generate direction |
| Storyboard workspace | Scene list, shot list, shot details and visual refs | Generate storyboard |
| Visual Plan | Moodboard, palette, environment, framing and lighting | Generate visual plan |
| Edit Plan | Timing, cuts, transitions and pacing curve | Generate edit plan |
| Sound Plan | VO notes, music intent, ambience and per-scene SFX | Generate sound plan |
| QC & Handoff | Checks, warnings, approvals and package preview | Approve package / Export |
| Version history | Compare and restore artifact versions | Restore as new version |
| Project settings | Rename, archive, export/delete project | Save settings |

Templates, team collaboration, billing and public sharing are not MVP screens.

## 4. Core screen wireframes (structure only)

### Dashboard
```text
[Share Apa Aja]                         [Profile]
[New Project]
[Continue working]
  Project card — title / platform / progress / updated
[Recent projects]
  Project card
  Project card
[Help & workflow guide]
```

### Project overview
```text
[Project title] [Draft / In progress / Ready for review]
[Progress: Brief → Story → Direction → Storyboard → Plans → QC]
[Next recommended action]
[Latest artifacts]
[Warnings requiring attention]
[Version history]
```

### Engine workspace (consistent layout)
```text
[Step title] [Status] [Version]
[Input context / approved upstream versions]
[Editable output]
[AI suggestions / revision scope]
[Warnings and validation]
[Save draft] [Request revision] [Approve version]
```

### Storyboard (desktop)
```text
[Scene list] | [Selected scene / shot editor] | [Reference & continuity]
```

### Storyboard (mobile)
```text
[Scene cards]
[Selected scene]
  [Shot cards]
  [Shot detail]
  [Reference / continuity]
[Add shot] [Revise selected scene]
```

### QC & Handoff
```text
[Package readiness: Ready / Blocked]
[Critical issues] [Warnings] [Passed checks]
[Artifact version manifest]
[Human-readable package preview]
[Download JSON] [Download Markdown]
[Final approval]
```

## 5. Reusable UI components

- ProjectCard, ProgressStepper, StatusPill, SaveIndicator
- BriefFieldGroup, TonePicker, DurationControl, PlatformSelector
- ArtifactHeader, VersionSelector, VersionDiff
- HookCard, BeatTimeline, ScriptEditor
- SceneCard, ShotCard, ShotDetailEditor, ReferenceGallery
- MoodboardGrid, PaletteStrip, CameraDirectionCard
- TimingRuler, CutMarker, PacingCurve
- AudioCueCard, VoiceDirectionPanel, MusicMoodPanel
- QCIssueList, ApprovalPanel, HandoffPreview
- ConfirmDialog, UnsavedChangesGuard, ErrorRecoveryPanel

All controls require loading, empty, error, disabled and success states where applicable. Destructive actions require confirmation.

## 6. Artifact status language

- **Draft:** editable and not yet reviewed.
- **Generating:** an engine run is in progress.
- **Needs review:** output exists but needs user attention.
- **Approved:** the exact current version has explicit approval.
- **Blocked:** a required dependency or critical QC condition is unresolved.
- **Superseded:** a newer version replaced this one; history remains accessible.
- **Failed:** generation did not complete; preserve previous valid version.

Do not use color alone to communicate status; include text and icon/shape cues.

## 7. Interaction rules

- Generate creates a new draft version, never an implicit approval.
- Revise asks for a scope: selected text/beat, scene, shot, or whole artifact.
- Preserve unselected approved content.
- Before an upstream change, show which downstream artifacts may become stale.
- Approval binds to an immutable artifact version.
- If an approved dependency changes, show affected downstream artifacts as needing review.
- Autosave should debounce edits and display Saved / Saving / Offline / Failed.
- If network fails, keep local unsynced edits and provide retry; never imply server save succeeded.
- Confirm before archive/delete/restore operations.
- Show AI provider/cost notices before any operation that could incur a charge.

## 8. Visual direction

Proposed aesthetic: clean creative studio, calm neutral surfaces, strong typography, generous spacing, restrained accent color, clear hierarchy. Use visual previews to make storyboard and moodboard feel tangible without making the interface heavy.

Do not finalize brand colors, logo, font licensing or component library until the user reviews a visual direction sample. Accessibility contrast must be tested in both light and dark themes if both are offered.

## 9. MVP screen delivery order

1. App shell, auth state, dashboard and project creation.
2. Brief editor and project overview.
3. Story workspace and versioning.
4. Direction and storyboard.
5. Visual, edit and sound plans.
6. QC, approval and handoff.
7. Version compare/restore and robust recovery states.

This order is a proposed implementation sequence, not permission to start coding.
