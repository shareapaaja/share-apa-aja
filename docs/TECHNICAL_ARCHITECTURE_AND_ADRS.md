# Technical Architecture & Decision Records

**Document status:** Technical Blueprint v1.0 — proposed, not implementation authorization.  
**Parent baseline:** Product Foundation v1.0.

## 1. Architecture recommendation

Use a modular web application with clear boundaries between the creator workspace, workflow orchestration, AI providers, persistence, and private assets.

```text
Responsive Web App
  ├─ Project Workspace & Editors
  ├─ Workflow / Approval UI
  └─ Typed API Client
          │
          ▼
Application API / Orchestrator
  ├─ Auth & Owner Authorization
  ├─ Project / Artifact Services
  ├─ Engine Coordinator
  ├─ QC & Continuity Validator
  └─ Provider Adapters
       ├─ Story
       ├─ Direction
       ├─ Storyboard
       ├─ Editing Blueprint
       ├─ Cinematography
       └─ Sound Blueprint
          │
          ▼
Postgres + Private Object Storage + Job State
```

The diagram is logical. It does not prescribe a vendor or mean any service has been provisioned.

## 2. Provisional technology recommendation

| Area | Preferred starting point | Alternatives | Why / caveat |
|---|---|---|---|
| Web UI | React + TypeScript + Vite | Next.js | Fast, lightweight SPA suitable for an editor-style workspace. Next.js is stronger if server-rendered public pages become important. |
| UI styling | Tailwind CSS + accessible component primitives | CSS Modules | Consistent responsive UI and fast iteration; audit keyboard/focus/accessibility rather than relying on defaults. |
| Client data | TanStack Query + typed API client | Lightweight fetch hooks | Server state, caching and invalidation should be explicit; avoid duplicating database state in many components. |
| Validation/contracts | Zod + TypeScript types | JSON Schema/Ajv | Validate user input and every engine response at trust boundaries. |
| Database | PostgreSQL | Other managed Postgres | Relational integrity suits projects, versioned artifacts, scene/shot relationships and approvals. |
| Auth/storage | Supabase Auth + private Storage + RLS, subject to account/cost review | Cloudflare + managed Postgres/object storage | A coherent free-first candidate, but no project is selected and no database or storage changes are authorized. |
| Server/workflows | Server-side API and provider adapters; short jobs synchronous, long jobs queued | Cloudflare Workers/Queues or Supabase Edge Functions | Choose after quota, timeout, retry, secret handling and free-tier limits are verified. |
| AI integration | Provider-neutral adapter interface with structured outputs | Individual vendor SDKs behind adapters | Avoid coupling domain logic to one model vendor. |
| Testing | Vitest + React Testing Library + Playwright | Equivalent tools | Unit, component, end-to-end and mobile viewport coverage. |
| Handoff | Versioned JSON + Markdown; PDF only if later requested | DOCX | JSON is machine-readable; Markdown is portable and easy to inspect. |

**Important:** This is a recommendation for evaluation, not a locked stack. Verify current pricing, quotas, terms, regional availability and licensing immediately before selecting a provider. No paid API, paid tier, upgrade, or external account should be activated without explicit approval.

## 3. Application module boundaries

- `app-shell`: navigation, session, global notifications and responsive layout.
- `projects`: project list, create/archive, project settings.
- `brief`: brief editor and immutable brief versions.
- `story`: hooks, beats, script and dialogue/on-screen text.
- `direction`: narrative delivery, emotional arc and visual approach.
- `storyboard`: scene/shot list, shot detail, reference attachments.
- `visual-plan`: moodboard, palette, lighting, framing and continuity.
- `edit-plan`: timing, cut intent, transitions and pacing.
- `sound-plan`: VO, music direction, ambience and per-scene SFX cues.
- `quality`: deterministic checks, warnings and review queue.
- `handoff`: approved package preview and export.
- `platform`: auth, API client, storage, provider adapters, telemetry.

Modules communicate through typed application services. Avoid direct cross-module database writes from UI components.

## 4. Domain and persistence strategy

Start with a normalized relational core:
- users / identities (auth provider owns credentials)
- projects
- brief_versions
- artifacts (type, version, status, input version references)
- scenes and shots scoped to storyboard artifact versions
- reference_assets (private storage pointer and rights metadata)
- engine_runs
- revision_requests
- approvals
- audit_events

Use JSONB for flexible engine-specific content only where the schema is validated and versioned. Keep key relations, ownership, status, version numbers and timestamps in typed columns. Do not create one opaque JSON document as the entire application database.

Every private row must carry an owner scope or be reachable through a project with enforced owner authorization. Enforce Row Level Security and server-side authorization together. Test cross-owner access denial.

## 5. API and engine execution

- Browser calls application endpoints; it never receives provider secrets.
- API validates session, ownership, request schema, size limits and current artifact version.
- Engine coordinator builds a versioned context snapshot and records an EngineRun before calling a provider.
- Provider adapter requests structured output; schema validation runs before persistence.
- Invalid output is rejected or sent through a bounded repair attempt; never silently coerce malformed content into approved data.
- Persist draft output and warnings; user approval is a separate explicit command.
- Long-running jobs use a durable queue only after the free-tier and operational trade-offs are verified.
- Every command uses an idempotency key to avoid duplicate runs on retries or double taps.

## 6. Security and privacy controls

- Keep provider keys, database service credentials and signing secrets server-side.
- Do not expose service-role credentials to browser code.
- Use private buckets; short-lived signed URLs only when necessary.
- Validate upload MIME type, extension, file size and ownership; do not trust browser-supplied metadata.
- Apply per-user rate limits and per-run budget limits before AI calls.
- Avoid logging full prompts, private scripts, uploaded content or secrets by default.
- Record provider, model, prompt-template version and usage metadata without retaining unnecessary sensitive content.
- Make external data processing visible before sending project content to a model provider.
- Provide project export and deletion design before production.
- No analytics or advertising tracker by default.

## 7. Reliability and observability

Track request ID, project ID, artifact ID, engine, provider/model, duration, retry count, result state and sanitized error code. Avoid private content in logs.

Run states: `queued`, `running`, `succeeded`, `needs_review`, `failed_retryable`, `failed_terminal`, `cancelled`.

Retry only transient failures with bounded exponential backoff and jitter. Preserve the last valid artifact. Surface a clear recovery action to the user.

## 8. ADRs

### ADR-001 — React + TypeScript + Vite
- **Status:** Proposed.
- **Decision under consideration:** Use a React SPA for the authenticated creator workspace.
- **Reason:** Strong ecosystem for structured editors, responsive dashboards and modular feature areas.
- **Trade-off:** Public SEO pages would need a separate strategy or later framework decision.
- **Approval required:** Yes, before implementation.

### ADR-002 — PostgreSQL as domain store
- **Status:** Proposed.
- **Decision under consideration:** Use relational Postgres with explicit artifact versioning and owner-scoped rows.
- **Reason:** Strong relational integrity and JSONB flexibility.
- **Trade-off:** Requires careful schema design and RLS testing.
- **Approval required:** Yes, before provisioning or migrations.

### ADR-003 — Supabase as initial backend candidate
- **Status:** Candidate only; not selected.
- **Reason:** Auth, Postgres, private storage and RLS can reduce initial infrastructure complexity.
- **Open checks:** Existing account/project ownership, free quotas, region, backup/export, Edge Function limits, storage egress and pricing.
- **Approval required:** Explicit project/account selection and approval before connecting or mutating anything.

### ADR-004 — Provider-neutral AI adapters
- **Status:** Proposed.
- **Decision under consideration:** Keep prompts, provider SDKs and model-specific response handling behind adapters.
- **Reason:** Replaceable providers and clearer cost controls.
- **Approval required:** Architecture principle; no provider activated by this ADR.

### ADR-005 — No MP4 rendering in MVP
- **Status:** Accepted product constraint.
- **Decision:** Handoff package only; no rendering pipeline or social publishing in this phase.

## 9. Decisions that remain open

- Final framework and UI component library
- Exact database/backend account and region
- Authentication provider and recovery flow
- AI provider/model per engine and budget limits
- Background job service and quotas
- File size/format limits and retention policy
- Handoff export formats beyond JSON/Markdown
- Hosting and preview deployment route

Do not infer approval from this document. Record explicit approval in the decision log before implementation.


### ADR-006 — Preview AI provider for Share Apa Aja Story Engine
- **Status:** Implemented in Preview only; production adoption not approved.
- **Provider/model:** Cloudflare Workers AI with `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
- **Reason:** Runs behind a Cloudflare Pages Function without a third-party API key in the browser; the model supports JSON Mode and has a published 24,000-token context window.
- **Cost control:** Workers AI currently provides 10,000 Neurons/day free allocation. Preview endpoint uses a KV-backed cap of eight requests per UTC day and bounded output tokens. The cap is a preview safeguard, not a replacement for checking account billing plan or monitoring account-wide usage.
- **Security:** AI binding and KV quota binding are declared under Wrangler `env.preview`; production bindings are intentionally absent. Request body and field lengths are bounded; same-origin requests only; API fails closed if AI or quota binding is unavailable.
- **Data handling:** No database persistence; no external browsing. The selected idea metadata is sent to the model. Factual claims not supported by the supplied idea context must be flagged for verification.
- **Trade-offs:** Model output is validated and normalized, but JSON mode cannot guarantee perfect narrative quality. User review remains mandatory.
- **Rollback:** Revert the Preview branch commits and remove the Preview-only AI/KV bindings. Do not alter production.
