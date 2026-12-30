# Phase 14B — 2026-12-28

Approved for implementation on phase-14b-implementation from 84a4c15. See verification below.

The AI policy check in src/server/application/check-ai-task-policy.ts reads current consent for the user, purpose and category before evaluating commercial access. Even eligible requests return processing-disabled. The provider port has no execution path. The email integration accepts transactional categories and a deduplication key and returns disabled without network delivery. Public home and enquiry copy now omit unverified contact details and response promises. See implementation progress below.

## Owner amendments, 2026-12-28

CAA initiates discovery through independent Approval Center review. An authorized Owner may approve without bypassing independence. Publication and discovery are separate. Existing versions default to hidden. Authorization is exact-version only, with audited history and immediate exclusion on revocation, unpublication, retirement or rights expiry. Discovery grants no access, entitlement, eligibility or protected material.

Assigned SS may view and follow up only their own enquiries. Authorized PA may manage, assign, reassign and supervise the queue and access minimum necessary contact details for legitimate work. Audit assignments and reassignments. PO receives aggregate information only by default. Other roles and unassigned staff receive no ordinary private access. Track status, notes and communication history in existing Platform Operations workflows. No bulk export, external sharing, extraction, institution creation, activation or entitlement. Zoho delivery remains gated.

Use 24 hours for active accessible incomplete assignments and one hour for active authorized privileged grants. Exclude cancelled, withdrawn, completed, inaccessible, revoked, terminated and expired sources. No retroactive reminders for shorter windows. Show actual deadlines at activation using authoritative timestamps and recipient timezone. Recalculate material changes, invalidate obsolete reminders and deduplicate retries. Informational only, with no extensions. In-app only pending SPEC-20 and scheduling gates APP-05, APP-06 and SPEC-25.

## Implementation progress

The approval policy and manage-approvals service now check CAA initiation, exact version and current requester role at execution. Discovery requests use the existing approval history. The notification application evaluates existing assignment and grant policies with caller-supplied current completion, eligibility, case and deadline-change facts. NotificationStore reconciles superseded deadlines, deduplicates recipient/source/type/deadline, limits visible history to 90 days and acknowledges unread records individually or together. The code-only phase14b migration adds unique and history indexes. The CLI requires explicit test mode, a loopback URI and isolated vc_test_ database. No persistent migration executed. The reminder handlers recheck current eligibility, completion, staff status and case access. Assignment edits persist the deadline change timestamp. Publication, edits and cancellations trigger reconciliation. Grant evaluation requires an authorized caller. No production scheduling is configured.

Public and learner search share a bounded MongoDB text index of public titles. /discovery/search and /learn/search recheck the latest executed approval, exact published version, ownership and rights where applicable. Approval Center requests and execution require sensitive staff authorization. Old index entries are filtered on read. Missing or unsupported indexes return an unavailable state.

The public enquiry form validates required contact information and consent, rejects uploads and limits submissions per email hash. It inserts one support task with private data. /admin/enquiries uses dedicated non-grantable capabilities and active staff roles. SS reads assigned records only. PA can assign to active SS and manage follow-up. Optimistic task revisions protect reassignment and private notes. Ordinary work-item updates exclude enquiries. The migration adds queue and abuse-control indexes.

The shared experience menu resolves the current identity, active memberships and authorized staff access. Switching stores navigation preferences only. The notification API exposes recipient-scoped summaries, unread counts and read acknowledgements. The menu polls at 60 seconds, pauses while hidden, refreshes on focus and backs off on failure. Deadlines use browser-local Intl formatting. Assignment publication and changes, approval requests and decisions, case assignments, handoffs and learner appeal outcomes have event hooks. Email remains disabled.

Pending verification includes authenticated browser journeys, isolated MongoDB checks, material-update filtering, notification failure recovery, invitation notifications, complete approval-event coverage and operational queue polling. See verification below.

# **Part 2: Phase 14B — Community, AI Foundations and Cross-Experience Integrations**

The following decisions establish the approved planning baseline for Phase 14B. Implementation must begin only after Phase 14A has been reviewed, merged and separately authorized for progression.

## **B1. Contributor submission intake (SPEC-22)**

**Decision: SPEC-22 remains unresolved.**

Do not implement the contributor ecosystem during Release 1.

Specifically exclude:

- Contributor registration.
- Contributor-facing workspace.
- Public or private contributor submission forms.
- Submission eligibility mechanisms.
- Contributor publishing permissions.
- Contributor attribution and compensation policies.
- Unapproved contribution-review workflows.

The staff-side intake may show the documented unavailable state if required by the approved design.

Do not create a speculative community module or database collections merely to reserve functionality for a future release.

## **B2. AI foundation (SPEC-15 and LEG-05)**

### **B2a. AI implementation boundary**

**Decision: Foundation only.**

Approve:

- Provider-neutral AI task policy contracts.
- Provider abstraction where required.
- Consent-policy integration through the existing learner-profile-goals module.
- Commercial entitlement checks.
- Explicit data-processing and authorization boundaries.

Do not implement:

- Actual AI learning tasks.
- AI-generated assessments.
- AI marking or evaluation.
- AI-generated placement recommendations.
- AI tutoring.
- AI medical advice.
- AI recording or transcription processing.
- Provider-specific adapters.
- AI-specific database collections without an approved use case.

### **AI provider decision**

No AI provider is approved at this stage.

Do not request Vercel AI Gateway, direct AI provider credentials or another paid integration.

LEG-05 remains closed. No learner data may be sent to an external AI service through this foundation.

## **B3. Public discovery and learner search**

### **B3a. Search scope**

**Decision: Approve the proposed scope with explicit discovery authorization.**

Search may include:

- Published platform curricula and courses.
- Published platform examinations.
- Published platform practice resources and activities.

Public results must satisfy all applicable conditions:

1. Valid publication state.
2. Active exact-version rights where required.
3. Explicit authorization for public discovery.
4. Appropriate visibility and availability rules.

Publication does not automatically imply public discoverability or free access.

Authenticated learners may discover additional resources only within their permitted discovery scope. Access to or consumption of those resources must still satisfy applicable entitlement and domain policies.

Exclude:

- Personal question banks.
- Personal examinations.
- Institution-private resources.
- Internal drafts.
- Retired or restricted resources.
- Protected examination questions and answer keys.
- Private learner information.

Existing personal and institutional resource-listing functionality remains separate and unchanged.

### **B3b. Search provider**

**Decision: Approve a provider-neutral MongoDB search foundation.**

Use a replaceable `SearchProvider` port and a MongoDB text-index implementation where the existing database environment supports it.

Requirements:

- No mandatory Atlas Search dependency.
- No new external search service.
- Authorization-aware search projections.
- Appropriate indexes introduced through code-only migrations.
- Bounded queries and pagination.
- Explicit handling of unsupported database configurations.

APP-03 remains open for the final infrastructure decision.

### **B3c. Routes**

**Decision: Approve&#x20;**`/discovery/search`**.**

Use:

- `/discovery/search` for public resource discovery.
- An authorized learner search experience within the learner shell.
- The separate staff search experience within Platform Operations.

### **B3d. Shared search infrastructure**

**Decision: Approved.**

Public, learner and staff search may share infrastructure abstractions, but must use separate authorization boundaries and permitted searchable projections.

A public search request must never execute an unrestricted staff search query and filter the sensitive results only at the frontend.

## **B4. Email notifications (SPEC-20)**

### **B4a. Email provider**

**Decision: Do not introduce Resend. Prefer the existing Zoho CPaaS setup.**

VocaClin already has a Zoho CPaaS account associated with the `vocaclin.cv` domain. The domain has been verified, transactional email credits were provisioned, and a previously performed test email successfully reached Gmail with SPF, DKIM and DMARC passing.

There is no current reason to introduce another email provider before evaluating the existing setup.

Implement a provider-neutral `EmailProvider` contract so the delivery provider can be changed later without modifying every business module.

Zoho CPaaS is the preferred integration candidate, subject to verification of its supported delivery API, credentials and required configuration.

A dedicated sender such as `notifications@vocaclin.cv` (superseded by the approved care mailbox) may be considered, but do not assume that this mailbox or sender identity already exists or is authorized.

Do not:

- Request Resend integration.
- Purchase additional subscriptions.
- Automatically configure external email infrastructure.
- Expose provider credentials.
- Enable production sending without separate operational authorization.

### **B4b. Release 1 email notification types**

**Decision: Approve the following transactional notification categories.**

| Notification                          | Approved                  |
| ------------------------------------- | ------------------------- |
| Institution invitations               | Yes                       |
| Assignment publication                | Yes                       |
| Material assignment updates           | Yes                       |
| Assignment due-soon reminders         | Yes, scheduling-dependent |
| Staff approval requests and decisions | Yes                       |
| Trust & Safety case assignments       | Yes                       |
| Operational queue handoffs            | Yes                       |
| Privileged-access expiration warnings | Yes, scheduling-dependent |
| Institutional enquiry receipt         | Yes                       |
| Appeal outcome notification           | Yes                       |

Clarifications:

- Send only to the intended verified recipient.
- Do not include sensitive learner responses, evidence, private case details or protected assessment information.
- Use secure application links where appropriate.
- Invitation links must follow existing expiration and identity-binding rules.
- Implement appropriate deduplication and retry boundaries.
- Do not implement marketing campaigns or mailing lists through this approval.
- Do not send notifications excessively or for immaterial updates.

### **B4c. Disabled delivery fallback**

**Decision: Approved.**

If actual provider integration or production authorization remains unavailable, use the provider-neutral contract with a safe, explicitly disabled delivery adapter.

The application must never report an email as successfully sent when delivery is disabled or unsuccessful.

Continue to support out-of-band invitation workflows and approved in-app notifications.

## **B5. In-app notifications**

### **B5a. Persistence and retention**

**Decision: Option A. Persist notifications with a 90-day product retention period.**

Support:

- Recipient identity.
- Notification type.
- Title and body.
- Authorized destination link.
- Creation time.
- Read/unread state.
- Appropriate read timestamp.
- Stable deduplication reference.

Frontend functionality:

- Unread badge.
- Notification menu.
- Individual read acknowledgement.
- Mark-all-as-read.
- Appropriate empty and unavailable states.

Requirements:

- Notifications are private to the intended recipient.
- A notification must not grant permission to access its destination.
- Revalidate destination access whenever opened.
- Titles and previews must not contain unnecessary sensitive information.
- Notification history is not a substitute for permanent business history or audit records.

The 90-day period applies to this notification feature, not audit records, credential history, Trust & Safety cases or approval history.

Actual production retention cleanup must remain subject to the database and applicable retention-policy approvals.

### **B5b. Notification preferences**

**Decision: Essential in-app notifications remain always enabled in Release 1.**

Do not build a comprehensive preferences center initially.

Allow read/unread management without allowing users to disable mandatory governance, safety or important account notifications.

This decision does not authorize marketing communications or imply consent to unrelated email campaigns.

## **B6. Experience switcher and navigation**

### **B6a. Available experiences**

**Decision: Approve the Option B experience-navigation model.**

| Experience          | Visibility                                            |
| ------------------- | ----------------------------------------------------- |
| Personal            | Available to eligible authenticated users             |
| Institution         | Available to users with qualifying active memberships |
| Platform Operations | Available only to properly authorized staff           |
| Contributor         | Hidden in Release 1                                   |

Contributor should be hidden rather than presented as a permanent disabled navigation entry because the underlying contributor workflow is not approved for Release 1.

Do not create a misleading impression that an unavailable experience is already operational.

### **B6b. Institution selector**

**Decision: Approved.**

Support multiple active institution memberships.

When switching institutions:

- Validate current membership.
- Validate the selected organization's operational status.
- Evaluate current role and permissions.
- Enforce institution-specific entitlements.
- Prevent cross-tenant data leakage.

Invalid, revoked or stale selections must return the user to an appropriate selector or accessible personal experience.

Changing the selected institution must never create or modify a membership.

### **B6c. Remembered experience and institution**

**Decision: Approve server-side preferences.**

Remember:

- Last active experience.
- Last selected institution where applicable.

These values are navigation preferences only.

They must not be interpreted as:

- Authentication.
- Active membership.
- Staff authorization.
- Commercial entitlement.
- Permission to bypass experience-specific security checks.

If the remembered experience is no longer accessible, fall back safely.

Remembering Platform Operations must not bypass fresh authentication or mandatory staff MFA requirements.

### **B6d. Identity continuity**

**Decision: Approved.**

Maintain a single Clerk identity across all approved experiences.

Switching experiences must not ordinarily require signing out or creating another account.

Experience-specific authorization, session restrictions, MFA and sensitive reauthentication requirements must continue to apply independently.

Do not introduce separate Clerk organizations or authentication systems merely to implement experience switching.

## **B7. Public pages and institutional enquiry**

### **B7a. Public surface**

**Decision: Approve the proposed public pages.**

- `/`
- `/discovery/search`
- `/institutions/enquiry`

Preserve existing approved public pages and authentication entry points.

Do not introduce additional marketing pages, public institution directories, public learner profiles, leaderboards or community functionality.

### **B7b. Institutional enquiry processing**

**Decision: Option A. Store enquiries in the database and surface them in an authorized staff queue.**

The workflow should be:

1. An institutional representative submits an enquiry.
2. The backend validates the submitted information.
3. The enquiry is securely persisted.
4. An authorized operational task is created.
5. Staff review and respond through an approved process.
6. Enquiry status and operational history are maintained.

If email delivery is enabled later, send an appropriate receipt and staff notification.

Additional requirements:

- Collect only necessary enquiry information.
- Apply server-side validation and appropriate anti-abuse controls.
- Do not accept verification evidence or document uploads.
- Do not automatically create or activate an institution.
- Do not grant commercial entitlements or institution memberships.
- Keep enquiry records private and permission-filtered.

### **Contact address clarification**

`care@vocaclin.cv` may be used as the intended support/enquiry address only after confirming that the mailbox or alias exists, receives messages and is monitored.

Do not assume an email address is functional merely because it appears in the design inventory.

### **Organization registration boundary**

Institutional enquiry and organization creation are separate workflows.

Preserve the previously discussed product direction:

- VocaClin should support international institution expansion in the future.
- Release 1 institution registration is India-only.
- Individual learner registration is not subject to that institutional country restriction.
- The institution verification evidence policy remains gated.
- Enquiry submission does not bypass organization setup, verification or activation requirements.

Remove unapproved response-time guarantees from institutional enquiry screens.

## **B8. Localization readiness**

**Decision: Approve English-only Release 1 with internationalization readiness.**

Requirements:

- Unicode-safe input and storage.
- Support for names containing accents and non-English characters.
- Appropriate international phone-number and address handling where applicable.
- `Intl`-based date and number formatting.
- Explicit language metadata.
- Avoid unnecessary hardcoded assumptions that every future user or institution is located in India.

Institution registration remains subject to its approved Release 1 country restriction.

Do not implement:

- German localization.
- French localization.
- Translation management.
- Automatic translation.
- Comprehensive message-catalog migration.
- A new localization framework without a concrete requirement.

Structure application text so localization can be introduced incrementally in future releases.

## **B9. Polling-first updates**

**Decision: Approve polling-first architecture.**

Recommended behavior:

- Notifications: approximately 60-second polling.
- Active approval and operational queue pages: approximately 30–60-second polling where useful.
- Refresh on window focus.
- Immediate refresh after successful relevant user actions.
- Suspend unnecessary polling when the page is hidden.
- Apply appropriate retry backoff when requests fail.

Polling must not reset meaningful-activity session timeouts.

Do not introduce WebSockets, SSE, a separate real-time service or a message broker in Release 1.

## **B10. Explicit Release 1 exclusions**

**Decision: Confirm all proposed exclusions.**

| Feature or policy                                              | Status   |
| -------------------------------------------------------------- | -------- |
| Institution verification evidence policy and uploads (SPEC-05) | Gated    |
| Public sharing and submission rules (SPEC-13)                  | Gated    |
| Proficiency credentials (SPEC-14)                              | Excluded |
| Payments and unapproved quota policies (SPEC-09)               | Gated    |
| Institution-created full courses                               | Excluded |
| Institution-issued credentials                                 | Excluded |
| Advanced analytics                                             | Excluded |
| Bulk administration and export workflows                       | Excluded |
| German and French localization                                 | Deferred |
| Contributor ecosystem                                          | Deferred |
| AI user-facing functionality                                   | Deferred |
| Unapproved external credential verification                    | Excluded |
| Public credential verification and sharing                     | Excluded |
| Additional unapproved infrastructure                           | Gated    |

Existing approved assessment, credential, learning and commercial foundations must remain functional. Do not expand them into previously excluded capabilities.

# **Part 3: Cross-cutting decisions**

## **C1. Background and scheduled work**

**Decision: Option C. Defer production scheduling until APP-05, APP-06 and SPEC-25 are resolved.**

However, implement and test the scheduling-independent foundation required by approved workflows.

This includes:

- Provider-neutral background task contracts where justified.
- Idempotent job handlers.
- Deadline evaluation.
- Grant expiration processing.
- Audit checkpoint generation.
- Integrity verification.
- Notification expiration and due-date evaluation.
- Authorized manual execution mechanisms where appropriate.

### **Immediate enforcement versus background processing**

Security-sensitive expiration must not depend exclusively on a scheduled worker.

For example:

- An expired access grant must immediately become unusable on the next protected request.
- An expired approval must not execute because its cleanup task has not run.
- An expired emergency grant must not continue granting authority.
- Session expiration must remain server-enforced.

Preserve the previously approved Phase 10 examination deadline and interruption policies, including the distinction between normal timer expiry and loss of entitlement or explicit access revocation.

Do not change the existing examination-deadline worker's semantics.

Vercel Cron may be evaluated as a future infrastructure candidate, but do not assume that the current subscription supports every required frequency or workload.

Do not introduce another queue, broker, paid scheduler or deployed cron configuration without approval.

Document which unattended behaviors remain unavailable until production scheduling is enabled.

## **C2. Migration execution policy**

**Decision: Both Phase 14A and Phase 14B remain code-only migration phases.**

Implement:

- `db:migrate:phase14a`
- `db:migrate:phase14b`

Use explicit environment guards and isolated database tests.

Do not:

- Run against persistent development databases.
- Run against shared databases.
- Run against staging databases without authorization.
- Run against production databases.
- Execute destructive schema or data changes.
- Use manual database edits as a workaround.

A separate deployment and migration-execution approval will be provided when appropriate.

## **C3. Authenticated browser and E2E verification**

**Decision: Do not bypass authentication or use production identities for testing.**

Use an existing approved isolated Clerk testing configuration if one is already available.

If dedicated test identities or test-mode configuration are required:

1. Document the exact missing configuration.
2. Identify the staff and learner roles needed for verification.
3. Prepare the appropriate test cases.
4. Request the necessary isolated test credentials or configuration.
5. Execute authenticated browser tests once access is provided.

Do not create real production staff accounts, weaken MFA, bypass Clerk verification or use authentication shortcuts in application code.

Until the required test environment becomes available, continue with:

- Unit tests.
- Integration tests.
- Isolated database tests.
- Request-level authorization tests.
- Unauthenticated browser tests.
- Applicable frontend and component tests.

**Authenticated E2E verification must remain explicitly outstanding if it cannot be performed. Do not mark an unexecuted test as passed.**

Given the security-sensitive nature of Phase 14A, completing authenticated staff E2E verification should be treated as an important Release 1 readiness requirement.

## **C4. Branching and implementation approval**

### **C4a. Implementation approval scope**

**Decision: Approve Phase 14A first.**

Phase 14A implementation may proceed according to the decisions in this document.

Phase 14B decisions are approved as a planning baseline, but Phase 14B implementation is not authorized to begin automatically.

Complete the following before proceeding to Phase 14B:

1. Phase 14A implementation.
2. Required testing and verification.
3. Documentation updates.
4. Security and architectural audit.
5. Review of unresolved findings.
6. Pull request review and merge.
7. Separate approval to begin Phase 14B.

Do not combine both phases merely because their decisions have been discussed together.

### **C4b. Branch structure**

**Decision: Two sequential implementation branches.**

| Phase     | Branch                     |
| --------- | -------------------------- |
| Phase 14A | `phase-14a-implementation` |
| Phase 14B | `phase-14b-implementation` |

Create Phase 14A from the verified current `main`.

Create Phase 14B only from the updated `main` after Phase 14A has merged and progression has been approved.

Follow the existing repository workflow and approval requirements for commits, pushes, PR creation and merging.

### **C4c. Additional integrations**

**Decision: No new integration requests now.**

- Resend is not approved.
- Zoho CPaaS remains the preferred transactional email integration candidate.
- No new AI provider.
- No external search service.
- No new scheduler or message broker.
- No additional storage service.
- No deployment-control integration.
- No additional paid subscriptions.

Reuse already approved infrastructure within its authorized purpose and capabilities.


## Verification, 2026-12-28

- Phase 14B unit cases in tests/unit/phase14b-authorization.test.ts, tests/unit/phase14b-reminders.test.ts and tests/unit/ai-assistance/task-policy.test.ts cover CAA version binding, independent decisions, enquiry capabilities, assignment and grant timing, withdrawn consent and disabled email. Targeted Vitest run passed 6 tests. pnpm test passed 373 tests across 87 files. The initial reminder fixture used the publication wrapper and was corrected.
- pnpm typecheck passed after restoring locked dependencies and regenerating Next.js types. pnpm exec biome check src tests scripts passed 790 files. pnpm lint failed on existing design preview files and .greptile/config.json. git diff --check passed.
- pnpm build stalled during compilation in the restricted sandbox. The network-enabled retry identified blocking runtime data. Four dynamic pages now declare instant = false. The final network-enabled pnpm build passed all 74 page generation steps.
- pnpm test:e2e --workers=2 initially failed to bind the port. With local server access it passed 15 of 19. Restored the homepage anchor and aligned three legacy 404 assertions with the approved Phase 14A signed-out redirect. The six-case rerun passed four, with two timeouts. pnpm test:e2e --workers=1 --grep "private routes redirect|public search" --timeout=90000 passed both after the dynamic page changes. Development Clerk and font fallback warnings appeared during initial runs. Final pnpm test:e2e --workers=2 --timeout=90000 passed all 19 signed-out tests.
- pnpm test:database remains blocked pending an isolated target. tests/database-integration/phase14b-integrations.test.ts covers retention visibility, private notes, revision conflicts, deduplication and read acknowledgement. No migration was run. Authenticated browser access remains outstanding under C3.

The branch remains in progress. Remaining work includes verified invitation recipient binding, material-update filtering, broader approval and handoff events, an authorized manual reminder entry point, operational queue polling, failure recovery and authenticated browser coverage. The production scheduler, live email, contributor intake and external AI remain gated.

## Review follow-up, 2026-12-28

The institution selector counts active workspaces only. Public enquiry inputs match server limits. The admin enquiry feature separates handling from assignment, scopes SS to assigned tasks, and pages by creation time and ID. Generic queue controls exclude enquiry tasks. Enquiry updates and audit outcomes commit together, with failed revision checks recorded as failures. Learner appeals bind the verified actor to the decision subject. Legacy unbound records cannot trigger notifications.

Discovery counts only currently eligible exact-version titles, scans at most 1,000 candidates in batches of 50, and reports unavailable if the scan cannot establish a page boundary. Executed approvals receive a transactionally allocated per-target order. Legacy timestamp ties fail closed. The code-only migration adds lookup and queue indexes. The present rights model stores recorded and revoked evidence only. Expiring rights are deferred until the model supports an end time. Before introducing them, enforce the end time at every discovery read and test the exact expiry boundary.

Expired reminders disappear at the deadline while historical events retain their 90-day window. Publication retries replay the recipient notice using the stable assignment ID, and delivery failures log operational metadata without changing the publication outcome. No live provider or scheduler is enabled.

### Follow-up verification

On 2026-12-28, pnpm typecheck, pnpm test (88 files, 377 tests), pnpm exec biome check src tests scripts (792 files), pnpm test:e2e --workers=2 --timeout=90000 (19 signed-out checks), pnpm build (74 pages) and git diff --check passed. Browser logs included Clerk development and sign-in hydration warnings. pnpm lint still failed on existing preview assets and Greptile configuration. No authenticated browser checks ran.

The disposable loopback MongoDB 8.0.12 replica set ran pnpm test:database with MONGODB_URI explicitly overridden (22 files, 87 passing). Two more cases were added to tests/database-integration/phase14b-integrations.test.ts for tied approval execution and concurrent enquiry saves. The first targeted run failed because the concurrency fixture lacked the audit chain. Applying auditOversightMigrations in that fixture fixed it. pnpm test:database tests/database-integration/phase14b-integrations.test.ts --testTimeout=90000 passed all five cases. No persistent migration ran. tests/unit/phase14b-review.test.ts covers stale search windows and retryable publication notices. The AI policy tests cover granted consent with and without entitlement. The public browser test checks input limits.

Phase 15 carries the remaining integration work under Q70–71 and Q84–85. Authenticated browser acceptance is tracked under Q92.

## Phase 15 integration follow-up

The Phase 15 branch adds verified Clerk recipient lookup for new invitations and checks intended identity at acceptance. Legacy invitations do not trigger new notices. Assignment updates enqueue a revision-keyed delivery job in the source transaction. Material changes include participation instructions, targeting, deadlines, availability and attempt limits. Delivery uses expiring leases and bounded retries. Shared queue and emergency notices use active staff permissions. The settings screen offers scoped manual reminders with fresh authorization and audit. Active queues refresh on focus and at 30 or 60 seconds, pausing while hidden or editing. Stale institution preferences return to the selector when other memberships exist. The guarded Phase 15 migration adds outbox indexes. Verification pending. Invitation and staff notice recovery and authenticated acceptance remain open.

Discovery now supports a separate signed-in learner audience through the existing exact-version approval workflow. Public search excludes learner projections before pagination. The learner route resolves the current actor before rendering. Discovery does not confer access.

### Source-bound notification delivery

Phase 14B Q71 and Phase 15 Q84–85 use an embedded notice on the owning MongoDB record. Approval requests and decisions, bound invitations, queue creation and handoffs including enquiry assignment, emergency invocation, investigator assignment and appeal decisions persist delivery intent with the source write. The existing actions attempt delivery after commit. A failed attempt leaves the source outcome intact. The worker in src/server/application/notifications/events.ts reloads the source and checks identity, current staff permissions, assignment, invitation binding and applicable deadlines before writing the existing deduplicated in-app notification. Legacy invitations without a binding are excluded. No contact details or invitation tokens are copied into delivery metadata.

src/server/infrastructure/persistence/mongodb/notice-delivery.ts claims due work with a one-minute lease. A newer event replaces the pending intent and invalidates the previous lease. The worker recovers up to 50 records per source, uses bounded delayed retries and retains exhausted failures. The Phase 15 migration adds partial indexes. Recovery requires an authorized caller. Scheduling, manual dead-letter inspection, provider delivery and live migration remain separate gates. Verification pending in tests/database-integration/phase15-outbox.test.ts.

The Phase 14B recovery handler now includes transactional assignment notices. The local worker in scripts/notification-recovery.ts takes one explicit source and checks the same test-only loopback and database naming restrictions as the Phase 15 migration. Each run selects up to 50 due or abandoned jobs and uses the existing lease, eligibility and deduplication logic. The reported count is the number selected. Production invocation and scheduling require separate authorization. Verification pending.

### Verification on 2026-12-28

On phase-15-implementation, pnpm lint checked 818 files. pnpm typecheck, pnpm test (384 passed across 89 files), pnpm test:api (6 passed across two files), pnpm test:database (94 passed across 23 files), pnpm build (74 page generation steps) and git diff --check passed. The database suite used a disposable MongoDB 8.0.12 loopback replica set with isolated test databases. No persistent migration ran.

The Phase 14B review tests cover bounded recovery. pnpm worker:notifications assignment selected zero jobs on an empty isolated database. An initial standalone React import conflict was resolved with a Node worker bootstrap. The phase15-outbox suite exercises leases, retry exhaustion, stale claims and denial counters. The governance and credential integration suites exercise rollback, independent approval and mismatched case targets. The integrity suite covers missing local checkpoints, independent resolution and concurrent checkpoint generation. Earlier failures involved a missing audit fixture migration, an emergency timestamp, a support denial and a concurrent checkpoint race. The final run passed after corrections.

pnpm test:e2e --workers=2 --timeout=90000 --max-failures=3 stopped with 18 passes, three failures and 74 unrun tests. Two Firefox launches lacked host libraries. The Chromium sign-in timeout passed on rerun with pnpm test:e2e --project=chromium --workers=1 --timeout=90000 tests/e2e/learner/progress-and-learning-path.spec.ts. Clerk development and terminal colour warnings appeared. Firefox and WebKit host libraries and authenticated Clerk identities remain outstanding. Full browser acceptance remains open.

### Phase 15 integration follow-up, 2026-12-29

Institution application outcomes now carry a revision-bound delivery intent. The worker verifies the representative's current email binding. Institutional appeals retain the representative ID and check active owner or admin membership before sending a notice. Assignment notifications and reminders recheck assignment access. The enquiry acknowledgement and queue handoff use separate claim predicates on the owning work item. The email adapter is disabled unless both provider and delivery switches are enabled. Current Clerk primary email verification is required for account notifications. Enquiry acknowledgement is limited to the submitted address and contains no enquiry details. A failed provider call cannot undo the original operation. No live delivery or production scheduling was performed. Verification pending.

The 2026-12-29 Phase 15 verification includes the Phase 14B review, reminder, authorization, notification and enquiry suites. The full tests passed 392 unit/module, eight API and 102 database cases. The isolated browser run passed 40 public and signed-out checks across desktop and mobile Chromium. The Phase 15 record lists exact commands and remaining checks. The provider was exercised with mocked responses only. Authenticated switching, real recipient delivery and failure reconciliation remain unverified.

## Final owner amendment, 2026-12-29

The corrected Section 4 supersedes the earlier proposed sender. The five existing company mailboxes are the only allocation. Zoho CPaaS uses the verified regional endpoint and server-only credentials. Live delivery requires separate authorization, a confirmed sender and a monitored reply mailbox. The technology lead coordinates verification and controlled live testing. Operations monitors the support mailbox. Clerk retains authentication email delivery.

| Configuration | Approved value |
| --- | --- |
| Sending domain | vocaclin.cv |
| Transactional sender and reply address | care@vocaclin.cv |
| Display name | VocaClin |
| Internal technology and security alerts | it@vocaclin.cv |
| Product feedback | feedback@vocaclin.cv |
| Marketing | marketing@vocaclin.cv |
| Human resources | hr@vocaclin.cv |

The transactional route covers welcome, institution invitations, assignment updates and reminders, credentials, institution decisions, security notices, support, enquiries, privacy and closure. Promotional and HR messages remain separate. No additional mailbox, subscription, live send or scheduled execution is authorized.

### Implementation

The server checks EMAIL_PROVIDER, EMAIL_DELIVERY_ENABLED and EMAIL_CONFIRMED_SENDER against the configured address and EMAIL_SENDING_DOMAIN. Bound invitations and institution decisions use the verified address on the original record. Other account notices require a currently verified primary address. The sender, reply address, name, domain and endpoint are configurable. In-app notices precede provider delivery. Critical delivery failures create a deduplicated support task.

The assignment outbox records prior targets, cancels older pending revisions and rechecks current targeting. Cohort membership changes enqueue targeted jobs in the same transaction. The settings page exposes redacted delivery metadata to authorized Platform Admins and Operations Analysts. Only a Platform Admin with fresh authorization can record provider evidence and retry a confirmed failure. Uncertain outcomes require reconciliation first. The original source revision and retry limit remain binding. Verification pending.

### Phase 14B engineering verification, 2026-12-29

The corrected configuration uses the existing five mailboxes and leaves EMAIL_CONFIRMED_SENDER empty by default. Provider tests use synthetic addresses and a mocked transport. The worker now also handles privacy updates and enquiry follow-up acknowledgements without including private text. Staff can inspect delivery status and record reconciliation evidence. There is no production configuration or mailbox creation.

The targeted unit run covered sender confirmation, invitation binding, reminders, discovery and authorization. The outbox suite covered cohort rollback, tenant scope and superseded assignments. The first full unit run exposed the earlier Operations Analyst permissions expectation. The Q69 amendment permits redacted inspection. Updated the test and added checks against unauthorized retries.

- pnpm test passed 395 tests in 93 files.
- pnpm test:api passed eight tests in three files.
- pnpm test:database --testTimeout=90000 passed 104 tests in 28 files against disposable loopback MongoDB 8.0.12.
- pnpm typecheck, pnpm lint --reporter=summary, pnpm build and git diff --check passed. The build generated 97 pages. Biome reported informational template-literal suggestions.
- Browser verification continues with the isolated dependency directory. The signed-in journeys require isolated Clerk identities. Live email, company verification, scheduler activation and persistent migrations remain separately controlled.

The Phase 14B record covers the approved community exclusion, AI foundation, discovery, navigation, public enquiry, English localization, polling and notification paths. Phase 15 owns the release-wide browser matrix and owner acceptance. Engineering closure remains subject to the remaining verification and failure recovery checks.

Phase 15 extends enquiry and discovery throttling with the shared MongoDB window. Public requests use the managed platform address where available. Unidentified requests share a bucket. The full browser and recovery checks are tracked in the Phase 15 record. Verification pending.

### Integration handoff, 2026-12-29

The integration checks now include recipient-scoped timezone projection, atomic request throttling and recovery. The mocked provider and outbox checks passed in the Phase 15 suites. The public search, enquiry and notification checks passed across all five browser projects. Two mobile WebKit private-route tests encountered repeated Clerk development handshakes. See the [verification record](../phase-15-acceptance.md) for exact commands and remaining checks. Authentication acceptance, live delivery and operational scheduling remain separate gates.

### Phase 14B engineering closure, 2026-12-29

The Phase 15 follow-ups resolved the integration items listed above. Verified invitation binding, material revisions, handoffs, scoped reminder actions, polling and delivery recovery now have implementation and regression coverage. Mocked Zoho delivery and reconciliation use the five approved mailboxes. The bounded Phase 14B engineering scope is complete. Q4 transfers signed-in browser acceptance and the intermittent Clerk development redirects to Phase 15. Sender verification, live delivery and worker activation still require authorization. See the [acceptance record](../phase-15-acceptance.md).

### 30 December 2026 · Release 1 follow-up

Phase 15 uses the approved five-mailbox configuration. The previous dedicated sender proposal is superseded. care@vocaclin.cv handles transactional mail, replies and support. it@vocaclin.cv handles technical alerts, feedback@vocaclin.cv handles feedback, marketing@vocaclin.cv handles promotions and hr@vocaclin.cv handles personnel communications. The provider and recipient checks remain server-side. Clerk retains authentication mail. No live delivery or scheduled invocation was enabled.

Membership and cohort changes now enqueue participation recovery in the same transaction. The assignment outbox retains its original targeting and revision checks. The release-wide review covers the combined delivery and participation paths in the Phase 15 record.
