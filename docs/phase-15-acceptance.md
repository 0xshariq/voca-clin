# Release 1 acceptance and operations

29 December 2026 · phase-15-implementation

[Scope and completion record](../scope.md) · [Phase 14B](decisions/phase-14b-integrations.md) · [Phase 15 and ACC-001–029](decisions/phase-15-release-readiness.md) · [Open gates](open-decisions.md) · [Test map](../tests/README.md)

## Manual acceptance on 30 December

Use an isolated development database and separate authorized identities for each persona. Record the build, browser, role, expected result, actual result and redacted evidence per item. Use synthetic content, accounts and contact details. Leave live delivery and scheduled processing disabled.

- [ ] Anonymous visitor. Check public navigation, accessibility, search, inactive discovery, enquiry submission, repeated submissions and protected redirects.
- [ ] Learner. Check onboarding and pilot approval, profile fields and timezone, goals, paths, course prerequisites, progress, completion and reopening. Verify that self-reported level never becomes assessed proficiency.
- [ ] Learner assessments. Create a private bank and exam. Start, resume, save, interrupt, recover and finish. Check deadline recovery, attempt limits, answer persistence, marking, exact-version results and credentials.
- [ ] Institution representative. Submit, correct and withdraw an application. Check activation, invitation, acceptance, capacity, role change, cohort assignment, publication and reporting. Remove a member and check historical results and continued personal access.
- [ ] Second institution. Attempt cross-tenant reads, writes and exports with another institution’s identifiers. Check that private contacts, assessment data and small aggregates remain protected.
- [ ] Platform Admin and Owner. Use distinct accounts with fresh MFA. Request and independently decide pilot, sponsorship, capacity and eligibility changes. Check stale requests, subject conflicts, prohibited self-approval and replay. Reduce capacity below usage and verify existing memberships remain.
- [ ] Content administrator and designated reviewers. Check pending, verified, suspended, expired and revoked authority by domain. Test separate rights, publication and discovery control. Verify default exclusion and immediate removal after revocation or expiry.
- [ ] Support and operations. Check assigned enquiry access, reassignment, follow-up, delivery retries, suppression and reconciliation. Verify unauthorized staff cannot see contact details. Check assignment and grant reminders across timezones.
- [ ] Privacy and Trust & Safety. Test own reports, independent appeals, restricted access, privacy request triage, single-use export and account deletion. Verify preserved history, revoked access and the closure work item.
- [ ] Auditor. Verify privileged access expiry, emergency review, change history and tamper detection. Check that the audit role cannot perform ordinary mutations.
- [ ] Accessibility. Repeat key journeys with keyboard navigation, screen reader, mobile layout, zoom, visible focus and validation errors. Record each defect separately.

## Controls and recovery

Use the [staff permission catalogue](../src/server/modules/platform-operations/domain/staff-governance/permission-catalog.ts), [approval policies](../src/server/modules/platform-operations/domain/approvals/approval-request.ts) and [operations guide](development/phase-14a-operations.md) for the effective matrix. Refresh authority at execution. Require independent approval where assigned. Keep reviewer designation separate from expertise.

Before a deployment, obtain company authorization, verify environment settings and protected secret custody, identify a rollback revision and verify a restorable backup. Test migrations on a disposable replica set and compare indexes and record counts before changing the target. Stop on mismatched counts, failed audit verification or unapproved configuration. Keep workers disabled until operational approval.

For failure recovery, preserve the incident timeline and affected revision. Stop affected writes and workers. Restore to an isolated environment, verify counts, indexes, exact versions and audit anchors, then obtain authorization before switching traffic. Reconcile pending claims and uncertain provider results before retrying. Treat provider acceptance as distinct from delivery. Never resubmit uncertain mail without reconciliation.

## External approvals

Company representatives control architecture exceptions, infrastructure spending, legal and privacy review, reviewer designation, rights evidence and publication. The technology lead coordinates production configuration, key custody, sender verification and controlled live tests. Operations must designate monitored mailbox coverage. The owner controls acceptance, pilot activation, deployment and public launch separately. See Q93–95 and the Phase 15 responsibility register for measurable exit criteria.

## Catalogue

The [review package](catalogue/prepare.ts) validates the [course material](catalogue/activities.txt), [standalone activities](catalogue/standalone.txt) and [practice sets](catalogue/practice.txt). The material is fictional, unreviewed and outside production. Review the answer keys, level proposals and evidence mappings before any publication. The catalogue contains no verified reviewer or rights grant.

## Engineering audit and traceability

The Phase 15 reconciliation lists all 29 acceptance conditions. The following areas map the current changes to evidence and outstanding checks. The [historical audit](release-1-audit.md) predates Phase 9.

| Conditions | Implementation and evidence | Outstanding checks |
| --- | --- | --- |
| ACC-001–004 | Profile validation, goal and exam repositories, lifecycle and engine tests | Signed-in progression and interruption |
| ACC-005–007 | Organization repositories, sponsorship, capacity and invitation tests | Cross-tenant journeys and account removal |
| ACC-008–010 | Structured authoring, reviewer, catalogue, pilot and credential suites | Company review, publication, remedial attempt review and grant lifecycle |
| ACC-011–017 | Protected routes, experience shell, privacy and staff access tests | Authenticated personas, MFA and live identity settings |
| ACC-018–021 | Independent approval, protected reader and audit suites | End-to-end approval execution, emergency and anchor recovery |
| ACC-022–025 | Trust & Safety, notification outbox, provider mocks and reporting suites | Appeal remediation, delivery reconciliation and live operations |
| ACC-026–029 | Migration replay, bounded recovery, permission checks and protected routes | Pilot load, full restore, retention and complete signed-in acceptance |

## Release 1 foundations and acceptance

The owner narrowed the remaining work to foundations on 30 December. The CAA can stage a practice set through the existing authoring and governance routes. A reviewed privacy request can initiate an independent decision for a learner profile hold, release or erasure after closure. Local workers can run bounded recovery, reminders, delivery, review tasks and notification cleanup.

The wider retention schedule, other record categories, live scheduling and live email require separate authority. The owner still needs to verify the signed-in workflows. Company review, rights clearance, pilot load testing and full backup restoration remain open. The draft package is ready for review.

### Additional staff checks

- [ ] Select a practice set at /admin/examinations. Verify the bank, 25 pinned questions, draft status and assigned reviewer access. Check that a different author cannot submit or inspect the draft keys.
- [ ] Process a synthetic erasure request at /admin/privacy. Verify the legal reference, independent decision, profile hold and release. Test that an active account or active hold blocks erasure.
- [ ] Run the local maintenance command against disposable data. Check retry, expired leases, deduplication and audit records.

## Local prerequisites

Use the environment variable names in [.env.example](../.env.example). Keep test databases disposable. The isolated migration command requires PHASE15_MIGRATION_ENVIRONMENT=test, PHASE15_TEST_URI pointing to the loopback replica set, and PHASE15_TEST_DATABASE matching the disposable name format. Use the existing worker commands for local, bounded execution only. The provider mock tests use no production sender. Keep live delivery off until the technology lead confirms the verified sender, account endpoint and mailbox monitoring.

## Verification record, 29 December 2026

- pnpm lint --reporter=summary passed with 57 informational style suggestions after formatting the approval policy. The separate pnpm lint:preview --reporter=summary reported 201 errors and 17 warnings in the retained design preview. The design reference is outside application lint.
- pnpm typecheck and pnpm exec tsc --noEmit passed after correcting the replacement fixture type. pnpm test passed 399 tests in 94 files after adding the replacement claim to the mock repository. pnpm test:api passed eight tests in three files after updating the notification and privacy projection fixtures.
- pnpm test:database --testTimeout=90000 --maxWorkers=2 passed 110 tests in 29 files on a disposable MongoDB 8.0.12 replica set. The follow-up pnpm test:database tests/database-integration/identity-access/identity-deletion-marker.test.ts --testTimeout=90000 passed four cases including rollback on closure. The targeted engine suite passed ten cases.
- The isolated migration runner applied 36 migrations, recovered after an interruption at migration 19 and skipped all 36 on replay. An upgrade from the first 28 migrations retained a synthetic profile. Rebuilding the schema and restoring that profile into another database preserved its unique index and rejected a duplicate. This was a single-record recovery exercise.
- pnpm test:e2e --workers=2 --timeout=90000 passed the 60 Chromium, mobile Chromium and Firefox tests and ten WebKit tests. Thirty WebKit checks failed during navigation. A temporary browser library directory supplied missing GTK, EGL, TLS and desktop schemas. A local WebKit wrapper preserved that library path, and host preflight was disabled after checking the executable dependencies. No browser assertions were disabled.
- The WebKit rerun used pnpm test:e2e --config=/tmp/vc-browser-only/built.config.ts --project=webkit --project=mobile-webkit --workers=1 --timeout=90000. The temporary config used the same tests, next start and a 20-second assertion window. Desktop WebKit passed 20 checks. Mobile WebKit passed 18, with two failures during Clerk development handshake redirects. The run preceded the final replacement and account closure changes. Signed-in manual acceptance remains pending.

- The final pnpm build generated 97 pages successfully. The two failing mobile WebKit cases were repeated against that build. The learner routes passed on the first retry. The institution test repeated the Clerk handshake failure, then passed on a separate retry. All 100 browser cases have a passing result across runs. The redirects remain intermittent and require manual investigation. These results are not a clean single matrix run.
- The final pnpm typecheck and pnpm lint --reporter=summary passed. The final database suite covered replacement attempts. The subsequent privacy changes were verified by the four-case identity suite and the eight API tests.
- node --conditions=react-server --import tsx tests/helpers/examination-browser.ts passed on the isolated synthetic learner app. The first run exposed a case-sensitive HTTP method assertion. The next run timed out waiting for network inactivity while the shell polled. The helper now waits for visible controls and a persisted start receipt. The final run passed private authoring, edits, activation, rate limiting, autosave, reload, offline handling, recovery, review, submission and the released result. The test app does not mount the notifications endpoint, so its polling returned 404. The actual notification contract passed separately.

## Foundation verification, 30 December 2026

- pnpm test passed 400 tests in 94 files. The initial run exposed two historical assessment regressions. The objective validation now runs at activation and publication. Both original cases passed on rerun.
- pnpm test:api passed eight cases in three files. pnpm test:database --maxWorkers=2 --testTimeout=90000 passed 112 cases in 30 files on isolated MongoDB 8.0.12. The platform and retention suites exercised exact draft staging, replay, actor scope, profile holds, erasure and worker leases.
- pnpm typecheck, pnpm lint --reporter=summary, pnpm build and git diff --check passed. The build generated 97 pages. Biome reported 59 informational suggestions.
- pnpm db:migrate:phase15 ran on the disposable replica set. The first pnpm worker:maintenance reviews invocation failed to load React in the standalone process. Using the existing worker bootstrap resolved the issue. Two successful invocations produced one quarterly review task.
- Browser testing used a temporary Playwright configuration with next start and a 20-second assertion timeout. The desktop and mobile Chromium projects passed all 40 public and signed-out checks. Firefox and WebKit used isolated desktop libraries and software rendering. The temporary WebKit launcher preserved the library path. Host dependency preflight was disabled for the isolated runtime.
- pnpm test:e2e --config=/tmp/vc-browser-only/built.config.ts --project=chromium --project=mobile-chromium --workers=2 --timeout=90000 passed 40 cases. The same command with --project=firefox --project=webkit --project=mobile-webkit passed 60 cases. Both runs completed with zero failures or skips.
- Branch phase-15-implementation. The 30 December foundation milestone is complete. The next step is owner testing with signed-in roles. The launch and production gates remain open.

## Final Release 1 implementation pass · 30 December 2026

Branch phase-15-implementation. This pass supersedes the foundation-only boundary above. Local checks are recorded below.

| Area | Connected implementation and checks |
| --- | --- |
| Staff | src/proxy.ts, clerk-access-page.tsx, admin/invitations/accept, bootstrap-platform-owner.ts, bootstrap-owner.ts and staff-actions.ts. Check admin redirects, invitation binding, MFA, duplicate bootstrap, audit rollback, last-owner protection and independent protected changes. |
| Learner accounts | admin/users, learner-accounts.tsx, learner-account.ts and the Approval Center. Check search, unauthorized staff targets, stale approval, personal grants, pilot and exceptional eligibility, privacy and cases. |
| Worker and recovery | api/internal/maintenance, api/health, worker/handlers, job-recovery.ts, job-recovery admin action and admin/settings. Test disabled and invalid credentials, bounded work, lease recovery, exhaustion, concurrent retries, independent verification, provider ambiguity and service samples. |
| Privacy | learn/settings/privacy, admin/privacy, api/privacy/export, personal-data.ts, privacy-fulfilment.ts, profile-retention.ts and identity-mongo-unit-of-work.ts. Check requester binding, 24-hour expiry, single use, reissue, private-field exclusion, corrective responses, active consent, category holds, closure and replay. |
| Academic | admin/content/curricula, competencies and reviewers, curriculum-authoring.ts, competencies.ts, reviewer-qualifications.ts and evidence-backfill.ts. Check stale edits, parent and prerequisite cycles, immutable versions, approved backfill, qualification expiry, succession, reassessment and exact external evidence. |
| Enforcement and institution | trust-safety, appeal-restoration.ts, attempt-replacement.ts, sponsorship.ts, participation-recovery.ts and membership repositories. Check pending remedies, rejected approvals, scope isolation, failed recovery, role changes, sponsorship expiry, institution suspension, closure and preserved personal activity. |
| Infrastructure | phase-15-migrations.ts, .env.example, release-checks.yml and check-boundaries.mjs. Apply migrations to a disposable replica set. Check release configuration and rollback evidence before any deployment. |

### Initial staff and independent approval sequence

1. Confirm the company authorization, the single allowlisted verified primary Clerk email, the target database and the appropriate environment. In production require the explicit bootstrap flag and authorization reference. Use the one-time owner command only after approval and remove the activation settings afterward.
2. Sign in through /admin/sign-in with the approved MFA method. Confirm the audit entry and that a different identity cannot repeat the initialization.
3. Invite ordinary approved roles using verified bound recipients. Verify activation, access restrictions and segregation of the auditor. A second eligible Platform Owner, where required, must come through separately authorized company governance. Keep protected requests pending until an independent approver is available.
4. Check the exact previous and requested roles, subject and reason in the Approval Center. Use distinct eligible identities for request and decision. Recheck the current staff state on execution. Record designation and company evidence separately before reviewer activation.

### Manual acceptance and external gates

Use the role checklist above with separate synthetic identities, an isolated replica set, approved test MFA and mocked delivery. Check multi-tab revision collisions, expired sessions, unauthorized direct requests, role changes during approval, cross-tenant isolation, retry after interrupted writes, recovery after expiry, withheld material and keyboard and mobile layouts. Verify accessible error and empty states. Record the actual build, role, expected result, observed result and redacted evidence for ACC-001–029.

| Owner | Required evidence before launch |
| --- | --- |
| Company and product owner | Signed-in acceptance, pilot admission, formal staff and approver designation, protected release sign-off and approved operating procedures. |
| Academic and rights authorities | Actual expertise and identity evidence, reviewed content, verified rights, independent publication and separate discovery permission. |
| Legal and privacy | Age assurance, notices, data rights, retention periods, applicable exceptions, destruction authorization and recovery obligations. |
| Technology and operations | Approved infrastructure, protected branch settings, isolated migration rehearsal, actual restore, load and security evidence, audit anchors, scheduling, verified Zoho sender and monitored mailbox, controlled delivery and deployment authorization. |

The initial bootstrap regression exposed a missing audit-chain fixture. The test now applies the audit migration before either concurrent initialization or a deliberately rejected audit write. This preserves the production requirement for an initialized audit chain.

The final follow-up adds a separate manual contact and verification record for mandatory delivery, independent erasure checks, scoped hold history, token invalidation that preserves unique indexes and a restored-ledger consistency check. The operator must supply the latest authorized ledger and reconcile differences before resuming access. Recovery uses the approved backoff intervals and a two-minute worker lease. The new health route waits for a request before checking database readiness. Cache Components uses the default Node runtime.

### Repository audit and verification · 30 December 2026

The audit compared scope §27 and the 29 acceptance IDs with the Phase 14A and 14B records, the Phase 15 decisions and the latest owner amendments. The table below maps the final review findings to the implementation. The earlier records describe historical milestones. The Git change set is the source file inventory for this pass.

| Review | Implementation evidence | Verification boundary |
| --- | --- | --- |
| R1-01 | Staff routing, invitation handoff, bootstrap claim and audit transaction, protected role changes | Initial owner concurrency and rollback, staff redirects and protected routes. Company-authorized onboarding and signed-in MFA remain manual. |
| R1-02 | Learner search, minimum identity projection, account status requests, history, case links, pilot and eligibility | Existing pilot, entitlement and role tests. Exercise the complete account detail workflow with authorized and denied identities. |
| R1-03 | Protected dispatcher, named jobs, leased execution, audit and retention gates | Worker authorization, expiry, recovery, migration replay and monitoring. External scheduling and its credentials remain gated. |
| R1-04 | Requester-scoped personal data, single-use downloads, reissue, correction, consent and grievance processing | Privacy API and projected data isolation. Verify approved requests and denial paths with signed-in identities. |
| R1-05 | Closure, membership and grant restrictions, provider reconciliation, category holds, erasure and verification | Closure and hold tests. A full backup restore needs comparison with the external post-backup ledger. |
| R1-06 | Versioned curriculum editing and prerequisites, competency parent links and approved historical evidence processing | Domain and repository checks. Confirm the full edit, approval, publication and learner path in a signed-in session. |
| R1-07 | Predecessor links, qualification validity, external evidence recording, reassessment and corrective tasks | Qualification and separation-of-duties tests. Real company evidence and independent reviewer assignments are required. |
| R1-08 | Pending appeal outcomes, approved restoration and replacement attempts | Governance tests check that a submitted applied status cannot declare a completed remedy. Confirm the owning-module effect and audit together. |
| R1-09 | Matching sponsorship and active membership, transactional reconciliation, scoped revocation and retry | Concurrent invitation, role, membership, renewal and recovery tests. Verify personal access after institutional restrictions. |
| R1-10 | Failure inspection, leased recovery, escalation and independent verification | Stale retry and independent verification tests. Inspect operational queues with each authorized role. |
| R1-11 | Critical notification follow-up, provider reconciliation and the approved five-mailbox configuration | Mocked provider and outbox checks. Live delivery requires verified sender, approved account endpoint and monitored reply mailbox. |
| R1-12 | Health checks, authenticated service samples, threshold evaluation and PR verification configuration | Local build, threshold and architecture checks. Hosted CI, infrastructure, security scans and operational telemetry require authorized external configuration. |

The approval register and manual checklist above govern release acceptance. No production bootstrap, persistent migration, reviewer designation, live delivery, scheduler, destructive production cleanup or deployment was executed. The original catalogue remains draft material. No performance or launch claim is inferred from public browser tests.

### Local verification

- pnpm install --offline --frozen-lockfile restored the pinned dependency set after a package-manager reinstallation attempted to update development dependencies. The original lockfile is unchanged.
- pnpm lint --reporter=summary passed with 95 informational style suggestions. pnpm typecheck, node scripts/check-boundaries.mjs and git diff --check passed.
- pnpm test passed 403 cases in 95 files. pnpm test:api passed 9 cases in four files.
- pnpm test:database --maxWorkers=2 --testTimeout=90000 passed 117 cases in 31 files on an isolated MongoDB 8.0.12 loopback replica set. The first full run exposed two incomplete fixtures. The invitation test now initializes the audit chain. The sponsorship test verifies denial without explicit sponsorship, then uses current membership and the approved sponsorship reference. The four targeted suites passed 15 cases before the full rerun.
- pnpm db:migrate:phase15 ran twice in the disposable test environment. The migration ledger contained 39 distinct versions and one audit head.
- pnpm build passed and generated 99 pages. The initial build rejected explicit runtime exports under Cache Components. The two handlers use the default runtime and the health check waits for the incoming request. Type checking, lint and API checks were repeated.

The report export browser regression uses a signed-out WebKit session initialized through the public sign-in screen. A fresh mobile WebKit context repeatedly returned Clerk's dev-browser-missing response before reaching the application redirect. The independent direct HTTP check still verifies that an anonymous report request returns no institutional data. The browser assertion still requires the protected route to redirect to sign-in with the return destination.

The five-project browser matrix covered 100 public and signed-out cases. The initial pnpm test:e2e --config=/tmp/vc-browser-only/built.config.ts --workers=2 --timeout=90000 passed 83 cases. All 15 Firefox navigation failures occurred before launch because GTK 3 was unavailable. The remaining two failures were development handshake loops in desktop and mobile WebKit. Temporary verified Ubuntu libraries, browser wrappers and a built-app server provided the test environment. The browser host preflight was disabled after checking the executable dependencies. The local config used 20-second assertions and the same application tests.

- The Firefox rerun with --config=/tmp/vc-browser-only/firefox.config.ts --project=firefox ran all 20 cases against the same server. All passed.
- The isolated desktop WebKit rerun with --config=/tmp/vc-browser-only/retry.config.ts --workers=1 --project=webkit -g "private assessment and authoring routes require authentication" passed.
- Two isolated attempts reproduced the mobile WebKit loop. The signed-out sign-in initialization probe passed. The final report case in tests/e2e/institution/course-assignment-and-progress.spec.ts passed with --workers=1 --project=mobile-webkit --project=webkit -g "institution report export attempts require authentication" and with --project=chromium --project=firefox --project=mobile-chromium and the same filter. The independent HTTP denial test remains in tests/e2e/institution/cohort-report.spec.ts.
- All 100 cases passed across the original and targeted runs, with no skips. The browser matrix is public and signed-out coverage. Signed-in owner acceptance, formal approvals and operational launch evidence remain open.

The 12 review areas have implementation changes in this branch. The application enforces the configured notification window, token invalidation, category-specific holds and approved erasure. The wider retention schedule is configurable. Policies requiring legal judgment or an external ledger require authorized review. The restored-ledger checker is a callable consistency check. A full operational restoration, destructive policy run and controlled delivery require the separate authority above.

## Release 1 acceptance continuation · 31 December 2026

Branch phase-acceptance-implementation from 2a43f5f. The owner authorized synthetic fixtures and isolated identity simulation for business tests. A temporary loopback copy uses a separate migrated database and an allowlist of synthetic identities. Its provider supplies session and factor evidence. Real application permission checks, audit and ownership checks remain in use. This setup provides no Clerk MFA or middleware evidence. The deployable source contains no simulation.

The examination rate limiter now caps the advertised retry delay at the configured window when client timestamps run ahead of MongoDB. The atomic admission decision remains in MongoDB. Nine learning and progress links rendered through Button now declare non-native semantics. Authenticated server rendering waits for a request before database and clock access in the institution application, support, privacy, learner dashboard, results, lessons, assignment, membership, staff overview, approvals, reviewer and staff settings surfaces. These changes address the observed prerendering errors after successful writes. No schema changes are required.

### Partial verification · 31 December 2026

The shared staff access boundary waits for the request before session evaluation. Reviewer qualifications uses blocking navigation. The database regression seeds both buckets five seconds ahead of the database clock. The isolated two-client test passed. Cross-tenant assignment rejection and concurrent checkpoint convergence passed on rerun.

On the current branch pnpm lint --reporter=summary passed with 101 informational suggestions. pnpm typecheck, node scripts/check-boundaries.mjs, pnpm test (406 in 96 files), pnpm test:api (9 in four files) and git diff --check passed. The interrupted database, browser and production build runs lack final totals. Earlier results remain historical.

The learning-path anchor exposed a button role and keyboard navigation timed out. Support submission persisted once but confirmation was absent at reload. Sign-in hydration errors recurred. The simulated capacity request failed and the staff matrix remains incomplete. See the local internal-docs/full-system-testing.md register. Real MFA, WebKit, external approvals and unfinished ACC workflows remain open. No release acceptance is claimed.

### Dashboard routing · 31 December 2026

The shared Clerk sign-in fallback uses /sign-in/complete. The server resolves the active identity and existing experience permissions before redirecting. An explicit personal preference opens /learn. An institutional preference with active memberships opens /institution. Otherwise authorized staff open /admin, members open /institution and learners open /learn. Missing identities return to sign-in. The institution footer explicitly requests /institution for representatives who may still be applying. The staff entry retains its /admin fallback and MFA gate. Clerk preserves protected return links. No new grants, persistence or configuration are required. Verification pending under ACC-011, ACC-016 and ACC-017.

The eight dashboard cases in tests/unit/identity-access/sign-in-dashboard.test.ts passed using a mocked experience resolver. The development server returned HTTP 307 to /sign-in for an anonymous request to /sign-in/complete after an initial compilation timeout. A signed-in browser attempt ended with an error before confirming the redirect. Live role-specific sign-in remains open. Lint passed with 101 informational suggestions. Type checking, architecture checks, git diff --check, all 414 unit tests and all 9 API tests passed. The test suites ran sequentially with one worker. No new database or build result is claimed for this change.

### Registration redirect retest · 31 December 2026

FST-030 exposed a missing registration fallback. A new verified learner reached the public homepage. SignUp now uses the same /sign-in/complete fallback as SignIn, retaining Clerk return links and server-side experience authorization. No new data or permissions are required. Verification pending.
