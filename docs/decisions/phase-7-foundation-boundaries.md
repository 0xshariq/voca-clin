# Phase 7: Approved foundation boundaries

- **Status:** Bounded backend foundation complete; the full phase remains in progress
- **Decision owner:** Product owner
- **Approval type:** Product scope and implementation boundaries
- **Recorded:** 2026-12-10
- **Affected scope:** `scope.md` §13.1–13.8

## Approved implementation

- Record neutral content ownership, source, permitted-use and permission-evidence metadata. Do not invent licence wording or represent metadata as legal approval.
- Implement generic content review records, decisions, publication eligibility and lifecycle transitions. Do not configure reviewer staffing, review dimensions or service-level targets.
- Prevent the user who submitted a review from deciding that same review. This safeguard does not approve an editorial staffing model or replace the detailed staff permission matrix.
- Bind review, rights evidence and publication decisions to exact content-version references. Content payloads and version ownership remain with their owning modules.
- If the final recorded rights evidence for a currently published version is revoked, atomically unpublish that version and append a publication decision and audit records in the same transaction. If another active rights record still covers that exact version, leave it published.
- Implement curriculum hierarchy and versioned structures. A revised curriculum is a new draft version; only published curricula are returned as available.
- Require recorded rights evidence for the exact curriculum version, an approved governance review for that version, and published referenced content before curriculum publication.
- Use separate `/admin/content` and `/admin/curriculum` route boundaries when the protected screens are later approved.
- Provide only a provider-neutral object-storage port in this implementation boundary.

## Explicitly deferred

- **LEG-01:** Rights metadata is not licence wording or activation. Legal approval of creator licensing and permissions remains required before rights are relied on as a legal basis.
- **SPEC-08:** Review staffing, content-type-specific dimensions and editorial service levels remain unresolved. The generic review foundation does not claim editorial readiness.
- **SPEC-26:** The Platform Operations role/permission matrix remains open. Protected editorial screens, route handlers and server actions are not implemented until staff access is approved.
- Storage-provider selection, temporary upload/download URL issuance, file types and limits, validation, quarantine, processing and controlled delivery remain deferred until their provider and security policies are approved. Vercel Blob, private storage, MongoDB metadata, authenticated delivery, the proposed file allowlist and 100 MB limit are recommendations only; the size limit and retention/quarantine periods are not approved policy.
- Vercel Daemons (APP-05), Vercel Queues with BullMQ + managed Redis as a possible fallback (APP-06), and Vercel Workflow SDK (SPEC-25) are candidate technical recommendations only. Company infrastructure approval is required before implementing provider-specific integrations. No worker, queue or workflow-engine implementation is included.
- LEG-01 remains deferred. No legal licence wording or rights activation is inferred from this technical foundation.
- No migration has been run against a shared development or production database. Running Phase 7 migrations remains a separate operational action requiring target verification and preflight.

## Consequences

- The approved backend foundation scope is complete. This does not satisfy all Phase 7 exit criteria or establish editorial readiness.
- The proposed review roles and dimensions are not an approved staffing model or configured content-type policy. Staffing and service levels remain deferred; no guaranteed review turnaround is implied.
- The database migration is repeatable and covered by isolated integration tests, but documentation and passing tests do not authorize execution against a shared database.
- Phase 7 must not be marked complete until the deferred work is separately reviewed and approved, implemented, and verified against `scope.md` §13.8.

## Verification

- `pnpm test`: 125 unit and module-integration tests passed.
- `pnpm test:database`: 30 isolated MongoDB integration tests passed.
- `pnpm typecheck`, `pnpm lint` and `pnpm build` passed.
- No migration was executed against a shared database.
