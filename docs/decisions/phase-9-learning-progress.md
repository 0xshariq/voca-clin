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
- Learning paths are deterministic and explainable. Use only explicit curriculum prerequisite links, exact authorized versions, active personal enrollments, recorded completion and eligible activity sources. Do not infer prerequisites from hierarchy or sort order. Return no path when required learning or dependencies cannot be verified.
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
