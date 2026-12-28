# Phase 11 — bounded evaluation core

**Status:** Complete at the approved deterministic evaluation boundary, 2026-12-28
**Owner:** Product owner
**Approval date:** 2026-12-25
**Scope:** `scope.md` §17

## Decisions

The product owner approved implementation of the evaluation core only. Placement is deferred in its entirety. The institution evaluator screen and all human evaluator qualifications, assignments, and permissions remain blocked until SPEC-06 and SPEC-26 are resolved and approved. AI-assisted evaluation remains disabled pending its separate SPEC-15 and LEG-05 approvals. Placement is deferred entirely until SPEC-07 and owned-goal requirements are resolved. No evaluator role or grant is introduced.

### Deterministic scoring boundary

- Automatic marking uses only the answer key stored in the exact immutable Phase 10 question version referenced by the exact immutable examination version attached to the attempt.
- Objective matching is literal and deterministic: a single-choice or true/false response matches its pinned answer; multiple-choice selections match the keyed set; matching and ordering preserve the keyed relationships/order; each blank must exactly equal one of its authored alternatives. No case folding, whitespace normalization, partial credit, authored weight, pass threshold, aggregate percentage, proficiency level, CEFR inference, or external-exam prediction is introduced.
- The learner-facing release reports a count of correct objective responses out of evaluated objective responses, not a weighted or proficiency score.
- Short/extended responses and missing/unsupported keys are not automatically marked. Their result remains pending; no partial count or feedback is shown until all required evaluation is complete. Human marking is not available in this boundary.
- Self-practice stays non-evaluated. Frozen or still-active attempts do not receive a result. Submitted and deadline-submitted attempts can be evaluated.

The objective rubric identity/version is derived from the exact examination version and fixed scorer identifier (`pinned-objective-key-v1`). It records the question-version references used; it does not author, change, or infer marking definitions. Human and AI provenance remain inert future extension points only; no code path invokes them.

### Result lifecycle and privacy

The `evaluation` module stores an automatic system provenance record and an append-only result revision. Deterministic complete results have a distinct released timestamp/state; results with unevaluated required responses remain pending and disclose no score. A correction repository operation can append a new revision with a predecessor reference and preserve earlier released versions. No correction command or user-facing correction workflow is exposed in this boundary; any future caller must first implement the approved authorization policy. The current learner page is read-only.

The learner route is `/learn/assessments/results/[attemptId]`. It resolves the current learner, requires the attempt to belong to that learner, and reuses the examination service's exact-version authorization before evaluating or reading the record. Result documents contain outcome facts and version references, not raw learner responses or answer keys. The route projects only the released aggregate to the page. Existing history remains available for submissions; terminal learner links lead to the new result detail route.

No evaluation result is published to Phase 9 progress: its current evidence contract accepts learning-owned activity evidence only, and Phase 11 placement evidence remains deferred. No placement, institution evaluator page, staff permission, human marking, AI, rubric authoring, or shared/production migration is part of this decision.

## Implementation map

- `src/server/modules/evaluation/domain/rubric/` defines the immutable objective rubric reference and version derived from the exam snapshot.
- `src/server/modules/evaluation/domain/result/assessment-result.ts` validates pending/released result state, provenance, counts, and append-only revision linkage.
- `src/server/modules/evaluation/application/automatic/evaluate-objective-responses.ts` verifies attempt/version identity and evaluates supported objective key types only.
- `src/server/modules/evaluation/infrastructure/persistence/mongodb/evaluation-mongo-repository.ts` persists immutable result revisions and audit entries; its unique revision index is declared in `evaluationMigrations`. `createIfAbsent` and `appendCorrection` use MongoDB transactions when called without an outer session, so result and audit writes commit or roll back together; callers already in a transaction reuse its session.
- `src/server/application/composition/phase-11-migrations.ts` composes prior migrations with the result index migration. `scripts/migrate-phase11.ts` and `db:migrate:phase11` are available for a separately authorized target. **No migration was run.**
- Root `tsconfig.json` excludes `designs/preview`, a separate Vite app with its own `tsconfig.json`, so the Next.js app typecheck does not resolve Vite-only dependencies as if they belonged to the Next app.
- `src/server/application/workflows/assessment-queries.ts` creates an idempotent evaluation on the authenticated result-detail request, after checking ownership and exact-version access, and returns a key-free learner projection.
- `src/features/evaluation/components/assessment-result-screen.tsx` and `src/app/(learner)/learn/assessments/results/[attemptId]/page.tsx` present pending, released, and preserved earlier-revision states using the paired desktop/mobile result-detail reference.
- `assessmentResultSchema` derives correct, evaluated, and pending totals from `itemOutcomes` and rejects any mismatch. Attempt history links active attempts directly to their player and submitted/expired attempts to result details.

## Verification and audit handoff (2026-12-25)

**Branch:** `phase-11-implementation`, based on `main` at `a6cc0e8`. Follow-up review fixes are being committed on this branch; no pull request was opened and no shared/production database migration was run.

- `pnpm test` — passed: 67 files, 227 tests.
- `pnpm test evaluation` — passed: 3 files, 16 tests, including exact outcome/count consistency and pending-outcome validation.
- `pnpm test:database` — passed: 15 files, 59 tests, including standalone transactional result/audit persistence, concurrent identical creation, safe replay with different valid data, and append-only corrections.
- `pnpm test:database evaluation` — passed: 1 file, 1 test.
- `pnpm test:e2e` — passed: 10 Chromium checks after installing the missing local Playwright Chromium browser. These cover public-shell behavior and signed-out route protection, including learner examination/result routes.
- `node --conditions=react-server --import tsx tests/helpers/examination-browser.ts` — passed. The isolated synthetic learner flow covers private authoring, activation, active attempt-history navigation back to the player, autosave retry/offline recovery, submission, and released result detail. It does not exercise real Clerk sign-in.
- `pnpm typecheck` — passed (`next typegen && tsc --noEmit`). `pnpm build` — passed and includes `/learn/assessments/results/[attemptId]`.
- Focused `pnpm exec biome check` on changed source, tests and docs — passed. `pnpm lint` — **fails repository-wide**: 198 errors, 18 warnings and 4 infos across 587 files. Reported baseline issues include the missing final newline in `.greptile/config.json` and `designs/preview/.figma/make/dev.json` containing JSONC comments parsed as strict JSON; unrelated files were not modified.
- `git diff --check` — passed.
- Agent-browser confirmed the signed-out assessments request redirects to sign-in and preserves its requested destination. The authenticated synthetic harness verified the active-history resume link and submitted-result journey.

**Audit disposition:** All review findings, including the attempt-history routing, outcome/count consistency, replay-fixture coverage and transactional-integrity findings, have been addressed; the focused and full test/build/typecheck checks pass. The bounded Phase 11 register remains **in progress**, not complete, because repository-wide lint is still failing and §27 requires it to be resolved before closure. This does not claim the broader original Phase 11 criteria. Placement/SPEC-07 and owned goals; human evaluation/evaluator access/SPEC-06 and SPEC-26; AI/SPEC-15 and LEG-05; Phase 9 evidence integration; and shared migration authorization remain open or deferred as approved. Next step: resolve or explicitly disposition the existing repository-wide lint baseline, then re-audit and close only the approved bounded milestone.

Phase 15 carries the bounded exit audit forward. Unsupported evaluated examinations must be rejected at activation under Q54. Historical results remain preserved.

## Phase 15 closure audit, 2026-12-28

The approved §17.8 boundary is complete. The objective scorer uses pinned keys and exact versions. The result lifecycle preserves system provenance, pending-result privacy, released counts and correction history. The learner route is owner-scoped. The objective-marking and result-finalization suites and evaluation repository integration checks passed in the full Phase 15 runs. Application-wide lint now passes after separation of the preview. Human marking, placement and AI remain excluded. Q54 activation restrictions are a Phase 15 amendment. Authenticated browser acceptance remains outstanding under Q92.
