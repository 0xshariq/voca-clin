# Phase 6: Organization and entitlement boundaries

- **Status:** Accepted
- **Decision owner:** Product owner
- **Approval type:** Product decisions, with remaining gates explicitly preserved
- **Date:** 2026-12-03
- **Affected scope:** `scope.md` §12.1–12.7; Phase 6

## Context

Phase 6 establishes organization membership and entitlement foundations. The scope named six organization roles without enumerating them and left invitation expiry, capacity counting, overlapping entitlement access, and onboarding verification/notification boundaries unresolved. This record captures the product owner's selections so implementation does not infer policy from UI or framework conventions.

## Decisions

1. **Roles:** Owner, Admin, Coordinator, Teacher, Evaluator, Learner. These are organization-tenant roles, separate from Platform Operations staff roles, and permission checks are least-privilege and tenant-scoped. Phase 6 grants Owner organization lifecycle/member/cohort/assignment management; Admin the same implemented management actions except organization closure; Coordinator member invitations, cohort and assignment management; Teacher cohort/assignment read access; Evaluator and Learner organization-read only. Evaluator actions remain constrained by SPEC-06: qualification-gated evaluation is not enabled until qualifications and permissions are approved.
2. **Invitations:** Seven-day expiry, single-use cryptographically random token, digest-only token storage, verified-email binding at acceptance, and revoke/resend support. Resend invalidates the previous token and issues a new one. Email delivery is deferred until SPEC-20 is resolved; an invitation link can be shared out of band.
3. **Capacity:** Count accepted memberships only; pending invitations do not reserve capacity. A cap is enforced only when policy explicitly defines it. No cap/default is set until SPEC-09 is resolved.
4. **Entitlements:** Independent grant union. Access is permitted when either active personal or organization grant independently allows the capability. Preserve grant/source context for attribution and usage, and do not merge ownership or usage. Paid plans, free tiers, pricing, and limits remain excluded pending SPEC-09.
5. **Onboarding:** No organization-verification requirement in Phase 6. No verification status or claim is implied; SPEC-05 remains open. Paid workflows remain out of scope.

## Consequences and remaining gates

- Organization registration and membership are not evidence of institutional verification.
- Invitation creation must not disclose raw tokens except through the invitation URL shown to the inviter once; only the token digest is persisted. Acceptance must use the authenticated account's verified email and be atomic/idempotent.
- Resend/revoke and acceptance must be tenant-scoped and safe under concurrent requests.
- No email provider/channel is selected or invoked; SPEC-20 remains open.
- No default capacity or commercial offer may be seeded; SPEC-09 remains open.
- Evaluator permissions are not broadened by the role name; SPEC-06 remains open.
- Member role editing remains disabled in the institution UI until the product owner explicitly lifts the gate; no role-assignment action or control is exposed.
- Verification workflows and evidence are not implemented; SPEC-05 remains open.
