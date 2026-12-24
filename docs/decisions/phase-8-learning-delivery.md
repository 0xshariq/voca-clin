# Phase 8: Learning delivery decisions

- **Status:** Complete at the owner-directed currently enabled personal-learning boundary; full-scope criteria and independent gates remain open
- **Decision owner:** Product owner, confirmed in the implementation review
- **Approval type:** Product scope, learner routes and activity behavior
- **Recorded:** 2026-12-17
- **Affected scope:** `scope.md` §14.1–14.6 and the learner routes in `docs/design-inventory.md`

## Context

Phase 8 was ready to begin, but the roadmap and route inventory differed on the course URL, and the activity taxonomy and enrollment behavior needed explicit confirmation. Phase 7 provides a provider-neutral object-storage port only. It does not approve an object-storage provider, media policies, or actual authorized media delivery.

## Decisions

- Use `/learn/courses`, `/learn/courses/[courseId]`, `/learn/courses/[courseId]/lessons/[lessonId]`, `/learn/practice`, and `/learn/practice/[activityId]`.
- Learning goals are optional context for an enrolment. Enrolment requires an existing personal or organization entitlement grant; no free tier, price, or access grant is inferred.
- Language skills are Reading, Listening, Writing and Speaking. Approved activity types are reading, listening, video, single choice, multiple choice, true/false, fill in the blank, matching, ordering, short answer, extended response and speaking practice. Activities may target one or more skills. Do not add activity types without approval.
- Use versioned discriminated payload schemas, runtime validation and shared contracts. Keep learner-facing content separate from protected answer keys and evaluation data.
- Keep governance's opaque published version IDs distinct from numeric learning-activity schema versions. Store immutable mappings between the two, resolve and revalidate them server-side, persist the exact published ID on attempts, preserve historical mappings/attempts, and never fall back to the latest version when an exact mapping is unavailable.
- Reading material uses safe structured content blocks: headings, paragraphs, lists and quotations. Media references use opaque IDs and immutable versions, not storage URLs.
- Deterministic activities may show per-item correctness and an optional explanation after a response. Compare accepted text answers using Unicode-normalized, case-insensitive matching with repeated whitespace collapsed; show multi-part correctness per part. Do not add aggregate scores, pass thresholds, subjective/AI grading, speech recognition or pronunciation scoring.
- Exclude AI feedback from Phase 8. Do not seed launch catalog or learning content whose values have not been approved; test fixtures may be used for automated tests.
- Keep media delivery provider-neutral. Actual audio/video delivery must wait for the applicable company/security approvals and approved storage, validation, quarantine and authorized-delivery policies. This decision does not resolve APP-03, APP-05, APP-06, SPEC-25, LEG-01 or other independent gates.
- Enrollment identity is learner + immutable curriculum version + personal/institutional context, including organization and applicable assignment identity. Return the existing active enrollment for the same identity only after revalidating authorization; enforce active uniqueness atomically. Keep separate context enrollments distinct, preserve history, and create a new record after withdrawal. Do not reset or reactivate completed or withdrawn enrollments, or introduce retakes.
- Enrollment lifecycle states are `active`, `completed`, and `withdrawn`. Learners may withdraw personal enrollments and institutional enrollments only where explicitly permitted; deny institutional withdrawal by default where policy is absent, and never permit learner withdrawal from mandatory assignments. Loss of authorization restricts access without changing lifecycle or deleting progress.
- Personal enrollment requires applicable personal entitlement and rejects organization/assignment context. Institutional self-directed enrollment requires applicable organization entitlement, active membership, and explicit policy permission; if that permission cannot be established, fail closed. Assignment enrollment additionally requires active membership and a matching active assignment with validated learner targeting, tenant ownership, exact curriculum version, availability, and eligibility. Derive the organization from trusted records and never substitute personal entitlement for institutional entitlement or the reverse.
- Completion is server-determined against approved curriculum completion criteria. Preserve completion and withdrawal timestamps and progress history; do not allow re-enrollment after completion or automatic resets. The repository currently has no approved completion-criteria evaluator or explicit institutional self-directed enrollment policy; those paths remain blocked until the owning policy is available.
- Learner routes and Server Actions now use a composed authorized exact-version reader, personal entitlement checks, and active personal enrollment checks for course activities. The learner-goal reader remains an owning-module dependency; supplied goals fail closed if they cannot be verified. Institutional enrollment/withdrawal remains unavailable where its policy is absent.
- The owner closed the Phase 8 milestone on 2026-12-18 at the currently enabled personal-learning boundary. This does not claim that every original §14.6 criterion is satisfied, assign currently unowned work to a later phase, or waive any approval or release gate; see the open-gate register in `scope.md` §14.6.
- The supplied `designs/desktop/learning-discovery.png` advertises free-account access and contains unapproved sample course/practice/assessment listings. This conflicts with grant-required enrollment and the no-unapproved-content rule. The supplied desktop/mobile lesson references also contain sample clinical dialogue not approved for launch. Learner routes/screens are implemented with server-side grant checks and must not copy those claims or samples; reconcile the design references before approving or populating launch content. The AI control shown by supplied practice designs is excluded by the approved no-AI decision.

> **Reference update, 23 December 2026.** The paths and artwork observations above describe the Phase 8 snapshot. Use the current [discovery](../../designs/figma-make/desktop/shared/discovery.png), [lesson and practice map](../design-inventory.md) and the original access rules. This changes no Phase 8 decision.

## Consequences

- Phase 8 can implement activity content, attempts and learner experiences without creating an assessment engine or claiming proficiency.
- Course pages may show an empty state until approved published content exists. Test fixtures must not be used as launch content.
- Audio/video payloads may reference approved media, but playable URLs must be produced only by an authorized delivery integration after its gates are satisfied. Do not report the Phase 8 media-delivery criterion complete before then.
- Progress evidence and proficiency calculations remain in Phase 9. Institutional learner reporting remains outside Phase 8.
- Enrollment authorization must go through owning-module ports. Existing organization assignments do not encode mandatory/optional withdrawal policy, assignment availability windows, or institutional self-directed enrollment permission, so callers must deny those cases unless a trusted policy source supplies the required decision.
- Phase 7 provides only the approved backend foundation: generic rights/review/version records, curriculum references and a provider-neutral object-storage port. LEG-01, SPEC-08, SPEC-26, storage/security policy, APP-05, APP-06 and SPEC-25 remain dependencies for the content/media capabilities Phase 8 needs. Phase 15 must verify private delivery, quarantine and durable jobs after implementation; none of these dependencies or approvals are represented as present.
- At the time this Phase 8 decision was recorded, Phase 9 had not started. The product owner has since approved a bounded Phase 9 implementation; see [the Phase 9 learning-progress decision](phase-9-learning-progress.md) and `scope.md` §15. Phase 11 remains the owner of evaluation/placement evidence, and Phase 8 media and curriculum-completion gates remain open.
- Phase 8 migrations include the existing Phase 6 and 7 migrations plus learning indexes. Applying them to a shared database is an operational action; test-only migration runs do not authorize deployment.
- The Phase 8 implementation checkpoint and open-gate register are maintained in `scope.md` §14.6. Passing unit/database/typecheck/lint/build checks verifies the currently enabled personal flow, but does not close missing policies, approved launch content, media approvals, browser acceptance, or operational/release gates.

## December 19 audit note

The [implementation audit](../release-1-audit.md) records a domain-level completion check with unavailable playback, missing authenticated browser specs and open producer responsibilities. Preserve the December 18 boundary. Apply §14.7 during Phase 9 review. The proposed follow-ups remain subject to owner review.
