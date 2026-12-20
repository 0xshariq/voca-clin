# Phase 9: Learning goals, evidence and learning paths

- **Status:** Bounded implementation authorized; verification and remaining gates are tracked below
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

## Remaining constraints and gates

- No production competency catalog or evidence mappings are seeded. Mapping creation is not exposed as a learner or public action. A non-empty approval reference is not proof of academic approval or staff authorization; any protected mapping workflow remains gated by the applicable approval and permission decisions, including SPEC-26.
- `SPEC-01`–`SPEC-04`, `SPEC-07`, `SPEC-08`, LEG-01 and the relevant content/media approvals remain open for catalog-based, academic, placement, rights and media claims. Their open status does not block generic goals or factual, exact-source evidence within this approved boundary.
- The competency-state and skill-proficiency schemas do not have evidence-backed transition, interpretation, confidence or persistence workflows. No such output is displayed.
- Phase 11 remains the owner for evaluation and placement evidence. Institutional progress/reporting remains outside this implementation.
- Goal completion, curriculum completion, retakes, analytics, AI, and media-derived evidence remain unavailable.
- Logic implementation is documented before the test/verification pass, per the owner's requested workflow. Add final test, lint, typecheck, build and browser-check outcomes here after those checks are run. No migration or external provider operation is part of that verification.
