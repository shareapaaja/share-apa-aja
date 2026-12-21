# Architecture Baseline

**Status:** Foundation v1.0 — technology choices intentionally not locked.

## 1. Proposed logical layers

1. **Experience layer** — responsive web workspace for brief, project navigation, editor, storyboard, moodboard and approvals.
2. **Workflow/API layer** — validates commands, authorizes ownership, orchestrates engine calls, records status and handles retries.
3. **Creative engine layer** — six bounded engines with typed input/output contracts.
4. **Domain layer** — projects, briefs, scripts, scenes, shots, artifacts, revisions, references, approvals and audit events.
5. **Asset layer** — private user/project references and generated previews, with metadata and rights notes.
6. **Quality layer** — deterministic validation plus AI-assisted critique; critical failures block approval.
7. **Observability layer** — structured logs, request IDs, latency, token/cost accounting where applicable, error and retry state.

## 2. Technology selection policy

Do not select a framework, database, model provider, hosting platform, or paid API merely because it is familiar. Evaluate candidates against:
- Free-first operating cost and clear quota limits
- Mobile-browser usability
- Security and private project data
- Structured output reliability
- Vendor portability and replaceable adapters
- Background work/retry needs
- Ease of preview deployment and rollback
- Licensing and data-use terms

A separate technical decision record (ADR) is required before locking a major dependency. No paid plan, paid API, or upgrade without explicit user approval.

## 3. Domain model (conceptual)

- **User** owns projects.
- **Project** contains the brief and all versioned creative artifacts.
- **BriefVersion** stores audience, goal, topic, tone, language, duration and constraints.
- **Artifact** is a typed, versioned engine result.
- **Scene** belongs to a storyboard version and has a stable logical identity.
- **Shot** belongs to a scene and has a stable logical identity.
- **ReferenceAsset** records storage pointer, source, owner, license/permission notes, verification date and checksum when applicable.
- **Approval** points to an exact artifact version and reviewer.
- **RevisionRequest** describes a scoped change and its dependencies.
- **AuditEvent** records consequential changes and state transitions.
- **EngineRun** tracks input versions, output artifact, status, retry and failure details.

These are logical entities, not an approved physical database schema. Do not create or migrate a database from this document alone.

## 4. Data and security baseline

- Every private record must have an owner scope.
- Enforce authorization server-side; never rely only on hidden UI controls.
- Apply row-level access controls where supported.
- Store uploaded assets privately; use short-lived signed access when needed.
- Validate file type, size and ownership on upload.
- Keep secrets server-side; never commit credentials or expose them to browser code.
- Do not send private project data to an external provider without a documented purpose and user-facing disclosure.
- Minimize retained personal data; provide a deletion path.
- Keep an audit trail for approvals, revisions and exports.
- Treat user-provided prompts, documents and references as untrusted content.

## 5. Engine orchestration

- Each run is idempotent where possible and has a unique request ID.
- Persist the input version references before execution.
- Use bounded retries with backoff; do not retry permanent validation failures.
- Keep draft output separate from approved output.
- Record provider/model and configuration metadata for reproducibility.
- Support provider adapters so a model can be replaced without changing domain contracts.
- If an engine fails, preserve the last valid artifact and show a recoverable status.

## 6. Deployment environments

Proposed environments: local development, preview, production. They must have separate configuration and credentials. Production is not part of the foundation implementation. Preview must not point at production data by accident.

## 7. Open architecture decisions

- Frontend framework and editor approach
- Backend/API and workflow execution model
- Database and object storage
- Authentication provider
- Model/provider strategy and free-tier limits
- Background job mechanism
- Export format for the handoff package

Each decision should be recorded with options, trade-offs, cost, security implications and rollback plan before implementation.
