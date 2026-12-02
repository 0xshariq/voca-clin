# Phase 5 foundation-only scope

- **Status:** Approved and complete for the narrowed foundation milestone (2026-12-02)
- **Decision owner:** Product owner, confirmed in v0 on 2026-12-02
- **Affected phase:** Phase 5 — profile, consent and reference-data foundation

## Decision

Phase 5 delivers profile/preferences and consent-history foundations, plus the canonical reference-data model and repository. Do not publish seed values for the open launch catalogs in SPEC-01 through SPEC-04. Goal creation and other data-dependent goal flows are explicitly deferred to a later reviewed phase; Phase 5 is complete against this narrower scope, not against the previously broader goal-workflow criteria.

No optional consent grants/toggles are enabled in this phase. Institution sharing, AI language feedback and email reminders have no approved purpose/notice/service in this scope. Keep consent records purpose/category-specific and append-only; do not expose or enable optional grants until a real purpose, data category, user-facing notice and available service are approved.

The learner profile screen is limited to editable display name, identity-provider-managed email, the currently supported English interface, and explanatory privacy/gating states. Profession/specialty selection, learning-language/level selection, account deletion, photo upload, goal management, optional processing and reminder controls remain unavailable.

## Consequences

- Reference-data categories and storage/query operations exist, but no production catalog item is seeded. Tests use clearly marked values only in isolated test databases.
- SPEC-01 through SPEC-04 remain open and gate the later goal/catalog workflow, not this foundation milestone. The later phase assignment must be reviewed before those workflows are started.
- Scope section 11.5 names `/learn/profile`, while the UX inventory maps the provided Profile & Settings design to `/learn/settings`; the screen uses the design-inventory route, `/learn/settings`, as the canonical URL.
- Consent grants require an injected active-purpose reader that validates both purpose and data category. No approved-purpose catalog or runtime is wired in this phase, so no UI or production path can grant optional consent.
- The Phase 5 migration is defined and tested against isolated databases, but has not been run against the shared development database. The chosen safety measure is a repository-level gate: `ProfileMongoRepository.getOrCreate` refuses profile access or creation until the exact unique `unique_profile_user` index is present. Before creating that index, identify and resolve duplicate profile rows by `userId`; also complete target verification and backup/recovery preflight. The settings route may be deployed, but it cannot create or retrieve profiles until the index exists. The consent sequence backfill and index creation use a database-level gate: appends acquire short-lived write permits, the migration blocks new permits and drains active writers before backfilling, and the gate remains closed if migration work fails. Recovery must stop the failed runner, verify active writer count is zero, repair/re-run the same migration, and only then reopen consent writes. The product owner conditionally authorized the shared-development run, but these operational prerequisites are not established here, so it remains a separate unrun operation.
