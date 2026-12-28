# Phase 14A — Platform Operations, Trust & Safety and remaining foundations

**Status:** Implementation in progress on `phase-14a-implementation` (2026-12-28)
**Owner:** Product owner
**Approval date:** 2026-12-28
**Scope:** `scope.md` Phase 14A (A1–A14)

This record captures the product-owner decisions supplied on 2026-12-28 for Phase 14A,
the exact amendments, and the boundary actually implemented. Phase 14B remains a
planning baseline only; no Phase 14B capability, collection, route or integration is
implemented here.

## 1. Decisions approved

| Area | Approved decision |
| --- | --- |
| A1 | Seven-role capability matrix; every protected operation authorized server-side; navigation never substitutes for authorization; PO no automatic private learner-data access; PA cannot change PO/PA authority through ordinary role management; SS gets minimum account lookup only; OA has no security/enforcement/raw learner-data access; Auditor read-only + separate oversight operations; high-impact actions always independently approved; no role bypasses tenant, audit, data-access or approval rules. |
| A1a | Individual grants/restrictions: defined scope, documented reason, expiration on grants; restrictions outrank grants; no self-granting; security-sensitive grants need independent approval; auditable and revocable; last active PO invariant preserved. |
| A1b | Multiple compatible roles allowed; Auditor strictly separated from all six operational roles; independence evaluated against the authenticated individual. |
| A1c | On-demand access reviews + quarterly review responsibility records; overdue reviews never auto-revoke valid access; explicit restrictions, revocations and grant expiry apply immediately at evaluation. |
| A2a | Option A: Clerk identity + VocaClin-managed pending staff record. Invitation created by authorized staff, single-use, expiring, revocable, bound to intended verified identity; possessing the URL never grants authority; pending staff have no active permissions. No new staff auth system, no Clerk Organizations. |
| A2b | Option A: guarded, idempotent `scripts/bootstrap-platform-owner.ts` using existing Clerk identity, allowlisted email, initialization conditions, audit record, environment guard. Script implementation approved; execution against a persistent/production environment is **not** approved. |
| A2c | Staff suspension, access revocation, role removal, grant termination, session revocation (through provider where required), historical preservation; staff offboarding alone never permanently disables a personal learner account; no hard deletion of staff governance history. |
| A3a | Passkeys/WebAuthn preferred and TOTP accepted; at least one approved factor + required assurance; SMS-only or email-OTP-only insufficient for staff; not both factors at once; staff access depends on verified assurance, not factor existence; actionable configuration/reauthentication state. |
| A3b | Prefer Clerk recovery codes; single-use; no recovery secrets in logs/audit; auditable events; recovery never permanently exempts staff MFA — fresh authentication and factor verification resume the gate. Where the provider cannot support a guarantee, document the limitation and keep the gate. |
| A3c | Self-service provider recovery; staff-assisted recovery for non-privileged staff; privileged recovery needs an authorized independent reviewer, session revocation (provider), fresh sign-in and restored MFA assurance; no self-approval; no insecure bypass when no eligible reviewer exists. |
| A3d | Staff inactivity 15 min (warn 2 min), staff absolute 12 h (warn 15 min), learner inactivity 30 min (warn 5 min), learner absolute 30 days (warn 24 h). Frontend warnings are informational; the backend is authoritative. |
| A3e | Meaningful activity = legitimate user-initiated operations only; polling, background refresh, heartbeats, static assets and repeated automatic requests never reset inactivity; meaningful activity resets only inactivity; no unrestricted heartbeat endpoint. |
| A3f | Sensitive reauthentication window: 5 minutes, computed from the last qualifying authentication verification. |
| A3g | Application-side enforcement plus documented supported Clerk configuration; never depend exclusively on dashboard settings; live provider configuration changes remain a separate operational action. |
| A4a | Option A, Ed25519 asymmetric checkpoint signing keys held only in server-side configuration, key IDs, rotation with preserved historical public keys, no keys in audit records/logs/Blob; production key provisioning is **not** authorized. |
| A4b | Hourly target cadence supported; until a production scheduler is approved: authorized manual checkpoint generation, isolated tests, integrity checks independent of frontend activity; scheduler capability is distinguished from a deployed scheduler. |
| A4c | No automatic deletion during Release 1 pending LEG-02; preserve records, checkpoints and anchors; minimize sensitive audit content; no destructive retention jobs. |
| A4d | Private Vercel Blob storage behind `ExternalAuditAnchor`; private access only; unique non-overwriting anchor writes; chain + signature verification; detects missing/altered/inconsistent anchors; no secrets or unnecessary learner data. No WORM/immutability/regulatory compliance claim. |
| A4e | On-demand verification, daily verification capability when scheduling exists, fail-closed behavior: record and surface failure, open incident + audit-review item, block new critical/high-impact operations whose integrity cannot be established, preserve evidence, notify authorized staff, independent verified resolution; read-only investigation/denial/containment remain possible; no silent repair or bypass. |
| A4f | Seven audit categories, one primary category per event. |
| A4g | Automatic review triggers: emergency access; privileged C–F grants; audit integrity failure; ≥3 denied privileged-access attempts by one actor in one hour; high-impact approvals and overrides; staff role changes involving Owner/Admin. Review flags are not enforcement. |
| A5a | Two-person control: requester + one separate independently authorized approver, holding the specific approving capability; protected Owner/Admin changes never gain approval authority implicitly; operation stays blocked when no eligible approver exists. |
| A5b | Approval expiry: 72 hours; expired requests cannot be approved or executed or silently renewed; new request needs its own reason and review; history preserved. |
| A5c | Explicit authorized execution after approval: validate reference, exact action/target/version/scope, revalidate permissions and domain restrictions, check validity, prevent replay, execute with audit; materially changed action needs new approval. |
| A5d | No eligible approver → keep pending until one is available or the request expires; no fallback/self/automatic approval. |
| A5e | Conflict rules: no self-approval; investigators cannot approve access for their own cases; role changes don't launder independence; appeal reviewers independent of the original decision; no approval of changes that increase the approver's own authority; corrective-action verification independent of the actor. |
| A6a | Six-category learner-data taxonomy with R1 boundaries (A aggregates; B account identifiers minimum necessary; C learning metadata case-specific; D assessment/credential records more restrictive; E case-scoped; F unavailable in R1). |
| A6b | Max grant durations B 24 h, C 72 h, D 24 h, E 7 days (relevant open case only), F none; shortest required duration; view only; no modification, deletion, download, export, sharing or impersonation through the workflow. |
| A6c | Option A dual approval: one requester + one independent approver, separately authenticated/authorized. |
| A6d | PO/PA/TSO may request; SS only with a legitimate support-case context; PO/PA/TSO may approve only with the category capability; approver cannot be requester or assigned investigator; grant names the particular recipient; approval grants access to nobody else. |
| A6e | Learner-facing privileged-access transparency **deferred**; internal access records maintained for a future feature. |
| A6f | Early revocation/termination on expiry, manual revocation, staff suspension/deactivation, role/capability loss, case closure, loss of required condition, platform security restriction; revalidate on every protected request; background delay never extends access. |
| A7 | Emergency access: PO/PA/TSO with explicit capability; max 4 h; minimum scope; no self-grant; mandatory reason; independent retrospective review within 24 h by an independent authorized PO or Auditor; Category F prohibited; server-enforced expiry; no unrestricted export/destructive/unauthorized modification; irreversible prohibited operations remain prohibited; every invocation/access/expiry/review audited; unreviewed access stays visible. |
| A8 | Trust & Safety: authenticated report intake from learners, authorized institution users and staff-recorded reports (no anonymous public form); seven categories; evidence metadata/references only (R08 closed); enforcement per owning module with independent approval where listed; 14-day appeal window with independent reviewer; case-scoped internal and recorded external communications (no false delivery claims; email gated by B4); preserve history pending LEG-02. |
| A9 | P0–P3 priorities without SLA guarantees; manual due dates; work queues with manual and event-generated idempotent tasks, individual/shared queues, handoffs, append-only history; manual recurring-responsibility templates (automated recurrence gated by C1); manual incident, change, release and readiness records with no Vercel API integration; approved operational settings only, independently approved and audited; versioned procedures activated only after independent approval; procedures are documentation, not scripts. |
| A10 | Five review dimensions (accuracy, clinical safety, language quality, accessibility, rights/attribution) with recorded outcome and notes or a justified not-applicable; LEG-01 remains closed; governance of existing platform-owned resources; explicit institution examination authorization record UI deferred from Phase 13; publication/unpublication/retirement require independent two-person approval for the exact version. |
| A11 | `/admin/credentials` within Phase 12 boundaries; role responsibilities per matrix; status transitions active→suspended/revoked, suspended→active/revoked, revoked terminal with documented reason, independent approval and complete history; corrections limited to neutral presentation errors; external claims remain self-reported and unverified. |
| A12 | Aggregated analytics for PO/PA/TSO/CAA/OA/AUD (read-only for AUD, none for SS); minimum cohort threshold 5 for granular breakdowns with suppression and insufficient-data state; individual-level reports only through privileged access; exports/PDF/CSV/bulk download/sharing denied in backend capabilities; activity monitoring events viewable by PO/PA/TSO/AUD (OA aggregates only); permission-filtered global staff search with authorization applied before results/counts/snippets. |
| A13 | Approved routes `/admin`, `/admin/users`, `/admin/organizations`, `/admin/content`, `/admin/examinations`, `/admin/credentials`, `/admin/trust-safety`, `/admin/activity`, `/admin/analytics`, `/admin/audit`, `/admin/approvals`, `/admin/settings` (+ nested details and `/admin/settings/staff`), reusing the design system and shell; loading/error/empty/restricted/unavailable states; no non-functional controls, invented workflows or fake operational data. |
| A14 | Code-only migrations via `db:migrate:phase14a` with `PHASE14A_MIGRATION_ENVIRONMENT` guard, idempotent, isolated test databases only; preserve historical staff, role, grant, restriction and offboarding records pending LEG-02. |

## 2. Implemented permission matrix (A1 baseline)

Staff roles are collections of explicit capabilities. Every capability below has scope
`platform`. The engine additionally enforces Auditor read-only (`read` capability only),
deny-by-default for missing capabilities, active staff status, MFA assurance, and
grant expiry/restriction precedence.

| Capability code | Kind | PO | PA | TSO | CAA | SS | AUD | OA |
| --- | --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `staff.read` | read | ✓ | ✓ |  |  |  | ✓ |  |
| `staff.manage` | write | ✓ | ✓ |  |  |  |  |  |
| `staff.owner_manage` | manage-access | ✓ |  |  |  |  |  |  |
| `access_review.manage` | write | ✓ | ✓ |  |  |  |  |  |
| `approvals.request` | write | ✓ | ✓ | ✓ | ✓ | ✓ |  |  |
| `approvals.read` | read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `approvals.decide` | approve | ✓ | ✓ | ✓ | ✓ |  |  |  |
| `privileged_access.request` | write | ✓ | ✓ | ✓ |  | ✓ |  |  |
| `privileged_access.approve` | approve | ✓ | ✓ | ✓ |  |  |  |  |
| `emergency_access.invoke` | manage-access | ✓ | ✓ | ✓ |  |  |  |  |
| `emergency_access.review` | approve | ✓ |  |  |  |  | ✓ |  |
| `trust_safety.read` | read | ✓ | ✓ | ✓ |  | ✓ | ✓ |  |
| `trust_safety.triage` | write |  |  | ✓ |  | ✓ |  |  |
| `trust_safety.investigate` | write |  |  | ✓ |  |  |  |  |
| `trust_safety.decide` | approve | ✓ |  | ✓ |  |  |  |  |
| `audit.read` | read | ✓ | ✓ |  |  |  | ✓ |  |
| `audit.integrity.manage` | write | ✓ |  |  |  |  |  |  |
| `audit.findings.manage` | write |  |  |  |  |  | ✓ |  |
| `audit.corrective.verify` | approve |  |  |  |  |  | ✓ |  |
| `analytics.read` | read | ✓ | ✓ | ✓ | ✓ |  | ✓ | ✓ |
| `activity.read` | read | ✓ | ✓ | ✓ |  |  | ✓ |  |
| `users.read` | read | ✓ | ✓ |  |  | ✓ |  |  |
| `users.manage` | write | ✓ | ✓ |  |  |  |  |  |
| `organizations.read` | read | ✓ | ✓ |  |  |  |  |  |
| `organizations.manage` | write | ✓ | ✓ |  |  |  |  |  |
| `content.governance` | write | ✓ |  |  | ✓ |  |  |  |
| `content.publish.approve` | approve | ✓ |  |  | ✓ |  |  |  |
| `examinations.governance` | write | ✓ |  |  | ✓ |  |  |  |
| `credentials.read` | read | ✓ | ✓ |  | ✓ |  | ✓ |  |
| `credentials.lookup` | read |  |  |  |  | ✓ |  |  |
| `credentials.manage` | write | ✓ | ✓ |  | ✓ |  |  |  |
| `credentials.approve` | approve | ✓ | ✓ |  | ✓ |  |  |  |
| `operations.read` | read | ✓ | ✓ |  |  |  | ✓ | ✓ |
| `operations.manage` | write | ✓ | ✓ |  |  |  |  | ✓ |
| `settings.read` | read | ✓ | ✓ |  |  |  | ✓ |  |
| `settings.manage` | write | ✓ | ✓ |  |  |  |  |  |
| `search.staff` | read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

Individual grants may only carry non-security-sensitive codes (`grantable`), require a
documented reason and an expiration, and never grant protected roles or bypass
role-management. Restrictions always outrank grants.

## 3. Implementation map

Branch: `phase-14a-implementation` (from verified `main` at `477db68`).

### Modules and files (implemented)

- **Identity & sessions** (`src/server/modules/identity-access/`)
  - `domain/authentication-security-policy.ts`: approved warning lead times, 5-minute
    sensitive reauthentication window, approved/insufficient staff MFA factors.
  - `domain/session-policy.ts`: authoritative `evaluateSession` (inactivity/absolute,
    warnings), `hasFreshSensitiveReauthentication`, meaningful vs non-meaningful
    activity kinds.
  - `application/session/record-meaningful-activity.ts`,
    `ports/meaningful-activity-repository.ts`,
    `infrastructure/persistence/mongodb/meaningful-activity-mongo-repository.ts`
    (+ migration): only user-initiated kinds reset inactivity; absolute lifetime is
    never extended; no heartbeat endpoint exists.
  - `application/authorization/evaluate-staff-access.ts`: server-side staff gate
    (actor, session limits, mandatory MFA assurance, specific capability, fresh
    MFA for sensitive operations) with restricted-state outcomes.
  - `ClerkAuthenticationProvider` and `resolveAuthenticatedActor` now carry session
    id, session start and second-factor age; `AuthIdentityRepository.findByUserId`
    supports provider session revocation.
- **Platform Operations** (`src/server/modules/platform-operations/`)
  - `domain/staff-governance/permission-catalog.ts`: approved capability definitions
    (scope `platform`, capability kind, security-sensitivity, grantability) and the
    seven-role baseline; `StaticStaffPermissionCatalog` implements the Phase 4
    catalog port.
  - `domain/staff-governance/role-combinations.ts`: Auditor absolute separation.
  - `domain/staff-governance/staff-invitation.ts`: single-use, expiring (≤14 days),
    revocable invitations bound to a matching verified email; only token hashes are
    stored.
  - `domain/staff-governance/individual-grant.ts`: non-security-sensitive grants
    only, documented reason, required expiration (≤30 days), no self-granting,
    explicit revocation/lift, restrictions outrank grants in the existing engine.
  - `domain/staff-governance/access-review.ts`: quarterly review records, findings,
    corrective actions, overdue flagging (never auto-revokes).
  - `domain/approvals/approval-request.ts`: 10 approved approving-operation types,
    72-hour request and execution freshness, self/conflict/capability checks, exact
    payload fingerprint, explicit execution validation and replay prevention.
  - `domain/privileged-access/privileged-access.ts`: A–F taxonomy and durations,
    Category F unavailable, case-scoped C–E, view-only revalidated grants,
    4-hour emergency access with 24-hour independent retrospective review.
  - `domain/operations/operational-records.ts`: P0–P3 work items with idempotency
    keys and append-only history, incidents, change requests, releases with manual
    readiness/deployment history, versioned procedures with author-independent
    activation.
  - `domain/settings/platform-setting.ts`: allowlisted editable settings only
    (support contacts, maintenance notice text/flag, display label).
  - `domain/analytics/cohort-suppression.ts`: threshold of 5 with suppression that
    resists reconstruction from totals.
  - Application use cases: `manage-staff.ts`, `review-access.ts`,
    `manage-approvals.ts`, `manage-privileged-access.ts`, `manage-operations.ts`.
  - MongoDB repositories + migrations for staff governance, approvals, privileged
    and emergency access, work items, incidents, changes, releases, procedures and
    settings entries; `StaffAccessPolicyProvider` and effective-permission engine
    extended so the Auditor keeps read-only operations plus only the three approved
    oversight capabilities (`audit.findings.manage`, `audit.corrective.verify`,
    `emergency_access.review`).
- **Trust & Safety** (`src/server/modules/trust-safety/`): report intake
  (authenticated learner/institution or staff-recorded, no anonymous form), seven
  categories, case lifecycle with append-only history, metadata-only evidence
  references (R08 stays closed), communications that never claim external
  delivery, enforcement operations (high-impact ones require an executed approval),
  14-day appeal window measured from availability, independent reviewer rules,
  preserved history.
- **Audit & Oversight** (`src/server/modules/audit-oversight/`): seven categories
  mapped to one primary category per action namespace; Ed25519 checkpoint signer
  with key IDs, rotation and historical public-key verification; private Vercel
  Blob external anchor (`@vercel/blob`, `access: "private"`, non-overwriting);
  signed checkpoints; on-demand generation/verification; fail-closed guard;
  findings/corrective actions with independent verification; automatic review-flag
  scanning with deduplicated triggers; integrity failure escalation to platform
  incident, finding and review flag.
- **Composition**: `composition/platform-operations.ts`,
  `composition/audit-oversight.ts`, `composition/staff-access.ts`,
  `composition/phase-14a-migrations.ts`; `scripts/migrate-phase14a.ts` and
  `pnpm db:migrate:phase14a` with the `PHASE14A_MIGRATION_ENVIRONMENT` guard;
  `scripts/bootstrap-platform-owner.ts` (guarded, idempotent first-owner
  bootstrap; not executed). The credentials administration gate now authorizes
  active staff holding `credentials.manage` (claim verification stays deny-all).
- **Platform Operations UI** (`/admin`, `/admin/approvals`,
  `/admin/approvals/[requestId]`, `/admin/users`, `/admin/users/[userId]`,
  `/admin/organizations`, `/admin/organizations/[organizationId]`,
  `/admin/content`, `/admin/content/[versionId]`, `/admin/examinations`,
  `/admin/examinations/[examinationId]`, `/admin/credentials`,
  `/admin/credentials/[credentialId]`, `/admin/trust-safety`,
  `/admin/trust-safety/[caseId]`, `/admin/activity`, `/admin/analytics`,
  `/admin/audit`, `/admin/audit/findings/[recordId]`, `/admin/settings`,
  `/admin/settings/staff`, `/admin/invitations/accept`): dark Platform Operations
  shell following the admin designs, capability-filtered navigation (never an
  authorization substitute), server-side gating per page, restricted states for
  unauthenticated/session-expired/MFA-required/re-authentication/forbidden,
  loading and error states, server actions with sensitive-operation fresh-MFA
  checks and audit recording. `/admin/*` is protected by Clerk middleware; staff
  authorization and session/MFA checks are enforced server-side on every page and
  action. No fabricated metrics, exports or non-functional controls are exposed.
- **Boundaries and caveats**: learner/institution Trust & Safety report intake has
  an authenticated server action and use case but no learner-shell screen (the
  approved route table covers staff routes only); `/admin/audit/[recordId]` is
  implemented as `/admin/audit/findings/[recordId]` for finding detail; governance
  listings for organizations/content/examinations are read-only in Phase 14A;
  institution examination authorization UI binding, content publication workflow
  screens and credential bulk operations remain owned by their modules and were
  not introduced here.

### Verification

### Verification record (2026-12-28)

Executed on `phase-14a-implementation` (from `main` at `477db68`):

| Check | Result |
| --- | --- |
| `pnpm exec biome check src tests scripts` | Clean — 758 files, no fixes applied |
| `pnpm exec tsc --noEmit` | Clean |
| `pnpm test` | 83 files, 361 tests passed |
| `pnpm test:database` (isolated `vc_test_*` MongoDB databases) | 20 files, 79 tests passed |
| `pnpm build` | Production build succeeded |

New Phase 14A tests added:

- `tests/unit/identity-access/session-policy.test.ts` — approved warning lead times,
  inactivity and absolute expiry, meaningful vs non-meaningful activity, fresh MFA,
  Auditor separation and non-grantable sensitive capabilities (uses the real
  `evaluateStaffAccess` gate).
- `tests/unit/platform-operations/phase14a-governance.test.ts` — permission matrix,
  Auditor separation, invitation rules, individual grants/restrictions, approval
  self/conflict/capability/fingerprint/execution rules, privileged-access category
  durations and emergency bounds, operational records, procedures, settings and
  analytics suppression.
- `tests/unit/trust-safety/trust-safety.test.ts` — report intake, case history,
  metadata-only evidence, delivery-honest communications, high-impact approval,
  appeal window and preserved history.
- `tests/unit/audit-oversight/phase14a-audit-integrity.test.ts` — canonical chain,
  Ed25519 checkpoints with key rotation and historical verification, external anchor
  tamper/missing detection, findings/corrective actions, review-flag deduplication
  and integrity-failure escalation.
- `tests/database-integration/platform-operations/phase14a-governance-flow.test.ts` —
  end-to-end MongoDB flows for invitations, protected role changes with approval,
  grants/offboarding history, dual-approval privileged access with revalidation and
  emergency review, Trust & Safety case/enforcement/appeal, and checkpoint
  signing/anchor verification/tamper escalation against isolated test databases.

Other verification performed: new route composition and server-side gating were
exercised through `next build` and the module/unit tests; the guarded migration
script was exercised only against isolated test databases; the guarded Platform
Owner bootstrap script was typechecked/linted only and not executed. Authenticated
staff browser E2E with real Clerk identities remains outstanding (C3).

## 4. Gates and exclusions that remain open

- **No production scheduler deployment.** Hourly checkpoint cadence and daily verification
  are implemented as authorization-checked, idempotent invocations; they are not a deployed
  scheduler. Automated quarterly access-review task creation remains gated (C1).
- **Ed25519 signing key provisioning** is server-side configuration only. Without
  configured keys, checkpoint signing fails closed and checkpoints are not produced.
- **No migration execution against development, shared, staging or production databases.**
  `db:migrate:phase14a` was only exercised against isolated test databases.
- **No live Clerk configuration changes** (session limits, MFA policy, recovery-code
  settings) were made; they are documented in `docs/development/phase-14a-operations.md`.
- **Email delivery (B4)** is not implemented; recorded external communications never claim
  delivery.
- **Authenticated staff E2E verification** with real Clerk staff identities is outstanding
  (C3); unauthenticated request-level checks and isolated tests only.
- LEG-01, LEG-02, LEG-05, SPEC-05, SPEC-06, SPEC-08, SPEC-09, SPEC-13, SPEC-15, SPEC-17,
  SPEC-18, SPEC-20, SPEC-22, SPEC-24, SPEC-25, SPEC-26 (resolved only for the Phase 14A
  routes implemented here), APP-05, APP-06, R08 and Category F remain open or closed as
  described above.
