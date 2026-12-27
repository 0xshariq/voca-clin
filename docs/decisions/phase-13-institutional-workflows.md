# Phase 13 — institutional workflows and reporting

**Status:** Complete within the approved boundary (2026-12-27); review follow-up fixes applied 2026-12-27
**Owner:** Product owner
**Approval date:** 2026-12-27
**Scope:** `scope.md` §19

## Decisions

The product owner approved all 11 work items of `scope.md` §19.2 with the decisions below. Phases 0–12 remain implemented within their approved boundaries; Phase 13 extends the existing architecture and reuses established domain capabilities.

### Q1 — Bounded scope

Institution-owned question banks and examinations, assignment lifecycle and delivery, institutional learning and examination participation, member/role/cohort management, institutional learner and cohort reporting, learner-owned reporting, platform analytics backend foundations and strict tenant authorization are included.

Out of scope: payments/subscriptions, Platform Operations staff UI, formal institution verification, AI evaluation, manual evaluation, placement, institution-issued credentials, institution-created full courses, public contributor workflows.

### Q2 — Institutional private examinations

Organizations own private question banks and examination authoring. Authoring is authorized through centralized organization-scoped capabilities:

| Role | Institutional examination authoring |
| --- | --- |
| Owner, Admin, Coordinator | Allowed |
| Teacher | Read-only |
| Evaluator | No permission |
| Learner | Assigned participation only |

Institution question banks and examinations belong to the organization, are tenant-scoped, separate from personal banks, with immutable published versions. Question keys and private authoring data never reach participants. Public publishing, marketplace distribution and cross-organization sharing stay excluded.

### Q3 — Private platform examinations

Institutions may assign eligible published platform examination versions. Platform-private examinations may be assigned only where an explicit authorization record exists. Platform examination authoring is not implemented in Phase 13; no administrative database insertion substitutes for a publishing workflow.

### Q4 — R05 entitlement (assignment-based)

A valid institutional assignment is the explicit authorization source for its assigned learning or examination resource and exact version. Requirements verified at access time: organization eligible, learner active member, assignment published/authorized, learner matches targets, resource and exact version available, availability/deadline/attempt rules satisfied, no suspension/revocation. Assignment access never bypasses platform content rights, never grants ownership or unrelated access, never substitutes for personal entitlement. Self-directed institutional enrolment remains denied. R05 is resolved for assignment-driven authorization only; commercial provisioning stays open.

### Q5 — R11 mandatory institutional enrolments

Institutional assignment enrolments are mandatory. Learners cannot self-withdraw from a mandatory institutional assignment or change deadlines/requirements. Institutional participation never interferes with personal learning.

### Q6 — Completion without credentials

The R10 completion rule applies to institutional enrolments: an institutional enrolment transitions to `completed` when every required activity of its exact assigned curriculum version has a completed attempt in the same enrolment. Optional activities cannot exist in the current curriculum model. Completion is idempotent, version-specific and evaluated by the learning module. Institutional completion is reported institutionally and does not issue a VocaClin credential; institutions do not issue credentials.

### Q7 — Capacity and SPEC-09

No seat caps, quotas, plans, checkout or billing. Concurrency-safe accepted-membership counting and membership uniqueness remain. SPEC-09 stays open.

### Q8 — Member role management (R06)

| Operation | Owner | Admin | Others |
| --- | --- | --- | --- |
| Manage Coordinator, Teacher, Evaluator, Learner roles | Yes | Yes | No |
| Grant or remove Admin | Yes | No | No |
| Grant Owner | Yes | No | No |
| Remove or demote another Owner | Yes, subject to last-owner protection | No | No |
| Remove ordinary members | Yes | Yes | No |
| Remove an Admin | Yes | No | No |

Rules: supported roles are Owner, Admin, Coordinator, Teacher, Evaluator, Learner; no self-elevation; Admins cannot grant Owner/Admin or modify Owners/Admins; last active Owner cannot be removed or demoted (concurrency-safe); privileged changes require explicit confirmation; permission reduction and removal take effect on the next request; role changes and removals are audited; history is preserved. Evaluator classification does not authorize evaluation work (SPEC-06 open). R06 is resolved within these boundaries.

### Q9 — Teacher and evaluator boundaries

Teachers are read-only: view cohorts, institutional assignments, institution-scoped learner and cohort reports and permitted progress. They cannot manage members/roles, author or publish examinations, create/publish/cancel assignments, modify banks, export/share reports, evaluate, or access answer keys, private responses or personal learner records. Release 1 teacher reporting is organization-scoped; no teacher-to-cohort relationship model.

Evaluators retain only `organization:read`; no queues, evaluation, marking, reports, private responses or result release. SPEC-06/SPEC-26 remain open.

### Q10 — Closed gates confirmed

SPEC-05 (verification), SPEC-20 (automated notifications/email), SPEC-26 (staff permission matrix), payments, institution-issued credentials, manual evaluation, AI evaluation, placement, institution-created full courses and public contributor ecosystem remain gated. Existing invitation links continue to be shared out of band; no new email or notification infrastructure.

### Q11 — Assignable resources

Assignments target (1) an eligible published platform curriculum version (whole course), (2) an eligible published platform examination version, (3) a published examination version owned by the assigning institution, (4) an explicitly authorized platform-private examination version. Lesson, activity, question, draft and cross-organization resources are excluded. Every assignment pins the exact resource version.

### Q12 — Targets

One assignment may target multiple cohorts of the assigning organization. Overlapping membership is deduplicated; one institutional participation record per learner, assignment and exact resource version. Membership and targeting are checked dynamically. `learnerUserIds` remains in the domain for previously authorized internal use but is not exposed for creation/editing through new Phase 13 APIs/UI; existing individual-target records are preserved.

### Q13 — Lifecycle

Draft → Published → Cancelled. Draft is editable, does not enrol or authorize. Published establishes assignment authorization. Cancelled prevents new participation, revokes assignment access, preserves history and cannot be silently reactivated. Publication is validated, auditable and idempotent.

### Q14 — Editability

| Field | Draft | Published |
| --- | --- | --- |
| Title and description | Editable | Editable |
| Target cohorts | Editable | Editable with authorization and audit |
| Availability start | Editable | Controlled editing |
| Due date | Editable | Controlled editing |
| Attempt limit | Editable | Controlled editing |
| Resource module/type/id/version | Editable | Immutable |
| Owning organization | Immutable | Immutable |
| Publication history | System-controlled | System-controlled |

Published edits are validated and audited and use revision checks against concurrent overwrite. Adding targets enrols newly eligible learners idempotently. Removing targets revokes assignment access when no other valid targeting relationship remains. Attempt-limit changes never invalidate consumed attempts or raise the examination's configured limit. Ordinary edits never shorten the deadline of an already-started attempt. Schedule edits never rewrite historical completion dates or results.

### Q15 — Availability, deadlines and attempts

Optional fields: `availableFrom`, `dueAt`, `attemptLimit` (examination assignments only).

Curriculum deadlines: new enrolments and learner-initiated starts are blocked after the deadline; learners who started before the deadline may continue; unfinished assignments show as past due; completion after deadline remains valid and is represented accurately; no automatic withdrawal/failure/deletion. An eagerly provisioned enrolment alone is not proof of starting.

Examination attempts: a new attempt requires both the examination engine's limit and the assignment limit to permit it (most restrictive applicable assignment). Overlapping targeting, version changes or session refresh never reset counters; personal and institutional accounting stay isolated.

Deadline precedence: earliest of assignment deadline, examination-level (duration-derived) deadline and attempt deadline. Expiry submits last server-acknowledged saved answers where permitted; explicit revocation follows frozen-attempt rules; no new outcome taxonomy or scheduling provider.

Timezone: all timestamps stored as UTC instants. Date-only deadlines are inclusive through the end of the day in `Asia/Kolkata` and shown with the timezone in assignment forms and reports.

### Q16 — Enrolment trigger

Eager enrolment when an assignment is published for eligible targeted learners, and when eligible learners later join a targeted cohort while the assignment is valid. Provisioning is idempotent, deduplicated across overlapping cohorts, recoverable, and blocked after the applicable deadline. Enrolment may exist before `availableFrom` with learning access withheld. Examination assignments derive a participation context without starting an attempt or consuming one. Learners discover institutional assignments in existing learning and examination screens plus the dashboard; no separate learner Assignments route in Phase 13.

### Q17 — Personal and institutional separation

Institutional participation retains learner, organization, assignment, resource and exact version. A personal enrolment for the same version stays separate; institutional delivery creates a separate institutional enrolment. Personal enrolments, goals, practice, examination attempts, results, credentials and banks are never accessible through institutional reporting. A learner in several institutions has isolated per-organization contexts.

### Q18 — Revocation and reporting history

Removal, loss of targeting, cancellation or withdrawal of resource authorization prevents further participation immediately, revalidates access through the owning module, applies examination freeze rules, retains saved progress and history and never rewrites lifecycle status. Removing one of several valid cohort targets does not revoke access. Removed members disappear from active reports; cancelled assignments are distinguishable; historical records stay retained without authorizing continued learner-level access.

### Q19 — Metric catalogue

Metric definitions are centrally maintained in code (`reporting/domain/report-definition/metric-definition.ts`), versioned, and derived from authoritative source modules. No metric editor, no reporting collection and no duplicated recalculation.

- Learner progress report: course enrolments with exact curriculum version and context (personal or named organization), authoritative enrolment status, assignment deadline (institutional only), required activities completed out of total, examination attempts with authoritative status, evaluation state, released results as objective responses correct out of total, and the learner's own VocaClin completion records.
- Institution learner report: institutional enrolments, assignment information, completion/progress, past-due status, required activity counts, assigned examination attempt counts and statuses, released objective results as "X of Y objective responses correct". Excludes personal data, goals, practice, credentials, answer keys and raw responses.
- Cohort report: accepted members, assigned learners, enrolled learners, completed/in-progress/past-due enrolments, submitted/deadline-submitted/frozen attempts, pending and released evaluations — raw counts with explicit numerator/denominator text; no percentages, rankings or weighted indicators; distinct-learner counts never inflated by multiple assignments.
- Platform metrics: organizations, accepted memberships, cohorts, assignments, institutional enrolments, institutional completions, examination attempts, VocaClin credentials issued. Global aggregate counts only, inaccessible to unauthorized callers.
- Excluded everywhere: weighted scores, pass/fail thresholds, percentages, rankings, predicted performance, CEFR/proficiency inferences, competency claims and risk classifications. Zero values are distinguished from unavailable/unauthorized data.

### Q20 — Goal-specific learner report

Private learner-owned report filtered by one of that learner's existing goals, consuming goal links and evidence from owning modules. No institution-owned goals, institutional access to personal goals or new proficiency standards.

### Q21 — Staff analytics

The platform metrics source port and global aggregate implementation exist. No staff UI, public API, hardcoded staff permissions, production staff access or cross-module collection queries. Production report authorization is deny-by-default until the staff policy is approved in Phase 14A.

### Q22 — Export, download, sharing

View-only reporting in Release 1. View, download, export and external sharing are distinct classifications; only view is granted to anyone. Export/download/share operations fail closed on the server and are audited when attempted.

### Q23 — Report permissions

Owner, Admin, Coordinator and Teacher may view institution learner and cohort reports (organization-scoped, active membership, capability checked per request, tenant ownership validated for every requested learner/cohort/assignment). Evaluator and Learner cannot. Learners access only their own report. No role has download, export or share.

### Q24 — Audit coverage (R14)

Mandatory audit events: assignment create/publish/modify/cancel, institutional enrolment creation and lifecycle changes, access revocation, question bank create/modify, institutional examination create/publish/retire, cohort create/membership change, member role change, member removal, ownership changes, report export/download/share attempts (denied) and security-relevant unauthorized access attempts. Records include actor, organization, action, target, timestamp, outcome, reason and relevant state; never raw answers, keys, secrets or unnecessary personal data. Idempotent retries do not duplicate events. Routine successful report views are not individually audited.

### Q25 — Report routes

`/institution/reports` with validated query filters `cohortId` and `learnerId`. Server-side validation, tenant ownership verification, meaningful empty/restricted/invalid states, no disclosure of cross-tenant existence. `/institution/cohorts/[cohortId]` links contextually to cohort reporting.

### Q26 — Navigation

Learner navigation preserved; `/learn/results` reachable from Assessments and the dashboard (no dedicated sidebar item). Institution navigation: Overview, Members, Cohorts, Assignments, Question Banks, Examinations, Reports — question banks and examinations only for roles with the capability. New Assignment is contextual in Assignments. Routes: `/institution/question-banks`, `/institution/question-banks/[bankId]`, `/institution/examinations`, `/institution/examinations/create`, `/institution/examinations/[examinationId]`, `/institution/examinations/[examinationId]/edit`. Examination delivery and history reuse the shared learner examination flows.

### Q27 — Design states

Missing responsive states are created with the finalized design system and documented in `docs/design-inventory.md`. Prototype-only warnings and sample statistics are not reproduced.

### Q28 — Role-management screen

Extends `/institution/members` (and `institution-member-detail` reference): current role, authorized role controls, confirmation for privileged changes, removal confirmation, last-owner feedback, restricted states, loading/success/error feedback. Server-side enforcement remains authoritative.

### Q29 — Persistence and migrations

Assignments extend the existing organization assignment persistence with lifecycle, targeting, availability, deadlines and attempt limits. Institution question banks and examinations reuse `question_banks`/`question_heads`/`question_versions`/`examinations`/`examination_versions`. No reporting collection, report configs or artifacts.

`pnpm db:migrate:phase13` composes the new migrations following phase 11/12 conventions, guarded by `PHASE13_MIGRATION_ENVIRONMENT`. Migrations are repeatable and non-destructive; they are not run against persistent development, shared or production databases. Execution requires separate authorization.

### Q30 — Verification

Unit, domain, module integration, database integration, typecheck, lint, production build, responsive browser checks, accessibility checks and unauthenticated/unauthorized route checks are implemented. Authenticated E2E specs are implemented against the isolated harness; where authenticated Clerk sessions are unavailable the limitation is documented and those runs recorded as not executed. No fabricated passes; production auth is not weakened.

## Implementation boundary (as implemented)

The sections below record what the code actually implements when it differs in detail from the plan, and remain the handoff source for verification status. See `scope.md` §19.7 for the verification record.

- **Organizations** owns assignment lifecycle and editability, institutional enrolment provisioning orchestration (publishing, target edits, cohort joins, cancellation and removals), centralized capabilities (`organization-role.ts`), member role management with concurrency-safe last-owner protection, and audit of the security-sensitive mutations.
- **Learning** owns institutional enrolments (`learning_enrolments` with `context.kind = "institutional"`), assignment-scoped access gating (availability, deadline starts, revocation), institutional completion (same R10 rule, no credential) and the report read interfaces for institutional enrolments and activity progress.
- **Question bank / Examinations** own institution-owned banks, questions and examinations through the existing owner-scoped stores. Institution authoring uses an organization-scoped policy; institution-owned versions freeze immutably on activation. Institutional examination delivery reuses the existing engine; assignment context supplies eligibility, attempt cap and deadline cap, records `assignmentId` on the attempt and freezes attempts on revocation.
- **Reporting** is a read-composition module with versioned metric definitions, distinct view/download/export/share classifications, learner/institution/cohort reports, goal-specific learner report and the platform metrics source. It reads through owning-module interfaces only.
- **Routes** follow Q26 and `scope.md` §19.4. `/learn/results` lists the learner's own assessment attempts and results; `/institution/reports` renders reports from validated filters.

## Review follow-up and completion status (2026-12-27)

### Greptile review findings

1. **Assignment draft edit replaced the pinned resource when only the title changed** (valid, fixed). The draft edit form's resource picker in `src/app/(institution)/institution/assignments/page.tsx` always defaulted to the first assignable option, so saving a title-only edit submitted that option and silently changed the draft's resource. The picker now preselects the assignment's saved resource key; when that resource is no longer assignable it stays listed as the selected "(currently assigned)" option so a title-only save cannot swap resources and an unavailable resource is rejected by the existing server validation rather than replaced. The pure selection helper lives in `src/features/organizations/components/assignment-resource-options.ts` with unit coverage in `tests/unit/organizations/assignment-resource-options.test.ts`.
2. **Private examination builder did not allow saving a draft** (TREX P1; valid as an editor-readiness defect, fixed). The examination builder rendered enabled-looking controls before React hydrated while "Save draft" stayed disabled until hydration, so interactions before hydration (for example on a cold preview deployment) were silently dropped and the draft could not be saved. The examination builder (`src/features/examinations/components/examination-builder.tsx`) and the bank/question editors (`src/features/question-bank/components/question-editor.tsx`) now render a "Preparing the … editor…" status placeholder (`EditorPending` in `src/features/examinations/components/controls.tsx`) until hydrated, so interactive controls only appear once they respond. The institution examination create and edit pages also load each bank's questions in parallel to shorten the wait before the editor appears. No domain, permission or validation rule changed.

### Checks after the follow-up

- `pnpm test` — passed (79 files / 325 tests; includes the new resource-picker unit tests).
- `pnpm test:database` — passed (19 files / 73 tests, isolated test databases only).
- `pnpm typecheck` — passed.
- `pnpm exec biome check src tests scripts` — passed (659 files, no findings).
- agent-browser against a temporary, unauthenticated probe route (removed before commit): the server response contained only the "Preparing the examination editor…" status; after hydration, "Add section" added a section and "Save draft" was enabled.
- `pnpm build` and `pnpm test:e2e` were not rerun for this follow-up; the initial Phase 13 build and E2E results in `scope.md` §19.7 remain the latest evidence for those checks.

### What "Phase 13 complete" means

Phase 13 is **complete for the approved Q1–Q30 institutional-workflows boundary**. The eleven §19.2 work items are implemented in the modules and routes recorded above, verified at unit, module-integration and database-integration level, and handed off for review. Completion is bounded and does not equal full exit-criteria certification:

- Authenticated browser verification of the signed-in institution and learner screens remains an outstanding verification item (no Clerk test session was available in the implementation workspace) and the authenticated Playwright specs could not run (Chromium unavailable). The authenticated E2E specs remain written and ready for an environment that can launch them.
- `pnpm db:migrate:phase13` was not run against any database; the migrations are code-only behind the `PHASE13_MIGRATION_ENVIRONMENT` guard and require separate authorization.
- Deferred gates remain open: SPEC-05, SPEC-06 (evaluator/marking), SPEC-09, SPEC-20, SPEC-26 (staff permission matrix), payments, Platform Operations staff analytics UI (Phase 14A), institution-issued credentials, AI/manual evaluation, placement, institution-created full courses and public contributor workflows (Q10/Q21).
- The pre-existing repository-wide lint baseline outside `src`/`tests` is recorded and neither introduced nor waived by Phase 13.
