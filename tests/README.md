# Test strategy

Automated tests live outside `src/` and follow the ownership rules in `scope.md`.

## Commands

- `pnpm test` runs unit and module-integration tests with Vitest.
- `pnpm test:database` runs MongoDB integration tests against a development or dedicated test URI; never point it at production.
- `pnpm test:e2e` runs browser checks with Playwright. The Playwright config starts Next.js on port 3000 when no local server is already running, and reuses an existing server outside CI.
- On a fresh machine without a Playwright Chromium browser, run `pnpm exec playwright install chromium` once before `pnpm test:e2e`.

## Test ownership

- `tests/unit/` covers isolated, meaningful logic such as shared navigation behavior.
- `tests/e2e/` checks the rendered public foundation and responsive shell in a real browser.
- Add module, database and API tests only alongside the corresponding approved implementation phases. Keep fixtures and helpers under the existing `tests/fixtures/` and `tests/helpers/` directories.

## Phase 9 coverage

Unit tests cover goal lifecycle, evidence labels and unavailable media completion. Module tests exercise ingestion replay, candidate authorization, title normalization, partial availability, full prerequisite chains, long node IDs and bounded goal link retries. MongoDB tests exercise ownership, association history, concurrent archiving, lease handoff before evidence publication and exact completion across attempts. The [learner browser test](e2e/learner/progress-and-learning-path.spec.ts) verifies signed-out redirects for goals, progress and learning paths. See the [verification record](../docs/decisions/phase-9-learning-progress.md#full-review-verification) for results and limits.

## Phase 10 coverage

- `pnpm test examinations` runs `unit/examinations/lifecycle.test.ts`, `unit/examinations/question-editor.test.ts` and `module-integration/examinations/authorization.test.ts`. These exercise shuffled matching and blank keys, ordering, grant overlap, expiry during asynchronous authorization, immutable snapshots, private references, typed keys, settings, response validation, interruption, revision checks, deadline precedence, coverage gaps and capability independence.
- `pnpm test:database examinations` runs `database-integration/examinations/engine.test.ts`. The suite initializes disposable MongoDB collections and audit state. Review regressions cover atomic submission across contiguous and interrupted grants, worker backoff and parking, learner settlement, two MongoDB clients racing for the final slot, independent buckets, TTL indexing, window recovery and redundant authoring writes. It exercises ownership, simultaneous starts and submissions, stale changes, exact publication eligibility, rights and grant changes, retirement, offline worker retries and terminal-state races.
- `pnpm test:e2e` includes `e2e/learner/examination-attempt-and-resume.spec.ts` for protected learner URLs and reserved administrative URLs. These checks exercise the signed-out boundary.
- `node --conditions=react-server --import tsx tests/helpers/examination-browser.ts` uses Chromium and a temporary loopback-only Next.js application with a request-scoped synthetic learner. It exercises the real screens, HTTP command route, server actions and repositories against an isolated test database. It checks HTTP 429 and Retry-After, retained form input, duplicate creation, cross-exam throttling, lost autosave acknowledgements, later edits and uninterrupted submission with full buckets. Run `pnpm build` first for the compiled application stylesheet. It requires the development/test MongoDB URI, Chromium, a writable temporary directory and permission to bind a local port. It does not exercise Clerk sign-in. Never supply a production URI. See the [verification record](../docs/decisions/phase-10-examinations.md) for execution results.

## Phase 11 coverage — approved evaluation core

Coverage maps the approved automatic-only boundary; it must not imply human evaluation, AI assistance or placement has been approved.

- `pnpm test evaluation` runs `unit/evaluation/objective-marking.test.ts` and `unit/evaluation/result-finalization.test.ts`. Cover exact pinned-version identity, supported objective key types, literal authored alternatives, wrong/empty answers, missing keys and subjective responses remaining pending, self-practice exclusion, lifecycle consistency, and that aggregate counts match item outcomes. Learner-facing score suppression in `assessment-queries.ts` is not directly covered by this unit command.
- `pnpm test:database evaluation` runs `database-integration/evaluation/evaluation-repositories.test.ts` against a disposable transaction-capable MongoDB database. Cover learner/attempt isolation, create replay, append-only correction history, audit records and concurrent creation. Do not run `db:migrate:phase11` against a shared or production database; no migration is authorized by the Phase 11 scope decision.
- `pnpm test:e2e` adds signed-out protection for `/learn/assessments/results/[attemptId]` to `e2e/learner/examination-attempt-and-resume.spec.ts`.
- `node --conditions=react-server --import tsx tests/helpers/examination-browser.ts` covers the authenticated synthetic learner journey, including active attempt-history navigation back to the player, and responsive result detail against disposable MongoDB. It does not exercise real Clerk sign-in or any institution/staff permission path. Use only test data and the existing local Chromium harness.

## Phase 15

Run pnpm test:api for Route Handler contracts. The webhook suite verifies synthetic signatures, replay, throttling and oversized requests. The notification suite checks anonymous denial and private projections. Playwright defines desktop Chromium, Firefox and WebKit plus mobile Chromium and WebKit. Authenticated journeys require isolated Clerk identities and approved MFA.

## Phase 15 verification

Run pnpm test for onboarding, reviewer, rights and provider tests. Run pnpm test:api for webhook, notification and privacy download contracts. Use a disposable transaction-capable loopback replica set and pnpm test:database --testTimeout=90000 for the MongoDB suites. Each suite uses isolated synthetic data. The new tests cover authoring, exam staging, role checks, appeal ownership, duplicate submissions, grant renewal, shared pilot capacity, notification claims and email limits. Provider tests use a mocked transport.

Run pnpm test:e2e --project=chromium --project=mobile-chromium --workers=2 --timeout=90000 for public and signed-out checks. The full matrix also requires Firefox and WebKit host libraries. The new phase15-protected-routes.spec.ts checks seven private entry points. Authenticated owner testing is separate.

The Phase 14B sender and recipient checks use phase14b-bound-email.test.ts and phase15-email.test.ts. The outbox tests cover atomic cohort changes, superseded assignment revisions and delivery leases. Use the disposable replica set for the database configuration. Never enable live email for tests.

Phase 15 coverage includes profile-update-schema.test.ts for optional values and timezone validation, phase15-catalogue.test.ts for draft integrity, phase15-capacity.test.ts for concurrent ownership and sliding-window enforcement, and examinations/lifecycle.test.ts for authoring and response limits. Verification pending.

Check the identity deletion transaction for one reconciliation task, revoked access and repeated events. Verify the exam approval policy against independent requester and approver capabilities.

Phase 15 capacity approval and overrides require an independent decision and preserve existing records after reductions. Use phase15-capacity.test.ts and the organization and sponsorship suites. Verify the reader projection and private cache headers in api-contract/notifications.test.ts.

The governance/phase15-authoring.test.ts suite checks structured draft validation and protected keys. The CAA review flow uses /admin/content/new and /admin/content/[versionId].

The phase15-support.test.ts database suite verifies rollback of owner-module enforcement, denied restoration of a deactivated identity, and isolated visibility of invalidated attempts.

The examination engine database tests cover parked deadline requeue. Review the Q69 matrix for recovery permissions and single-target controls.

The examination engine database tests cover the single-use allowance, preserved original submission and replacement link.

The privacy export API contract now checks optional profile projections. The identity deletion suite checks the shared account closure workflow.

The [Phase 15 verification record](../docs/phase-15-acceptance.md) lists the observed counts, environment, browser retries and coverage gaps. The separate design preview lint result does not affect application lint.

The Phase 15 platform suite covers practice staging, author scope and objective keys. The retention and maintenance suite covers legal hold protection, approval-bound data scope, rollback, leases and repeated review tasks.

The 30 December verification passed all 100 browser cases across five projects. See the [verification record](../docs/phase-15-acceptance.md) for commands and the signed-in checklist.

## Final Release 1 regression map

The closure checks cover staff redirects, transactional bootstrap, scoped participation recovery, privacy redaction and category holds, reviewer succession, monitoring thresholds and authenticated worker gates. Use the temporary replica set and the full browser matrix as described in the acceptance record. Signed-in testing requires separate authorized test identities.

The owner bootstrap regression uses a synthetic .env.local and mocked Clerk and MongoDB boundaries. Verify address normalization, process precedence and production isolation without provisioning an account.

The privacy and settings form regression checks the rendered submit controls and the selected recovery decision.

Phase 16 coverage checks the public route directory, existing enquiry links, mobile navigation, the article reader, unknown slugs, legal indexing and sitemap isolation. Public content checks use the same five browser projects as the application shell.

The 30 December 2026 run passed all 15 Phase 16 cases. The desktop WebKit learner redirect passed on the full single-worker project rerun after two failures. See the [verification record](../docs/decisions/phase-16-public-website.md#verification).

All 125 browser tests passed on 30 December 2026. The Version 1.0 draft checks in tests/e2e/phase16-public-website.spec.ts cover both documents, 34 section destinations, keyboard navigation, return links, mobile width, draft notices, the open effective date, the support email, noindex and registration links outside the form. Signed-in account verification requires local test accounts.
