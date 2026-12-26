# Engineering decision records

Use this directory for durable decisions that affect architecture, product boundaries, operations, security or delivery. `scope.md` remains the authoritative Release 1 implementation plan; decision records explain a choice and its rationale and do not silently override product requirements.

## Recording a decision

For each material decision, record:

- Identifier and concise title.
- Status: Proposed, Accepted, Rejected, Superseded, or Open.
- Decision owner and approval type (product owner, Ricoz/company, legal/security, or technical).
- Date and affected phase/scope sections.
- Context and constraints, considered options, decision/rationale, consequences and follow-up actions.
- Any gate that remains before implementation, production deployment or public claims.

Do not mark a technical choice accepted merely because it appears in a proposal. Company approvals, legal reviews and product-owner decisions are separate. Do not invent pricing, academic standards, regulatory recognition, retention periods or service-level targets.

## Change control

1. Search this directory and `scope.md` for an existing decision before creating a record.
2. Update a superseded record's status and link the replacing decision; preserve history.
3. Update affected sections of `scope.md` and architecture docs in the same change.
4. Leave unresolved items explicitly Open and name the implementation phase they block.
5. Keep secrets and personal data out of decision records.

## Phase 5

[Profile, reference data and consent foundation](phase-5-foundation-only.md). Goal management remains open.

## Phase 6

- [`phase-6-organization-boundaries.md`](phase-6-organization-boundaries.md) records the approved organization roles, invitation policy, accepted-seat capacity semantics, independent entitlement resolution, and verification/notification boundaries. SPEC-05, SPEC-06, SPEC-09, and SPEC-20 remain open as described there.

## Phase 7

- [`phase-7-foundation-boundaries.md`](phase-7-foundation-boundaries.md) records the approved backend-only foundation, exact-version publication gates, and explicit deferrals. It does not mark the full phase complete.

## Phase 8

[Personal learning milestone](phase-8-learning-delivery.md). See [audit and unresolved handoffs](../release-1-audit.md) before reviewing Phase 9.

## Phase 9

[Learning goals, factual evidence and prerequisite-aware paths](phase-9-learning-progress.md) records the approved scope and remaining gates.

## Phase 11

[Bounded deterministic evaluation core](phase-11-evaluation.md) records the approved implementation boundary, deferred gates and verification status.

## Phase 12

[Bounded credentials and complete learner journey](phase-12-credentials.md) records the approved completion-only credential boundary, self-reported external claims, deny-by-default administration, the learner dashboard and credentials views, the review follow-up fixes and the remaining gates. Phase 12 is complete at that bounded scope; authenticated browser verification of signed-in screens remains outstanding.

## Decision register

The working register and gates are in [`open-decisions.md`](../open-decisions.md). Phase 0 documentation is a review package, not evidence that every proposed architecture choice or release phase has been approved.
