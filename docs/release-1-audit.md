# VocaClin • Release 1 audit before Phase 9

19 December 2026 · Supplied snapshot · [Scope](../scope.md) · [Decision register](open-decisions.md)

> **Historical snapshot.** The [Phase 9 decision](decisions/phase-9-learning-progress.md) supersedes the implementation hold below for generic goals, factual evidence and prerequisite-aware paths. The current completion record is in [scope §27](../scope.md#27-phase-completion-record). The original findings remain here for traceability.

> **Design update, 22 December 2026.** The counts in the Phase 0 row below describe the earlier archive. The [current inventory](design-inventory.md) records 47 desktop/mobile pairs plus the design system. Course overview and lesson viewer now have dedicated references. The assessment list still leaves the exam player and private authoring without dedicated artwork. This update reviews artwork only and preserves the original implementation findings.

## Decision for review

Keep the recorded milestone decisions in §27. **Review Phase 9 now, hold implementation until approved.** Canonical competency identity and hierarchy are the smallest separable review. Do not connect evidence intake simply because an attempt has a completion timestamp. Resolve qualifying events, versioned mappings and retry behavior first. Goal-specific paths need an actual goal owner. Assignment and staff work can follow the existing order if dependent capabilities remain unavailable in the meantime.

The December 18 decision supersedes the earlier suggestion to leave the entire Phase 8 milestone open. No equivalent approval exists for treating outstanding capabilities as shipped. The following assessment concerns supplied files only. A missing production entry point means the snapshot cannot demonstrate that journey. It says nothing about separate company systems.

## Findings that affect the next implementation

### 1. Completion can be recorded without playable media

In `src/features/learning/components/activity-player.tsx`, listening and video render MediaUnavailable. The completion button checks pending changes and dirty response state. In `src/server/modules/learning/domain/activity/activity-attempt.ts`, isActivityResponseComplete accepts a null response for reading, listening, video and speaking practice. A direct domain check created fresh listening and video attempts and called completeActivityAttempt at each current revision with no response. **Both returned completed.** This was a domain test with synthetic inputs, not a live learner session. No approved live media catalog was established.

Before enabling these activities, decide whether a transcript or self-attestation is acceptable and what it demonstrates. Recommended interim rule for approval: prevent server completion of activities requiring unavailable playback, explain the restriction in the player, and exclude unverified historical completions from evidence. Preserve legitimate reading acknowledgments. Test direct action submission as well as the button. Speaking practice cannot establish pronunciation from a prompt alone.

### 2. Reading the catalog and supplying it are separate workflows

Trace `src/server/application/composition/learning-delivery.ts` from personal learn grant → published curriculum → each published content reference → exact registered activity version. An empty course, a non-learning reference or a missing mapping can exclude the whole course. The personal course reader also checks active enrollments for historical versions. The standalone reader can operate without an enrollment. Confirm which published items are independently discoverable before adding course-only or restricted content.

The learning repository has registerVersion and database tests invoke it. No application caller was found in src. The commercial module defines grantEntitlement, with no invoking workflow found in src. Governance publication alone cannot demonstrate that a new learner can get a grant and reach an activity. No manual database insertion should be counted as end-to-end readiness. Test an approved provisioning path, duplicate registration, mismatched versions, an expired grant, retirement and reopening an older authorized enrollment. Keep catalog examples out of production.

### 3. Evidence delivery needs recovery after a successful write

The learning application complete-activity-attempt operation verifies the exact version and uses updateIfRevision. It can return an already completed attempt on retry. The attempt repository port offers lookup, create-or-get and conditional updates. It provides no scan of eligible completions. No durable evidence handoff was found. A callback only on the first successful request can lose an event after commit, while a callback on every return can duplicate it.

For §15 review, choose an atomic event record or an owner-provided replayable completion reader, plus an idempotent consumer. Specify how to handle attempts completed before activation. Test process interruption immediately after commit, repeated intake, concurrent intake, and a later publication revision. One attempt may support several approved targets. Deduplicate each logical contribution without suppressing distinct targets. Keep raw responses and keys out of progress records. Neither design selects a queue provider.

### 4. Multi-goal attribution is undefined

LearningEnrolment has one nullable learningGoalId. The enrollment identity in enrol-in-learning-resource excludes the goal. The runtime supplies no goal reader, and the personal action has no goal parameter. ActivityAttempt carries an optional enrollment ID and no goal ID. A goal-free standalone attempt therefore has no inherent goal. Decide what happens if the learner enrolls twice with different goals, changes a goal or wants one attempt to support two goals. Keep the original context intact. Do not modify uniqueness or copy evidence into every goal by default.

### 5. Operational prerequisites and regression coverage

Phase 8 migration composition includes 6, 7 and learning. Phase 7 includes audit, curriculum and governance. Phase 4 additionally supplies identity and staff, and Phase 5 adds profile/consent. A successful Phase 8 command alone cannot establish a clean installation. See [local development](development/local-development.md). Verify replay, failed backfill recovery and exact required indexes before accepting a deployment. No migration was executed here.

The organization invitation acceptance repository handles seat contention. The existing database suite tests it. No durable audit call was located in the organization or learning modules comparable to the governance publication unit of work. Review which exposed changes qualify as consequential under §10.9 before enabling further privileged writes. For each such action, verify actor, tenant, outcome and fail-safe behavior when audit persistence fails. This is a classification and verification question, not a conclusion that every practice save needs staff audit.

## Phase-by-phase evidence

The status column describes support for the recorded boundary. Paths below use repository-relative suffixes. Test names identify evidence to inspect, including database suites that were not rerun.

| Phase | Evidence in this snapshot | Assessment and return check |
|---|---|---|
| 0 | AGENTS.md, scope §§1–5, docs/architecture, designs, open decisions | Baseline present. Updated 39 to 43 desktop references and retained 35 mobile. Phase review is incremental. No blanket approval for future phases. |
| 1 | package.json, pnpm lockfile, components.json, src/app, components/ui, app-shell.spec.ts | Single app and build verified. Responsive checks are historical. Worker index is empty. Treat it as a planned deployment. |
| 2 | env-schema.ts, api-error-mapping and logger tests, server/application/composition | Foundation present. Concrete composition now exists despite the historical Phase 2 deferral. Recheck server boundaries as new consumers arrive. |
| 3 | MongoDB infrastructure, migration-runner and mongodb-connection tests, five phase scripts | Reusable persistence present. Fresh database and replay verification outstanding for this snapshot. |
| 4 | Clerk webhook, ensure-internal-user, staff-access-policy-provider, audit-append-and-integrity tests | Identity and policy foundation. Approved methods, full sessions, external anchoring and operational proof are outstanding. Recheck actual signed-in and staff routes. |
| 5 | profile, preferences and consent repositories, phase5-foundations and reference-data-operations tests | Foundation only. No owned goal repository or optional processing grant path. Preserve the profile uniqueness and consent migration safeguards. |
| 6 | invitation-acceptance-mongo-repository, organization-repositories, entitlement-resolution and entitlement-grants tests | Tenant, capacity and independent grant foundations. Registration does not establish verification. Grant provisioning, role-edit policy and authenticated member journeys still need evidence. |
| 7 | publish-content-version, curriculum publication gate, content governance and curriculum repository suites, object-storage-provider.ts | Backend slice. Review and permission checks exist. A storage interface and an empty worker do not process media. Protected publishing and content registration need integration. |
| 8 | learning-delivery composition, course/lesson and practice pages, learning actions, activity-attempt-operations and three learning database suites | Enabled personal slice. Goal, institution, curriculum completion, approved content, media, evidence and authenticated journeys have separate dependencies below. |

## Carry-forward register

**Existing** means the roadmap identifies a later responsibility. **Proposed** identifies an allocation or missing connection that still needs owner review. A proposed review point does not authorize work or change the milestone. Record the deciding person, date and evidence in the affected phase before closing a row.

| ID and source | Ownership and timing | What resolves it |
|---|---|---|
| R01 · 1–4 deployment | Existing company gates APP-01–03 and Phase 15 verification | Obtain backend exception or approved fallback, hosting and database decisions. Verify environment separation, ordered migrations, rollback/recovery, operational sign-off and CI under SPEC-24. |
| R02 · 4 staff controls | Existing Phase 14A before protected actions | SPEC-19/21 configuration, factor and recovery verification, warning lead time, SPEC-26 role matrix, independent approvals, anchor custody/cadence/retention. Test expiry, revocation, wrong factor, integrity failure and verifier independence. |
| R03 · 5 goals | Proposed Phase 5 follow-up before Phase 9 goal summaries and Phase 11 placement | Product and academic owners resolve applicable SPEC-01–04 values and goal lifecycle. Implement owner-scoped storage, read port, association and goal selection. Prove cross-owner denial and two independent goal histories. |
| R04 · 5 optional processing | Existing conditional consent foundation, proposed review before first optional use | Identify purpose and lawful policy including LEG-02/05 where applicable. Test withdrawal order and disabled processing. Keep optional AI off absent SPEC-15 approval. |
| R05 · 6 grants | Proposed commercial follow-up before real learner onboarding | Resolve SPEC-09 access and capacity rules. Identify the authorized issuer, renewal and revocation path. Verify no implicit free plan and independent personal and institutional expiry. |
| R06 · 6 institutional controls | Existing Phase 13 workflows, 14A verification and 14B notifications. Role editing requires separate approval | Confirm SPEC-05/06/20 applicability, verified status, role-edit authority and invite delivery. Test tenant isolation, last owner, invitation replay and simultaneous final-seat acceptance. |
| R07 · 7 rights and editorial | Existing Phase 14A workspace. Proposed explicit registration integration before real catalog use | LEG-01 approval, SPEC-08 review resources and criteria, SPEC-26 permissions. Link exact activity payload, rights, approval and curriculum publication. Test revoked rights and partial registration failure. |
| R08 · 7 private media | Proposed Phase 7 follow-up → Phase 8 playback → existing Phase 15 verification | Company/security approve storage, limits, scanner, access expiry and retention. Resolve APP-05/06 and SPEC-25 where required. Verify private quarantine, rejected/unscanned denial, safe retries, expiry, revocation and authorized exact playback. |
| R09 · 8 media participation | Proposed Phase 8 correction before eligible evidence | Resolve finding 1. Test missing media, alternative access and historical attempts. Record what qualifies as participation separately from performance. |
| R10 · 8 curriculum completion | Unassigned. Proposed Phase 8 follow-up before dependent summaries or credentials | Academic/product owners define required nodes, optional items, order, alternatives, withdrawal, version changes and retakes. Implement server evaluator with revision protection. Verify incomplete, concurrent final activities, duplicate completion and immutable history. |
| R11 · 8 institutional learning | Existing Phase 13 assignment workflow. Proposed same-phase self-directed policy integration | Require trusted tenant, active membership and grant. Decide self-direction and withdrawal rules. Verify missing required assignment, wrong target/version, revoked membership, mandatory withdrawal denial and no silent grant substitution. |
| R12 · 8 content and browser | Proposed Phase 8 acceptance follow-up after approved supply. Phase 15 regression | Content and academic owners approve communication scenarios. Verify empty catalog, direct route authorization, interrupted save/resume and completion across browser sessions. Use isolated fixtures for testing only. |
| R13 · 8 evidence | Existing Phase 9 and Phase 11 additional sources | Resolve findings 3–4, canonical taxonomy, mapping versions, evidence eligibility and proficiency interpretation. Test replay and explainable prerequisite ordering. No automatic CEFR conversion. |
| R14 · 4/6/8 audit assurance | Proposed review before dependent consequential actions, then Phase 14A oversight | Classify invitation, membership, assignment, grant and learning lifecycle writes. Demonstrate the required durable record and failure behavior for each in-scope action. |

## Verification record

Frozen install with lifecycle scripts disabled succeeded using pnpm 11.25.0 and Node 24.24.0. Type generation and TypeScript passed. Biome passed. Vitest passed 173 tests in 55 files (50 unit and 5 module suites). Next.js production build passed. No production configuration, user interaction or visual fidelity follows from that result.

The snapshot has 12 database suites. No dedicated MongoDB target was supplied for this audit. Earlier database passes in §27 are historical. Playwright discovery listed seven tests in app-shell.spec.ts. Browser execution was previously deferred and Chromium was unavailable. No authenticated acceptance or external provider validation is claimed.

The automated import scan covered 427 TypeScript, TSX and CSS files under src, scripts and tests. It identified static dependencies, including type imports. Detailed review focused on phase boundaries, application composition, domain logic, persistence, routes and test evidence. This was a targeted review, not an exhaustive line-by-line audit. Individual screen fidelity, full authenticated journeys, live infrastructure, production approvals and all cross-module edge cases remain unverified. Historical milestone closure and current independent verification are separate.

The December 19 design decision applies to all phases. Assess responsive UI against scope §3.4.1 even without individual screen references. Missing UX Pilot files are not a release blocker.

## Test plan reconciliation

Of 52 distinct phase/path pairs extracted from the Phase 0–8 test lists, 33 paths exist and 19 require reconciliation. Presence alone does not prove coverage. Preserve historical planned paths until reviewed with their behavioral equivalents.

- Phase 1 — confirm whether the cn helper needs an isolated merge-precedence test. Shell and primitive tests are adjacent coverage.
- Phase 4 — webhook and provisioning unit suites, staff provider tests and identity deletion database tests cover portions. Verify the real API boundary, duplicate delivery, concurrent provisioning and authenticated actor flows. The default Vitest include does not collect tests/api-contract. Wire that suite into a command if used.
- Phase 6 — organization-repositories.test.ts covers tenant reads and concurrent seat acceptance. Invitation operations and entitlement tests supplement it. Add authenticated organization member/cohort journeys.
- Phase 7 — secure upload and staff publication E2E depend on R08 and R07. Test the full lifecycle after integration.
- Phase 8 — separate activity, attempt and enrollment repository suites replace the planned aggregate file structurally. Add a composed delivery test with real owner boundaries, including revoke between save and resume. Add both learner specs. Running the existing shell suite cannot cover them.

| Phase | Planned path | Snapshot |
|---|---|---|
| 1 | `tests/README.md` | Present |
| 1 | `tests/e2e/app-shell.spec.ts` | Present |
| 1 | `tests/unit/shared/cn.test.ts` | Reconcile |
| 2 | `tests/unit/server/api-error-mapping.test.ts` | Present |
| 2 | `tests/unit/server/application-error.test.ts` | Present |
| 2 | `tests/unit/server/env-validation.test.ts` | Present |
| 3 | `tests/database-integration/migrations/migration-runner.test.ts` | Present |
| 3 | `tests/database-integration/mongodb-connection.test.ts` | Present |
| 3 | `tests/helpers/mongodb-test-database.ts` | Present |
| 4 | `tests/api-contract/clerk-webhook.test.ts` | Reconcile |
| 4 | `tests/database-integration/audit-oversight/audit-append-and-integrity.test.ts` | Present |
| 4 | `tests/database-integration/identity-access/identity-repositories.test.ts` | Reconcile |
| 4 | `tests/e2e/authentication/internal-identity.spec.ts` | Reconcile |
| 4 | `tests/e2e/platform-operations/staff-authentication.spec.ts` | Reconcile |
| 4 | `tests/module-integration/identity-access/clerk-webhook-idempotency.test.ts` | Reconcile |
| 4 | `tests/module-integration/identity-access/internal-user-provisioning.test.ts` | Reconcile |
| 4 | `tests/module-integration/platform-operations/staff-authorization-provider.test.ts` | Reconcile |
| 4 | `tests/unit/audit-oversight/audit-record.test.ts` | Present |
| 4 | `tests/unit/identity-access/auth-identity.test.ts` | Present |
| 4 | `tests/unit/identity-access/user.test.ts` | Present |
| 4 | `tests/unit/platform-operations/effective-permissions.test.ts` | Present |
| 5 | `tests/database-integration/phase5-foundations.test.ts` | Present |
| 5 | `tests/module-integration/curriculum/reference-data-operations.test.ts` | Present |
| 5 | `tests/unit/curriculum/reference-item.test.ts` | Present |
| 5 | `tests/unit/learner-profile-goals/consent-record.test.ts` | Present |
| 5 | `tests/unit/learner-profile-goals/preferences.test.ts` | Present |
| 5 | `tests/unit/learner-profile-goals/profile-update-schema.test.ts` | Present |
| 5 | `tests/unit/learner-profile-goals/profile.test.ts` | Present |
| 6 | `tests/database-integration/organizations/organization-repositories.test.ts` | Present |
| 6 | `tests/database-integration/organizations/tenant-isolation.test.ts` | Reconcile |
| 6 | `tests/e2e/institution/organization-members-and-cohorts.spec.ts` | Reconcile |
| 6 | `tests/module-integration/organizations/entitlement-capacity.test.ts` | Reconcile |
| 6 | `tests/module-integration/organizations/invitation-and-membership.test.ts` | Reconcile |
| 6 | `tests/unit/commercial/entitlement-resolution.test.ts` | Present |
| 6 | `tests/unit/organizations/invitation-lifecycle.test.ts` | Present |
| 6 | `tests/unit/organizations/membership-permissions.test.ts` | Present |
| 7 | `tests/database-integration/curriculum/curriculum-repositories.test.ts` | Present |
| 7 | `tests/database-integration/governance/content-governance-repositories.test.ts` | Present |
| 7 | `tests/e2e/platform-operations/platform-content-lifecycle.spec.ts` | Reconcile |
| 7 | `tests/module-integration/curriculum/published-content-reference.test.ts` | Present |
| 7 | `tests/module-integration/governance/publish-content-version.test.ts` | Present |
| 7 | `tests/module-integration/media/secure-upload-lifecycle.test.ts` | Reconcile |
| 7 | `tests/unit/curriculum/curriculum-hierarchy.test.ts` | Present |
| 7 | `tests/unit/governance/content-rights.test.ts` | Present |
| 7 | `tests/unit/governance/publication-lifecycle.test.ts` | Present |
| 8 | `tests/database-integration/learning/learning-repositories.test.ts` | Reconcile |
| 8 | `tests/e2e/learner/lesson-activity-completion.spec.ts` | Reconcile |
| 8 | `tests/e2e/learner/resume-interrupted-activity.spec.ts` | Reconcile |
| 8 | `tests/module-integration/learning/activity-save-resume.test.ts` | Reconcile |
| 8 | `tests/module-integration/learning/published-content-delivery.test.ts` | Reconcile |
| 8 | `tests/unit/learning/activity-attempt.test.ts` | Present |
| 8 | `tests/unit/learning/activity-content.test.ts` | Present |
