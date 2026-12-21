# Implementation Roadmap & Verification Plan

**Status:** Proposed; no implementation authorization is implied.

## Phase 0 — Blueprint review and decisions
- Review product foundation, technical architecture, UI blueprint and artifact contracts.
- Resolve framework, backend/account, auth, model strategy and preview environment.
- Produce visual direction sample and approve design tokens.
- **Exit gate:** user explicitly approves the stack and Phase 1 scope.

## Phase 1 — Safe application shell
- Create app scaffold, lint/typecheck/test/build scripts.
- Responsive shell, navigation, dashboard empty state and project creation UI.
- Use mock/local fixtures only until backend is approved.
- **Tests:** build, lint, typecheck, component tests, mobile/desktop smoke.
- **Exit gate:** preview UI review; no production or database writes.

## Phase 2 — Secure project foundation
- Implement auth and owner-scoped project CRUD only after provider/account approval.
- Add database schema in a clearly isolated preview database/branch.
- Add RLS and cross-user denial tests.
- **Tests:** unauthorized access, owner isolation, CRUD, deletion/export behavior.
- **Exit gate:** security review and explicit approval before any shared/production data.

## Phase 3 — Story Engine vertical slice
- Brief editor, structured Story Engine adapter, draft result, editable script, version history.
- Cost/usage guard and provider disclosure before live AI calls.
- **Tests:** schema validation, retry/idempotency, malformed output, preservation of previous version.
- **Exit gate:** end-to-end preview demonstration and user acceptance.

## Phase 4 — Direction and Storyboard
- Direction output, scene/shot IDs, storyboard editor, scoped revisions.
- **Tests:** script coverage, stable IDs, no mutation of unselected content.
- **Exit gate:** continuity and revision test suite passes.

## Phase 5 — Visual, Edit and Sound Plans
- Moodboard/reference handling, shot visual guidance, timing editor, sound cue plan.
- Asset upload only after private storage and rights metadata are approved.
- **Tests:** file validation, rights-state blocking, timeline consistency and cue references.
- **Exit gate:** all plans reconcile with current storyboard version.

## Phase 6 — QC, approval and handoff
- Deterministic QC, warnings, immutable approvals and JSON/Markdown handoff.
- **Tests:** blocked approval, stale dependency invalidation, package manifest reproducibility.
- **Exit gate:** complete approved pre-production package generated in preview.

## Verification matrix

| Area | Required evidence |
|---|---|
| Build health | Successful reproducible build |
| Type safety | Typecheck passes |
| Code quality | Lint passes |
| Unit/component | Automated test report |
| Workflow | End-to-end brief-to-handoff test |
| Revision safety | Unselected approved content unchanged |
| Authorization | Cross-user access denied |
| Data integrity | Version and foreign-key consistency |
| UI | Desktop and mobile viewport smoke tests |
| Resilience | Retry, duplicate request and network failure tests |
| Cost | Provider limits and per-run usage visible |
| Security | Secret scan, dependency review, upload and RLS checks |

## Operational boundaries

- Use feature branches and preview deployments only.
- Do not run migrations against production or a shared database without explicit approval.
- Do not merge pull requests without explicit approval.
- No paid service, plan, API, or upgrade without explicit approval.
- Keep secrets out of Git and browser bundles.
- Keep preview credentials and data separate from production.
- Record deployment URL, commit, test evidence and rollback method for each preview release.

## Definition of ready for Phase 1

- User accepts the proposed technology stack and UI direction.
- No unresolved decision requires a paid service or production resource.
- Preview-only implementation target is identified.
- Scope is limited to shell and mock/local project flow.
- Acceptance checks and rollback approach are agreed.
