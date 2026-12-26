# Phase 12 — credentials and complete learner journey

**Status:** Complete at the approved bounded scope (closed 2026-12-26); verification, review follow-up and remaining gates recorded below
**Owner:** Product owner
**Approval date:** 2026-12-26
**Closure date:** 2026-12-26
**Scope:** `scope.md` §18

## Decisions

The product owner approved a bounded Phase 12 implementation covering VocaClin course-completion records, self-reported external credential claims, credential taxonomy, deny-by-default administration, the learner dashboard, the credentials views and learner-shell navigation. R3 language-proficiency credentials, public verification, share/download/print artifacts, claim verification and document uploads, staff permission matrix (SPEC-26), institution-issued credentials/assignments, placement (SPEC-07), assessment/placement claims (SPEC-24), AI and shared/production migrations remain gated or deferred.

### Credential taxonomy

Five categories are defined with their issuing authority and release availability:

| Category | Issuing authority | Availability |
|---|---|---|
| `vocaclin_course_completion` | VocaClin | Available R1 |
| `vocaclin_language_proficiency` | VocaClin | Reserved R3 — never issued in R1 |
| `institution_issued` | Institution | Claim-only; original issuer authority |
| `external_exam_body` | External examining body | Claim-only; original issuer authority |
| `other_external` | Original external issuer | Claim-only; original issuer authority |

Only `vocaclin_course_completion` is issuable in R1. The R3 category is constructible as a definition but issuance is rejected.

### SPEC-23 — completion-only course-completion record

A VocaClin course-completion record is created per completed enrolment of one exact published curriculum version. It records course completion only. It is never language proficiency, a CEFR level, a score or an official/external qualification, and no assessment-based achievement credential is introduced.

### R10 — completion rule

An active **personal** enrolment completes when the learner has a completed attempt — matched on the learner, learning enrolment, exact activity ID, exact activity version and exact published-version reference — for every required activity in the enrolment's exact curriculum version. Ordering is not required. The curriculum model has no optional-node flag, so every content-bearing node of the version is required; empty container nodes contribute nothing. Curriculum versions are pinned: later versions do not alter an enrolment's requirements. Withdrawn enrolments are never completed. Completed enrolments cannot be retaken (already enforced by enrolment). If the curriculum version or any referenced activity is no longer published at evaluation time, no completion transition occurs; a completion already recorded survives later retirement.

### LEG-04 — neutral, display-only wording

Neutral wording is centralised in `credential-wording.ts`. Learner views state that a record confirms completion of a specific VocaClin course version and is explicitly not language proficiency, a CEFR rating or an official or recognised qualification. No PDF, print, download, QR code, sharing or public verification is provided. The disclosure banner repeats the display-only boundary.

### External credential claims

Institution, external examining body, employer and other external credentials can only be entered by the learner as **self-reported** claims. A claim holds issuer type, issuer name, credential title, optional issue date (not in the future, not before 1950) and optional reference. Verification is fixed to `self_reported_unverified`; no verification-mutation path exists in R1, and `updateCredentialClaimVerification` requires a deny-all gate before refusing. There are no supporting-document uploads. Learners may edit or remove their own claims; ownership is enforced by learner-scoped repository queries. VocaClin never issues, edits, corrects or revokes institution or external credentials.

### Administration

Status (`active` / `suspended` / `revoked`, revoked terminal) and display-title correction use cases exist but require an injected authorization gate. The production composition binds deny-all gates, so no status change or correction can be executed in R1. No staff roles, grants, staff UI or `/admin/credentials` route are added. Credentials issued by any other authority are refused by the use cases even behind a permissive gate. History events are append-only (`issued`, `status_changed`, `corrected`), carry actor kind (`system` or `authorized-administrator`) and are stored with a unique `{ credentialId, sequence }` index. Learners see a read-only history of their own records.

### Navigation and learner journey

`/learn` (Dashboard) and `/learn/credentials` are added to the existing learner shell while preserving all existing destinations. Dashboard and Credentials links resolve for their detail and claims routes; `/learn` is exact-only. No Library, Notifications or experience switcher is added. The `/learn` dashboard is built from authoritative reads only: top personal learning goals, all-time recorded activity counts, UTC-day activity counts for the last 7 days, recent completed activities with exact-version titles, a credentials summary, links to implemented destinations and a continue-learning card for the learner's first active personal enrolment. It replaces the fictional example-practice-scenario preview with an authoritative empty state and includes loading and error states.

### Migration boundary

Credentials and learning-completion migrations are code-only: `credentialMigrations` and the new learning completion indexes compose into `phase-12-migrations.ts` with `db:migrate:phase12`. They were exercised only on isolated test databases. No development, shared or production database was migrated.

## Review follow-up (2026-12-26)

Automated review findings were checked against the code before fixing. The following were valid and are fixed; none widens the approved boundary.

- **Bounded self-reported claims.** Per-learner cap `credentialClaimPerLearnerLimit = 50`. `CredentialClaimRepository.countForLearner` backs a create-time limit with a validation error, and `listForLearner` is bounded to the same limit so a learner's claims page read is bounded too. Issue dates accept the learner's local calendar date up to one UTC day ahead (`latestCredentialIssueDate`) and reject later dates.
- **Draft-preserving claim form.** Saving uses `saveCredentialClaimAction` with `useActionState`, so rejected validation or application errors keep the entered values and claim ID in place and show per-field messages instead of redirecting to a blank add form. Removing uses `removeCredentialClaimAction` with a pending-state submit button, and Clear restores `issuerType` to `institution` together with the other fields.
- **Atomic issuance and history.** `createOrGetIssued` inserts the credential and its sequence-1 `issued` event in one MongoDB transaction; duplicate-key races return the existing record and repair a missing issued event. `applyStatusChange`/`applyCorrection` update the credential with a compare-and-set on revision and append the history event in the same transaction.
- **Completion reconciliation.** `learning-delivery.ts` re-evaluates active personal enrolments whose required activities are already complete before credentials evidence reads and exposes `reconcileActiveEnrolmentCompletions` for the action path. `completeLearningActivityAction` retries reconciliation after the attempt is saved and redirects a completed course to `/learn/courses/[courseId]?version=N&completed=1` (the lesson route requires an active enrolment and would otherwise 404); the course detail shows the completion notice and a link to `/learn/credentials`. Attempt persistence and completion remain independent of issuance failures.
- **Distinct dashboard keys.** The learner learning summary includes `attemptId` for recent completed attempts, and the dashboard uses it as the row key so repeated attempts of the same published activity do not collide.
- **Scoped route boundaries.** The `/learn` page, `loading.tsx` and `error.tsx` now live in the `(dashboard)` route group so the dashboard's loading and error boundaries wrap only the dashboard, not nested learner routes.

## Closure and clarifications

- Phase 12 is closed as **complete at the approved bounded scope** on the product owner's direction (2026-12-26). The full §18.2–18.6 work beyond the §18.7 bullets is not claimed as delivered.
- **Outstanding verification item:** authenticated browser rendering and form submission for `/learn`, `/learn/credentials`, `/learn/credentials/[credentialId]` and `/learn/credentials/claims` could not be exercised because no Clerk learner session is available in this environment. Unauthenticated route redirects and the production route build were verified.
- **Lint baseline:** repository-wide `pnpm lint` still fails only on pre-existing baseline diagnostics outside `src`/`tests` (`designs/preview/**` and `.greptile/config.json`). The baseline is recorded, not waived; every changed file and all of `src`/`tests` pass Biome.
- The deferred gates listed below remain open and are not satisfied by this closure.

## Implementation map

- `src/server/modules/learning/domain/enrolment/learning-enrolment.ts` — `completeLearningEnrolment` (active personal → completed, terminal).
- `src/server/modules/learning/domain/enrolment/required-activity-references.ts` — de-duplicated learning-module references across curriculum nodes.
- `src/server/modules/learning/application/enrolment/evaluate-learning-enrolment-completion.ts` — R10 evaluation with exact-version coverage, CAS transition, conflict re-read and outcome reasons (`completed`, `already-completed`, `not-completed`, `withdrawn`, `missing-activities`, `version-unavailable`, `ineligible`).
- `src/server/modules/learning/application/summary/get-learner-learning-summary.ts` — bounded learner learning summary and UTC-day counts.
- `src/server/modules/learning/infrastructure/persistence/mongodb/` — completed-attempt reads and summary aggregation, completion lifecycle persistence, completion indexes.
- `src/server/modules/credentials/domain/` — taxonomy, neutral wording, status transitions, append-only history contract, completion credential invariants, self-reported claim invariants.
- `src/server/modules/credentials/application/` — eligibility checks, idempotent issuance, eligible-completion workflow, learner reads, pass-through status/correction use cases gated by authorization ports, claim CRUD, fixed verification refusal.
- `src/server/modules/credentials/infrastructure/persistence/mongodb/` — credential/history repository (unique `{ learnerUserId, sourceEnrolmentId }`, unique `{ credentialId, sequence }`, compare-and-set mutations with compensating history handling), claim repository, migrations.
- `src/server/application/composition/learning-delivery.ts` — completion evaluation after an attempt completes, evidence readers for completed enrolments, learner summary.
- `src/server/application/composition/credentials.ts` — credentials runtime, deny-all administration and verification gates.
- `src/server/actions/learning/complete-activity.ts` — issues a course-completion record after an enrolment completes; issuance failure leaves completion intact and recoverable.
- `src/server/actions/credentials/issue-course-completion.ts` — authenticated, owner-scoped, idempotent recovery action for eligible completions.
- `src/server/actions/credentials/record-credential-claim.ts` — validated create/update/remove action for self-reported claims.
- `src/app/(learner)/learn/(dashboard)/page.tsx`, `loading.tsx`, `error.tsx` — learner dashboard and its own route-group boundaries.
- `src/features/dashboard/components/learner-dashboard-screen.tsx` — dashboard UI per `designs/desktop/learner/dashboard.png` and mobile counterpart.
- `src/app/(learner)/learn/credentials/page.tsx`, `[credentialId]/page.tsx`, `claims/page.tsx` — credentials overview, owner-scoped detail/history and claims views.
- `src/features/credentials/components/` — `credential-list.tsx`, `credential-details.tsx`, `credential-claim-form.tsx`, `pending-submit-button.tsx`, overview and claims screens.
- `src/features/learning/components/learner-learning-shell.tsx` — Dashboard and Credentials navigation with path-aware active state.
- `src/shared/schemas/credentials/credential-claim.ts` — form validation schema.

## Verification (2026-12-26, rerun after review follow-up)

- `pnpm typecheck` — passed.
- `pnpm test` — 70 test files / 264 tests passed, including new unit tests for credential lifecycle/taxonomy/claims, credential eligibility/issuance/gates/claim ownership, learning completion evaluation and learner summary, and the per-learner claim cap.
- `pnpm test:database` — 17 test files / 65 tests passed against isolated test MongoDB databases, including concurrent credential issuance, append-only history and revision conflicts, claim ownership isolation, completion lifecycle persistence and completed-activity summary. The Phase 12 migrations were exercised only through these isolated test databases.
- `pnpm build` — passed; `/learn`, `/learn/credentials`, `/learn/credentials/[credentialId]` and `/learn/credentials/claims` are present in the route output.
- `pnpm exec biome check src tests` — passed (590 files, no diagnostics), covering every changed file.
- `pnpm lint` — repository-wide check still fails only on pre-existing baseline diagnostics outside `src`/`tests` (`designs/preview/**` and `.greptile/config.json`, including the `designs/preview/.figma/make/dev.json` parse error). The baseline was neither introduced nor resolved by Phase 12 and is recorded, not waived.
- Preview/browser: at original verification, `/learn`, `/learn/credentials`, `/learn/credentials/claims` and an unknown credential ID redirected unauthenticated requests to `/sign-in` with the correct `redirect_url`, and the sign-in page rendered with no browser console errors. Authenticated screen rendering and form submission could not be exercised because no Clerk learner session credentials are available in this environment; that remains an explicit outstanding verification item. Browser checks were not rerun during the review follow-up; the production build and route output were re-verified.
- `db:migrate:phase12` was intentionally not run against development, shared or production databases.

## Deferred and remaining gates

- R3 language-proficiency credentials, CEFR/proficiency claims and any achievement credential beyond course completion.
- Public credential verification, share links, QR codes, downloads, printing or PDF artifacts.
- Claim verification workflow or verification status changes; supporting-document collection.
- SPEC-26 seven-role permission matrix, role grants, staff/admin credential screens or approvals.
- Institution-issued credentials, institutional assignments and institutional reporting.
- Placement (SPEC-07) and assessment/placement claims (SPEC-24).
- Existing APP-05/06, content/media delivery, LEG-01 and deployment carry-forwards.
- Any migration against development, shared or production databases.
