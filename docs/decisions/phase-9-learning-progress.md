# Phase 9: Learning goals, evidence and learning paths

- **Status:** Complete within the approved scope on 20 December 2026
- **Decision owner:** Product owner
- **Recorded:** 2026-12-19
- **Affected scope:** `scope.md` §15 and the Phase 8-to-9 handoff in §14.7

## Approved behavior

- Competency IDs are opaque and stable. Definitions are versioned and hierarchical. Do not seed production academic definitions, infer thresholds, or interpret quiz outcomes as CEFR or another proficiency scale.
- Evidence eligibility is source-specific. Reading can contribute participation only. Deterministic supported activities can contribute server-evaluated, factual per-part performance. Listening, video and speaking-practice evidence remains excluded unless verified playback/participation exists. Keep raw responses and answer keys in Learning; progress receives only exact source references and permitted outcome facts.
- Learning owns the completed-attempt source reader. Progress consumes bounded, replayable batches with per-learner checkpoint leases and idempotent evidence identity. Do not add a queue provider. Backfill only historically verifiable attempts, preserve evidence after ordinary content retirement, and allow one source to map to multiple competencies.
- Learner-authored goals are generic and independent of academic catalogs. Support create, list, edit, pause, resume and archive, with explicit many-to-many links to owned enrollment and evidence records. Keep goal completion unavailable until its criteria are approved.
- Competency state names may be represented, but do not infer state transitions or proficiency scores/confidence from quiz percentages. Do not expose unsupported estimates.
- Learning paths are deterministic and explainable. Use only explicit curriculum prerequisite links, exact authorized versions, active personal enrollments, recorded completion and eligible activity sources. Do not infer prerequisites from hierarchy or sort order. Withhold suggestions that depend on unverifiable learning. Disclose unavailable linked learning while retaining independently verified suggestions.
- The approved learner routes are `/learn/goals`, `/learn/progress` and `/learn/learning-path`. The pages must use the existing VocaClin shell/design system and disclose unsupported metrics or unavailable dependencies rather than inventing recommendations.

## Implementation boundary

- `progress-competencies` owns versioned competency definitions, exact-source mappings, factual evidence, processing state and checkpoint persistence. The learner-facing progress view shows recorded evidence and processing outcomes only.
- Learning projects exact-version attempts into a safe source model and computes permitted deterministic part outcomes server-side. The ingestion operation is bounded to 100 sources per call; a learner action requests a batch of 50 and can be repeated to continue.
- Goals and associations are owner-scoped. Revoking a link records a revocation timestamp; it does not delete the link or the evidence.
- Curriculum nodes carry explicit `prerequisiteNodeIds`, validated for existing references, duplicates, self-reference and cycles. A prerequisite node requires the exact published activities it contains; missing/unsupported prerequisite candidates block dependent recommendations.
- The migration command is `pnpm db:migrate:phase9`. No shared, development or production migration is authorized or run by this code change.

## Review clarifications · 20 December 2026

- Batch totals count processed sources, including replays. A source can produce several evidence records or no new inserts. Goal links and progress entries identify individual records by evidence ID, including historical goal links.
- Each lease acquisition increments the learner checkpoint revision, even after expiry without a cursor advance. MongoDB compares this generation atomically on each source status write. A later retry can replace a failure and earlier batches cannot overwrite newer results.
- Path requests validate personal access and owned active enrolments, reuse each published curriculum and exact activity lookup within the request, and read completion separately per enrolment. Repeated references within a node produce one candidate. Distinct nodes and enrolments retain separate identities. All prerequisites must be eligible and complete, regardless of list length. A prerequisite recommendation keeps its dependent explanation in either traversal order.
- Practice and lesson completion redirects explain unavailable media or participation verification and leave the attempt open. Competency creation can fail for a duplicate identifier or code or a missing parent version.

## Remaining constraints and gates

- **Mapping revision policy is open.** The current reader considers every exact-source revision whose date window includes completion, including permitted historical backfills. Overlapping revisions with different competency targets can both contribute evidence. No current authoring flow creates a second revision. Before introducing overlapping revisions, the owner must decide whether later revisions supersede earlier ones and how to handle existing evidence. Independent mappings to multiple competencies remain supported.
- No production competency catalog or evidence mappings are seeded. Mapping creation is not exposed as a learner or public action. A non-empty approval reference is not proof of academic approval or staff authorization; any protected mapping workflow remains gated by the applicable approval and permission decisions, including SPEC-26.
- `SPEC-01`–`SPEC-04`, `SPEC-07`, `SPEC-08`, LEG-01 and the relevant content/media approvals remain open for catalog-based, academic, placement, rights and media claims. Their open status does not block generic goals or factual, exact-source evidence within this approved boundary.
- The competency-state and skill-proficiency schemas do not have evidence-backed transition, interpretation, confidence or persistence workflows. No such output is displayed.
- Phase 11 remains the owner for evaluation and placement evidence. Institutional progress/reporting remains outside this implementation.
- Goal completion, curriculum completion, retakes, analytics, AI, and media-derived evidence remain unavailable.

## Verification · 20 December 2026

- `pnpm test` passed 191 tests across 61 files. Regression coverage includes evidence labels, media completion denial, competency creation errors, repeated references, authorization reuse, both candidate orders, 101 prerequisites and ineligible completions.
- `pnpm test:database` passed 47 tests across 13 files using isolated test databases. This includes owner-scoped goal reads with mutation inputs, replay deduplication, link revocation history and a retry followed by a stale status write. No shared database migration was run.
- `pnpm typecheck`, `pnpm lint` and `pnpm build` passed.
- `pnpm test:e2e --workers=2 --timeout=90000` passed all 8 Chromium tests after a public enquiry navigation timed out at 30 seconds. The first run also logged a Clerk sign-in hydration mismatch. The Phase 9 browser test checks signed-out redirects for all three routes. Authenticated learner journeys remain unverified in the browser.

This closes the approved generic goals, factual evidence and deterministic paths milestone. The remaining gates above and the broader §15.7 criteria stay open where they exceed that approval.

## Full-review follow-up · 20 December 2026

Branch `phase-9-implementation`. All eight findings were confirmed and addressed within the approved Phase 9 scope.

- **Evidence publication.** `ingest-learning-evidence.ts` passes the checkpoint token and generation through the evidence port. `ProgressEvidenceMongoRepository.createOrGet` checks learner, token, revision and expiry against MongoDB server time. It increments an internal checkpoint counter and upserts the logical evidence identity in one transaction. This write conflicts with concurrent lease replacement. A lost lease cannot publish new records visible to progress or goal linking. Replays preserve existing evidence. The existing failure, retry and generation-protected status paths remain in place.
- **Goal links.** `GoalLearningAssociationMongoRepository` checks ownership and active status and increments an internal association counter on the goal in the same transaction as linking or unlinking. A concurrent lifecycle update forces a fresh check. An inactive or missing goal returns the existing active-goal error. Duplicate recovery returns the current active link or retries insertion if it was revoked, with three insert attempts at most. Revoked links remain historical. Both transaction guards use the existing MongoDB transaction capability and initialize their counters on write. No migration or new configuration is needed.
- **Path candidates.** `learning-delivery.ts` trims display titles to the 500-character display limit and uses “Untitled activity” for blank titles. The path parser accepts curriculum node IDs beyond 128 characters without truncation. `ActivityAttemptMongoRepository.hasCompletedActivity` looks for any completed attempt matching learner, enrolment, assignment, activity version and publication. The lesson player still resumes the latest attempt.
- **Readiness and disclosure.** `learning-path-recommendation.ts` checks eligibility and recorded completion at every prerequisite in the acyclic graph. A completed intermediate activity cannot hide an unavailable or unfinished ancestor. The candidate reader and `generateLearningPath` carry an availability flag through the learner page to `LearningPathView`. If a linked enrolment or curriculum cannot be verified, `/learn/learning-path` displays a generic notice alongside any verified suggestions without exposing restricted titles or identifiers. No access rules or scoring policies change.

### Full-review verification

- `pnpm test learning-path-generation path-candidates goal-association-retry learning-evidence-ingestion` passed all 14 tests in four files. `learning-path-generation.test.ts` covers long node IDs, completed intermediate prerequisites and partial paths. `path-candidates.test.ts` checks title fallback, normalization, restricted links and fully verified results. `goal-association-retry.test.ts` simulates revocation during duplicate recovery and verifies the retry limit. The ingestion suite checks replay and exclusion.
- `pnpm test:database progress-repositories activity-attempt-repository` initially failed during sandbox DNS resolution. With network access, all eight tests passed. `progress-repositories.test.ts` verifies expiry, token and generation mismatches, no visible evidence after handoff, archive during authorization and link history. `activity-attempt-repository.test.ts` checks that a newer open attempt remains resumable without erasing a prior completion and that different learner, enrolment, publication, version or assignment contexts cannot supply completion.
- `pnpm lint`, `pnpm typecheck`, `pnpm build` and `git diff --check` passed. Biome flagged a redundant status role during editing, which was removed before the full run. `pnpm test` passed 195 tests in 62 files. `pnpm test:database` passed 49 tests in 13 files using isolated databases on a transaction-capable MongoDB deployment. No shared migration ran.
- `PLAYWRIGHT_BROWSERS_PATH=/tmp/vc9-browsers pnpm test:e2e --workers=2 --timeout=90000` passed eight Chromium tests with the local Next.js server and Clerk development configuration. Console warnings concerned development keys and terminal color settings. The signed-in partial-path notice has module coverage for its data but remains unverified in a signed-in browser.
- Final suites had zero failures and zero skips. The approved milestone remains complete. Review and merge the local changes through the Phase 9 PR before starting a new branch from updated main. Phase 10 still requires user review and approval. The mapping revision decision and other gates above remain open.
