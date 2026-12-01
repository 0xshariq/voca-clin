# Phase 5 foundation-only scope

- **Status:** Accepted for implementation scope
- **Decision owner:** Product owner selection recorded in v0 on 2026-12-01
- **Affected phase:** Phase 5 — profiles, consent, reference data and learning goals

## Decision

Implement profile/preferences and consent-history foundations, plus the canonical reference-data model and repository. Do not publish seed values for the open launch catalogs in SPEC-01 through SPEC-04. Keep goal creation and other data-dependent goal flows unavailable until those catalogs are approved.

No optional consent toggles are enabled in this phase. In particular, institution sharing, AI language feedback and email reminders are not authorized or available. Keep consent records purpose/category-specific and append-only, and default to no consent; do not expose a consent control until a real processing purpose, notice and available service are approved.

The learner profile screen is limited to editable display name, identity-provider-managed email, the currently supported English interface, and explanatory privacy/gating states. Profession/specialty selection, learning-language/level selection, account deletion, photo upload, goal management, optional processing and reminder controls remain unavailable.

## Consequences

- Reference-data categories and storage/query operations exist, but no production catalog item is seeded. The test suite uses clearly marked values only in disposable test databases.
- Phase 5 remains incomplete until the catalog decisions and remaining goal workflow acceptance criteria are approved and implemented.
- Scope section 11.5 names `/learn/profile`, while the UX inventory maps the provided Profile & Settings design to `/learn/settings`; the screen uses the design-inventory route, `/learn/settings`, as the canonical URL.
- Consent grants require an injected active-purpose reader that validates both the purpose and data category. No approved-purpose catalog or runtime is wired in this phase, so no UI or production path can grant optional consent; withdrawals remain append-only for existing grants.
- The Phase 5 migration is defined but is not run by this change. Migration execution still requires the separate target/backup/recovery review and approval recorded in the decision register.
