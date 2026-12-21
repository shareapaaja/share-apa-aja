# Quality, Security & Acceptance Criteria

**Status:** Foundation v1.0

## Product quality

- A creator can move from brief to a complete pre-production handoff without requiring a rendered MP4.
- The script, storyboard, visual direction, edit plan and sound plan agree with one another.
- Timing estimates are visible and reconciled.
- User can revise a selected part while preserving unrelated approved parts.
- Every artifact shows whether it is draft, under review, approved or superseded.
- Handoff is reproducible from the exact approved artifact versions.

## Safety and trust

- Never invent source facts, asset licenses, attribution requirements or provider capabilities.
- Clearly label AI-generated suggestions and unverified references.
- Do not imitate a living creator's exact style; use high-level visual attributes and user-owned references.
- Avoid deceptive hooks, fabricated testimonials, impersonation and misleading edits.
- Provide warnings for sensitive, harmful or legally risky content and require human review where appropriate.
- User content remains private by default.

## Security baseline

- Authentication required for private workspace access.
- Server-side authorization on every read/write operation.
- Owner-scoped data access and tests for cross-user isolation.
- Secrets only in server-side secret storage.
- Input validation and output schema validation at trust boundaries.
- Rate limits and abuse controls on expensive operations.
- Safe file upload validation and private object storage.
- No secrets, access tokens, or private user content in logs.
- Dependency and vulnerability review before deployment.
- Backup/restore and deletion behavior documented before production use.

## Acceptance gates for foundation

### Gate A — Product clarity
- [ ] Product goal, target user and MVP boundary documented.
- [ ] Six engine responsibilities and contracts documented.
- [ ] Workflow, revision rules and approval semantics documented.

### Gate B — Architecture readiness
- [ ] Logical domain model documented.
- [ ] Security/data boundaries documented.
- [ ] Technology decisions listed but not prematurely locked.
- [ ] No database migration or paid integration performed.

### Gate C — Implementation readiness
- [ ] User journeys and key screens mapped.
- [ ] Typed artifact schemas drafted.
- [ ] Preview-only development plan and rollback path documented.
- [ ] Test strategy covers workflow, revision, authorization and continuity.

## Definition of done for this documentation foundation

The foundation is complete when these documents are reviewed and accepted by the user. It does not mean the application, AI engines, database, authentication, deployment or MP4 production features have been implemented.
