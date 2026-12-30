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
