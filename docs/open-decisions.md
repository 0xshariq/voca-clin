# Open decisions and implementation gates

The [Phase 15 decisions](decisions/phase-15-release-readiness.md) supersede the historical register below. See Part 5 for external approvals. Product approval covers a controlled adult India pilot, text-first learning, free access, protected authoring, scoped staff access, MongoDB-backed recovery and Zoho integration code. Production credentials, migration execution, live pilot and deployment remain separately gated.

`scope.md` section 25 is authoritative for the complete issue list. This register groups its existing identifiers by gate so a proposal is not mistaken for an approval. Phase 0 does not resolve decisions that require product-owner, Ricoz/company, legal/security, academic or operational owners.

## Technical/company approval gates

| Scope ID | Decision needed | Blocks |
|---|---|---|
| APP-01 | Ricoz approval for Next.js backend exception; otherwise Express.js with unchanged domain/application boundaries | Production backend framework and deployment |
| APP-02 | Ricoz approval for Vercel-first deployment | Production hosting |
| APP-03 | Production managed MongoDB provider/hosting approval; dependent search choice | Production database/search |
| APP-05 | Worker hosting choice (Vercel Daemons or managed container host) | Production worker deployment |
| APP-06 | BullMQ and managed Redis candidate/provider approval | Durable queue |
| SPEC-24 | Release cadence, maintenance windows and CI/deployment tooling | Release process |
| SPEC-25 | Queue/workflow engine for approvals, work items and scheduled reports | Durable workflow/job implementation where required |

## Product and academic gates

| Scope ID | Decision needed | Blocks |
|---|---|---|
| SPEC-01 | Initial profession pathways and specialty taxonomy | Production catalog seeding and later goal/curriculum workflows; not the Phase 5 foundation milestone |
| SPEC-02 | English proficiency coverage | CEFR-backed goal, placement and learning-path features; not the Phase 5 foundation milestone |
| SPEC-03 | Destination priorities | Later destination goal/reference-data and curriculum workflows; not the Phase 5 foundation milestone |
| SPEC-04 | External examination programmes | Exam-preparation catalog and mapping workflows; not the Phase 5 foundation milestone |
| SPEC-06 | Evaluator qualifications and permissions | Manual evaluation policy/assignments |
| SPEC-07 | Placement methodology, validation and score interpretation | Placement outputs or level claims |
| SPEC-08 | Content review staffing and service levels | Editorial readiness |
| SPEC-15 | Whether optional AI support enters R1 | Any R1 AI task; core product remains usable without AI |
| SPEC-16 | Formal accessibility standard/compliance target | Formal compliance claims |
| SPEC-22 | R1 contributor intake method and eligibility | Contributor-submission workflow |
| SPEC-23 | Bounded Phase 12 approval: VocaClin course-completion record only (completion-only, not proficiency) | Proficiency or other achievement credential issuance beyond that bounded record |

## Commercial, privacy, operational and legal gates

| Scope ID | Decision needed | Blocks |
|---|---|---|
| SPEC-09 | Pricing, free-tier/usage limits, checkout/payment/refund policies | Paid commercial workflows |
| SPEC-11 | Success targets | Pilot/launch performance evaluation |
| SPEC-12 | Product name, trademark and domain | Public commercial launch as applicable |
| SPEC-17 | P0-P3 response/resolution targets and escalation timings | Operational SLA configuration |
| SPEC-18 | Staffing/coverage and sufficient eligible independent approvers | Operational readiness/dual approvals |
| SPEC-19 | Approved: learners 30-minute inactivity / 30-day maximum; staff 15-minute inactivity / 12-hour maximum | Provider configuration and runtime enforcement |
| SPEC-20 | Notification providers/channels | Production notification delivery |
| SPEC-21 | Approved: MFA required for all seven staff roles; passkeys preferred, TOTP minimum, audited recovery | Provider configuration and operational recovery workflows |
| SPEC-26 | Detailed seven-role permission matrix remains open; governance principles approved | Role-specific grants, scopes and approval rules |
| LEG-01 | Creator licensing wording and permissions | Content rights activation |
| LEG-02 | Retention periods by category | Retention/deletion schedules and production policy |
| LEG-03 | Age eligibility/minor protections | Registration eligibility/public launch |
| LEG-04 | Bounded Phase 12 approval: neutral display-only wording for VocaClin course-completion records; jurisdiction obligations remain open | Public credential/market claims and jurisdiction-dependent obligations |
| LEG-05 | AI provider terms, consent and model-training terms | External AI processing |
| LEG-06 | Jurisdiction-specific incident notification duties | Legal incident-response procedure |

SPEC-05, SPEC-13 and SPEC-14 remain in `scope.md` as later-release or conditional gates; they do not authorize public contributor/organization ecosystems, content-sharing expansion or proficiency credentials in R1.

## Phase 1 and 2 implementation conventions

- **Accepted for Phase 1 by the product owner:** Vitest for unit tests and Playwright for browser-level checks.
- **Selected for Phase 2:** Zod 4 for runtime validation and inferred contract types. This engineering selection does not resolve any product-owner, Ricoz/company, legal/security, academic or operational gate.
- TypeScript compile-time checking is not a substitute for validating untrusted input.

## Phase 4 decision record (2026-11-30)

- **APP-04 — Clerk:** approved on 2026-11-29. The provider adapter and auth UI may proceed; the webhook signing secret must remain server-only.
- **SPEC-19 — Session limits:** approved. Learner sessions use a 30-minute inactivity timeout and 30-day absolute lifetime; staff sessions use 15 minutes and 12 hours respectively. Inactivity resets only on meaningful user activity, absolute lifetime never extends, expiry requires reauthentication, sign-out revokes the current session, and account/security changes revoke affected sessions (all staff sessions for staff security changes). An expiry warning is required; its lead time is not specified.
- **SPEC-21 — MFA:** approved for all seven staff roles, including read-only roles. Passkeys/WebAuthn are preferred; TOTP is the minimum supported factor. Email/SMS OTP cannot be the sole standard factor. Recovery codes are required, one-use and hashed. Recovery must verify identity; staff-assisted resets are audited; privileged resets need independent approval; resets revoke sessions and require fresh authentication. No permanent convenience exemption is allowed. Emergency access, if introduced, must be explicit, restricted, temporary and audited. Current application authorization requires Clerk to report second-factor verification (`fva[1] >= 0`) for staff access; Clerk Dashboard factor/recovery settings still need alignment with this decision.
- **SPEC-26 — Permission governance:** principles approved, but the seven-role matrix remains open. Use role-based permissions with server-enforced resource scope, separate actions, least privilege and separation of duties. Do not infer role grants, permission scopes or approvers.
- **Audit integrity:** Vercel Blob is approved for private, application-enforced append-only, tamper-evident R1 anchors. Do not claim WORM or compliance-grade immutability. Unique IDs, hash-chain linkage, signed periodic checkpoints, restricted access, verification and retention documentation are required. Signing-key management, checkpoint cadence, retention duration and verification/failure operations remain to be specified. The existing external-anchor port keeps the provider replaceable; no provider-specific runtime has yet been connected to the audit flow.
- **Migration authorization:** target environment recorded as development, but execution is not authorized. Review the migration plan, target, backup/recovery, duplicate-data preflight, rerun/partial-failure behavior and post-migration verification before requesting separate approval. Code review found only index creation and an idempotent audit-chain-head upsert; no delete/drop operations. Unique-index creation can still fail on duplicate existing rows, and the runner has no rollback/backup automation. A failed migration is only recorded after its full `up` completes; retrying unchanged index/upsert operations is repeatable, but indexes created before a later step fails remain. The CLI accepts a production label, so confirm environment/database identity manually before any separately authorized execution. No migration was run against the configured development target.

## Phase 11 owner boundary (2026-12-25)

The product owner approved the deterministic evaluation core only; implementation and verification are in progress. Objective responses use exact immutable Phase 10 question/examination versions and authored keys without inferred normalization, partial credit, weights, thresholds, percentages or proficiency interpretation. Human evaluation and institution evaluator UI remain blocked by SPEC-06 and SPEC-26. AI-assisted evaluation remains blocked by SPEC-15 and LEG-05. Placement remains fully deferred until SPEC-07 and owned-goal requirements are resolved. No role grants, placement claims, progress-evidence source or shared migration are approved by this decision. See [Phase 11](decisions/phase-11-evaluation.md).

## Status

Only explicitly approved decisions above are resolved. Phase 4 is recorded complete as the identity, authorization-policy and append-only audit-chain foundation; this does not mean the operational controls below are implemented or launch-ready. Phase 14A explicitly owns the seven-role matrix, approved-factor enforcement and Clerk configuration, session-limit/activity/warning/revocation controls, Vercel Blob anchors, signed checkpoints and independent audit verification. Audit key custody, checkpoint cadence, retention, verification/failure operations, and the expiry-warning lead time remain owner-decision gates before the dependent Phase 14A work. The development migration remains unauthorized and was not run; documentation or passing tests do not constitute migration authorization.

## Phase 7 bounded foundation (2026-12-10)

The product owner approved a backend-only foundation boundary recorded in [`decisions/phase-7-foundation-boundaries.md`](decisions/phase-7-foundation-boundaries.md). Generic review decisions and neutral rights metadata are implemented without resolving LEG-01 or SPEC-08. The separate editorial route names were approved, but protected UI remains blocked by SPEC-26. Rights revocation of the final active record atomically unpublishes the matching version; other active rights for that exact version preserve publication.

The submitting user cannot decide their own content review. Proposed editorial roles and review dimensions remain proposals; staffing, service levels and content-type review policies are not configured.

The following are technical recommendations only, not company approvals: private Vercel Blob with MongoDB metadata and authenticated delivery; the proposed image/document/audio/video allowlist and provisional 100 MB limit; Vercel Daemons for APP-05; Vercel Queues for APP-06, with BullMQ plus managed Redis only as a possible fallback; and Vercel Workflow SDK for SPEC-25. Storage policies, retention/quarantine periods and provider-specific integrations remain gated on security/company review and required infrastructure approval. Inspect the installed Workflow SDK version and bundled documentation before any later implementation.

On 2026-12-12, the product owner clarified that Phase 7 is complete at its approved backend-foundation boundary; this does not claim the deferred full-capability work is implemented. LEG-01 remains deferred pending written company/legal approval. SPEC-08 staffing/service levels and SPEC-26 detailed permissions remain open. Provider and policy recommendations remain unapproved, and no rights activation or licensing terms are inferred. Follow-on requirements remain for Phase 8 media/content delivery, Phase 14A editorial staff access, and Phase 15 verification of media quarantine/private delivery and durable jobs, subject to their own approvals. No Phase 7 migration has been run against a shared database.

## Phase 5 foundation-only scope decision (2026-12-02)

The product owner confirmed Phase 5 is complete for a narrowed foundation-only scope: profile/preferences, consent-history and canonical reference-data infrastructure, with no approved catalog values and no goal creation/management. SPEC-01 through SPEC-04 remain open for a later reviewed phase; they no longer block this Phase 5 milestone. No optional consent grants/toggles are enabled because no specific purpose, data category, notice and available service have been approved. The implementation boundary and route choice are recorded in [`decisions/phase-5-foundation-only.md`](decisions/phase-5-foundation-only.md). The product owner conditionally authorized the Phase 5 migration against development after target verification, duplicate-data preflight and documented backup/recovery. Those prerequisites have not been established, so the migration remains unrun and separately gated.

## Phase 8 and Phase 9 milestones

The [December 18 decision](decisions/phase-8-learning-delivery.md) closes enabled personal learning only. Use [R01–R14](release-1-audit.md#carry-forward-register) alongside the scope IDs. The product owner subsequently approved a bounded Phase 9 implementation recorded in [the Phase 9 decision](decisions/phase-9-learning-progress.md): generic goals, exact-source factual evidence, and prerequisite-aware learning paths. This does not resolve R09 media participation, R10 curriculum completion, academic/catalog gates, mapping authorization, or institutional reporting (R10 course completion was later bounded by the [Phase 12 decision](decisions/phase-12-credentials.md)). Phase 9 closed at that boundary on 20 December 2026. Before overlapping revisions of one evidence mapping are introduced, the owner must decide whether revisions supersede each other and how existing evidence is treated.

## Phase 10 owner decisions, 21 December 2026

See [Phase 10](decisions/phase-10-examinations.md) for the approved personal authoring and delivery scope, dedicated examinations capability, separate exact-version eligibility, deadline precedence, private answer keys and personal evaluation intent. Eligibility issuance, staff permissions, institutional delivery, media infrastructure, production scheduling, migrations and evaluation remain independently gated.

## Phase 12 owner decisions (2026-12-26)

The product owner approved a bounded Phase 12 boundary recorded in [`decisions/phase-12-credentials.md`](decisions/phase-12-credentials.md):

- **SPEC-23 (bounded):** VocaClin issues a course-completion record only. It confirms completion of a specific VocaClin course version and is never proficiency, a CEFR level, a score or an official/external qualification. R3 language-proficiency credentials and any other achievement credential remain open.
- **R10 (bounded):** an active personal enrolment completes when the learner has completed attempts, for the exact activity and published version, covering every required activity of the enrolment's exact curriculum version. No ordering requirement; withdrawn and non-personal enrolments are ineligible; no completion transition occurs when the exact version/content is no longer published; a recorded completion survives later retirement.
- **LEG-04 (bounded):** neutral, display-only wording for VocaClin course-completion records is approved. No PDF, print, download, QR, share link or public verification is added. Jurisdiction-specific obligations and public market claims remain open.
- **External credentials:** institution and external credentials are self-reported claims only, always marked unverified, never issued, edited, corrected or revoked by VocaClin, with no supporting-document uploads and no verification change path in R1.
- **Administration:** status changes and corrections exist behind deny-by-default authorization gates; no role grants, staff UI or admin route are approved. SPEC-26 remains open.
- **SPEC-24 / SPEC-07:** assessment- and placement-backed claims remain deferred.
- **Navigation:** `/learn` (Dashboard) and `/learn/credentials` are added to the existing learner shell; no Library, Notifications or experience switcher is approved.
- **Migration:** Phase 12 migrations are code-only and were not run against development, shared or production databases.

**Implementation status (2026-12-26):** Phase 12 is complete at this approved bounded scope; the implementation, review follow-up fixes and verification are recorded in [`decisions/phase-12-credentials.md`](decisions/phase-12-credentials.md) and `scope.md` §18.7/§27. Authenticated browser verification of signed-in screens remains an explicit outstanding verification item because no Clerk learner session was available, and the pre-existing repository-wide lint baseline outside `src`/`tests` is recorded but not waived. All gates listed above remain open.

## Phase 13 owner decisions (2026-12-27)

The product owner approved all 11 work items of `scope.md` §19.2. Decisions Q1–Q30 are recorded in [`decisions/phase-13-institutional-workflows.md`](decisions/phase-13-institutional-workflows.md), including:

- **Institutional authoring:** Owner, Admin and Coordinator may author institution question banks and examinations; Teacher is read-only; Evaluator has no permission. Institution banks and examinations are tenant-scoped, separate from personal banks, with immutable published versions and private keys never shown to participants.
- **R05 (bounded):** a valid published institutional assignment is the explicit authorization source for its exact resource version. Assignment access never bypasses platform content rights, grants ownership, or replaces personal entitlement. Self-directed institutional enrolment remains denied.
- **R11 (bounded):** institutional assignment enrolments are mandatory; learners cannot self-withdraw or change deadlines. Institutional participation never interferes with personal learning.
- **R10 extension:** the Phase 12 completion rule applies to institutional enrolments (all required activities completed in the same enrolment); institutional completion is reported, never credentialled.
- **R06 (bounded):** Owner/Admin role management with last-owner protection, no self-elevation, Admin limits on Owner/Admin targets, audited changes. SPEC-26 remains open; Evaluator classification does not authorize evaluation work (SPEC-06 open).
- **Q6 completion without credentials:** institutions do not issue credentials; institutional completion never creates a VocaClin credential.
- **R14 audit coverage:** mandatory audit events for assignment, enrolment, access revocation, bank/exam, cohort, role and removal, plus denied export/download/share and unauthorized access attempts.
- **Reporting:** view-only institution and learner reports, centrally defined versioned metrics, raw counts without percentages or rankings, no export/download/share for any role, and platform metrics behind a deny-by-default staff policy deferred to Phase 14A.
- **Closed gates confirmed:** SPEC-05, SPEC-20, SPEC-06/SPEC-26 staff matrix, payments, institution-issued credentials, manual/AI evaluation, placement, institution-created full courses and public contributor workflows remain open.
- **Migration:** Phase 13 migrations are code-only, guarded by `PHASE13_MIGRATION_ENVIRONMENT`, and were not run against development, shared or production databases.

**Implementation status (2026-12-27):** Phase 13 is complete at the approved Q1–Q30 boundary, including the review follow-up fixes; verification and completion clarifications are recorded in `scope.md` §19.7 and §27 and in [`decisions/phase-13-institutional-workflows.md`](decisions/phase-13-institutional-workflows.md). Authenticated browser verification of signed-in institution and learner screens remains outstanding (no Clerk test session available) and Playwright browser E2E could not launch its Chromium executable; request-level E2E and unauthenticated agent-browser checks passed. `pnpm db:migrate:phase13` was not run. All gates listed above remain open.

Phase 14B owner amendments and implementation status are recorded in [the integration record](decisions/phase-14b-integrations.md). SPEC-20 delivery, APP-03 infrastructure, APP-05/06 and SPEC-25 scheduling, SPEC-22 contributor intake, SPEC-15 and LEG-05 AI processing, legal retention and persistent migrations remain gated.

The owner approved the reviewer qualification amendment on 2026-12-29. Designation requires an explicit grant for a Platform Owner or Platform Admin. Company verification of actual personnel and evidence remains operational. The owner will conduct local signed-in manual testing after development. See the Phase 15 decision record.

Q45–47, Q50–51, Q59, Q61 and Q67 implementation status is recorded in the Phase 15 decision record. Company confirmation of age assurance, privacy policy, actual reviewer evidence and pilot authorization remain operational gates.

The final owner amendment approves engineering and isolated test work. The Phase 14B record specifies the existing five mailboxes. Sender confirmation, verified production configuration, live tests and the owner’s signed-in acceptance remain separate gates.

The Phase 15 review package is prepared offline. Company review, rights clearance and publication remain open. The owner will run authenticated manual acceptance. See the [Phase 15 record](decisions/phase-15-release-readiness.md) for current engineering status.

See the [acceptance and operations checklist](phase-15-acceptance.md) for current engineering gaps, role tests and the external approval register.

Phase 14B closed at its engineering boundary on 2026-12-29. Signed-in acceptance and intermittent Clerk development redirects are tracked under Phase 15 Q92. External delivery and scheduler activation remain gated.

The 30 December Phase 15 amendment limits the remaining implementation to Release 1 foundations. Company clearance for content and retention, live delivery and scheduling, pilot activation and signed-in acceptance remain separate gates.

The owner restored full Release 1 engineering scope on 30 December 2026. See the [current acceptance record](phase-15-acceptance.md) for evidence, company-controlled prerequisites and manual checks. Scheduling, live mail, production provisioning and infrastructure remain gated.

The Phase 16 public website amendment covers routes only. Company-approved policy text, opportunities, partnerships and genuine testimonials remain dependent on supplied evidence. See the [Phase 16 record](decisions/phase-16-public-website.md).
