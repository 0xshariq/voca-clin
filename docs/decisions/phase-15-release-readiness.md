# Phase 15 implementation record

Approved 2026-12-28 on phase-15-implementation from dd89e9e, including c164da3. The following decisions supersede older proposals. Verification and external approvals remain separately tracked.

# **Phase 15: Release 1 Final Decisions, Implementation Scope and Acceptance Requirements**

## **General approval principles**

Phase 15 is the final implementation and hardening phase of VocaClin Release 1.

Complete all previously approved Release 1 functionality, resolve the product decisions described below, address the identified implementation gaps, and verify the complete learner, institution and Platform Operations experiences.

The following distinctions must be maintained throughout implementation:

1. Product decision approved.
2. Functionality implemented.
3. Functionality independently verified.
4. Production infrastructure configured.
5. Company, legal and academic approval obtained.
6. Release authorized for deployment.

Do not treat these as interchangeable states.

Where this document explicitly revises a previous bounded phase decision, record the amendment and update the authoritative documentation. Otherwise, preserve all existing approved behavior.

# **Section 1. Phase 15 scope and closure**

## **Q1. Release 1 launch target**

**Decision: Controlled pilot followed by public launch.**

VocaClin remains a B2C and B2B healthcare-language learning and assessment platform.

| Dimension                          | Initial pilot decision                         |
| ---------------------------------- | ---------------------------------------------- |
| Launch market                      | India                                          |
| Individual learners                | Adults aged 18 and above                       |
| Primary audience                   | Healthcare students and professionals          |
| Additional audience                | Adults learning general English                |
| Institutions                       | Indian healthcare and educational institutions |
| Learning language                  | English                                        |
| Interface language                 | English                                        |
| Pilot duration                     | 30 days                                        |
| Maximum pilot participants         | 100 unique learners                            |
| Maximum participating institutions | 2                                              |
| Pilot pricing                      | Free                                           |
| Public contributor ecosystem       | Unavailable                                    |

The participant and institution limits are initial pilot operating limits, not permanent commercial quotas.

The pilot should use invitation-controlled access through approved entitlements. A learner may create an ordinary account without receiving automatic access to restricted pilot resources.

Institution registration remains India-only independently of the initial learner pilot geography.

The application architecture must remain capable of supporting international individual learners and institutions in future releases.

Do not implement permanent India-only restrictions throughout the personal learner architecture.

## **Q2. Phase 15 completion boundary**

**Decision: Complete all previously approved Release 1 work and verify it against the latest decisions.**

When an original acceptance condition references a subsequently deferred feature:

- Record the latest explicit decision.
- Identify the supported portion of the acceptance condition.
- Test the supported portion.
- Test that excluded functionality remains unavailable.
- Record the remaining excluded portion as an approved limitation.

Do not reopen Release 2 or Release 3 features automatically.

Missing functionality required for a complete approved Release 1 journey must be implemented, not silently classified as deferred.

## **Q3. Starting commit**

**Decision: Phase 15 must start from the latest verified&#x20;**`main`**, including all Phase 14B review fixes.**

The reported commits are:

- Phase 14B merge: `ad5399b`.
- Review-fix commit: `c164da3`.

Before creating the Phase 15 branch:

1. Fetch the current remote state.
2. Verify the reported review fixes are present in `main`.
3. If they are missing, stop and notify me.
4. Allow me to complete the necessary merge.
5. Fast-forward local `main`.
6. Create `phase-15-implementation` from the verified updated `main`.

Do not discard, rebase, force-push or independently merge the previous phase branch.

## **Q4. Closure of Phase 11 and Phase 14B**

**Decision: Approved. Reconcile and close these phases only after their outstanding approved work is resolved.**

Phase 11 may close at its approved deterministic evaluation boundary following its final audit.

Phase 14B may close after completing its remaining approved integration work and documenting the verification results.

Outstanding authenticated browser acceptance may be transferred to Phase 15 as an explicit release-readiness requirement.

Do not describe manual evaluation, placement, live email delivery or production scheduling as implemented merely to close these phases.

## **Q5. Repository-wide lint**

**Decision: Separate application lint from standalone design-preview lint.**

- Exclude the standalone Figma Make preview project from the main VocaClin application lint scope.
- Fix applicable `.greptile/config.json` formatting.
- Keep source, scripts, tests, configuration and repository automation files within application lint.
- Preserve the original design-reference assets.
- If the standalone preview is retained as executable code, provide a separate preview lint command using its own configuration.

Do not weaken Biome rules or broadly ignore production source files to obtain a passing lint result.

The main `pnpm lint` command must pass.

## **Q6. Missing full PRD acceptance wording**

**Decision: Use the latest approved scope §26 acceptance summaries and recorded amendments as the implementation baseline.**

The 29 acceptance IDs remain mandatory traceability references.

However, these summaries must not be described as an independently verified copy of the original PRD §21.3.

If the original PRD becomes available, compare its wording against the latest decisions before final launch sign-off.

No implementation should be blocked solely because the historical wording is unavailable when the current behavior has already been explicitly approved.

## **Q7. Exact file and route review**

**Decision: Approved and mandatory.**

Before implementation, produce an exact Phase 15 file and route review identifying:

- Existing files to modify.
- New files genuinely required.
- Existing public module interfaces to extend.
- New routes and existing routes to complete.
- Database changes and indexes.
- Tests and acceptance IDs.
- Unnecessary historical proposed paths that should be removed from the current plan.

Do not create empty modules, placeholder files or duplicate routes just to match outdated file lists.

# **Section 2. Company approval, hosting and release operations**

## **Q8. APP-01: Next.js backend**

**Decision: Retain Next.js as both frontend and backend.**

Continue with:

- Next.js App Router.
- TypeScript.
- Server Components.
- Server Actions.
- Versioned Route Handlers.
- Existing modular-monolith architecture.
- Separately executable Node.js background worker.

Do not introduce Express.js merely because the formal company exception has not yet been recorded.

If Ricoz explicitly rejects the Next.js backend architecture, stop and request a separate architecture amendment.

**Company approval owner:** Ricoz's authorized technical decision-maker.

**Approval status:** Product direction selected; formal company confirmation must be recorded before production launch.

## **Q9. APP-02: Hosting**

**Decision: Retain Vercel as the preferred application-hosting provider.**

| Environment       | Intended use                        |
| ----------------- | ----------------------------------- |
| Local development | Development and synthetic test data |
| Preview/staging   | Isolated acceptance testing         |
| Production        | Authorized live release             |

Prefer Mumbai, India, for regional application compute where supported, with the database deployed in the same or a suitably close approved region.

Vercel documents Mumbai as region `bom1`.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://vercel.com\&sz=32)

Vercel Documentation



Requirements:

- Separate environment variables and credentials.
- Separate database targets.
- No production data in previews.
- Restricted staging access.
- HTTPS and approved domains.
- Appropriate cost monitoring.
- Company-authorized commercial hosting plan for live operations.

**New spending authorization: ₹0 until Ricoz approves a specific infrastructure budget.**

The recommended production candidate is Vercel Pro or another company-authorized commercially suitable arrangement. Do not purchase or activate it automatically.

## **Q10. APP-03: MongoDB provider and configuration**

**Decision: MongoDB Atlas is the preferred managed database provider. Continue using the native MongoDB driver.**

| Environment              | Recommended configuration                                                      |
| ------------------------ | ------------------------------------------------------------------------------ |
| Automated database tests | Disposable MongoDB replica set                                                 |
| Development              | Local replica set or approved isolated Atlas deployment                        |
| Staging                  | Separate managed deployment                                                    |
| Production               | Managed replica-set deployment with appropriate backup and recovery guarantees |

For production, recommend a dedicated Atlas tier supporting continuous backups and point-in-time recovery, such as an appropriately configured M10-class deployment.

The precise purchased tier, provider region and commercial budget remain company procurement decisions.

Requirements:

- Transactions.
- Required unique and compound indexes.
- Standard MongoDB text indexes.
- TLS.
- Least-privilege database credentials.
- Verified restore capability.
- Environment isolation.
- Supported MongoDB server and driver compatibility.

MongoDB's documentation confirms that dedicated deployments can support continuous backup and point-in-time restoration, although their availability and cost depend on the deployment configuration.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.mongodb.com\&sz=32)

MongoDB Docs



Do not assume a free or low-cost test cluster provides sufficient production recovery guarantees.

## **Q11. Production search**

**Decision: Continue with standard MongoDB text search.**

Keep the existing replaceable search abstraction.

Do not introduce:

- Elasticsearch.
- Algolia.
- Mandatory Atlas Search.
- External vector databases.
- AI-powered discovery.

If the selected production database cannot satisfy the required text-search and index functionality, discovery must fail safely and remain unavailable until the infrastructure issue is resolved.

Do not fall back to unbounded database scans or unauthorized search results.

## **Q12. APP-04: Clerk**

**Decision: Retain Clerk as the authentication provider.**

The existing product-level Clerk approval remains valid.

Production readiness requires verification of:

- Production and development instance separation.
- Authenticated domain configuration.
- Mandatory staff MFA.
- Approved MFA factor methods.
- Recovery mechanisms.
- Session revocation.
- Webhook verification.
- Provider data handling.
- Company-approved subscription limits and contractual terms.

Do not replace Clerk or implement an independent application password system.

Clerk production activation requires technical/security and company approval.

## **Q13. APP-05: Background worker hosting**

**Decision: Use the existing separately executable Node.js worker with provider-neutral scheduled execution.**

For a small initial pilot, prefer:

1. Company-approved Vercel Schedules for short, bounded, periodic jobs.
2. A separately hosted Node.js worker if required scheduling frequencies, workloads or recovery guarantees cannot be supported by scheduled functions.

Do not introduce a permanent container service unnecessarily.

Keep background job logic independent from the scheduler provider.

**Important:** Vercel's December 2026 documentation now recommends Schedules for new scheduled workloads, and its plan limits must be checked before activation.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://vercel.com\&sz=32)

vercel.com



Implementation of job handlers, authorization, recovery and local execution is approved. Live worker hosting is not automatically authorized.

## **Q14. APP-06: Durable queue**

**Decision: Use MongoDB-backed durable jobs and transactional outbox records for Release 1.**

Do not introduce BullMQ, managed Redis queues, Kafka, RabbitMQ or Vercel Queues during Release 1 unless the selected implementation demonstrably cannot meet the approved operating requirements.

The existing Upstash Redis integration may continue serving its previously approved infrastructure purposes. It must not silently become the authoritative job store.

The durable job implementation must support:

- Stable idempotency keys.
- Due timestamps.
- Atomic worker claiming.
- Execution leases.
- Retry counters.
- Bounded payloads.
- Failure persistence.
- Manual retry.
- Dead-letter states.
- Operational monitoring.

Use transactions where a business write and its required durable event must commit together.

## **Q15. SPEC-25: Workflow engine**

**Decision: Retain database-backed approval and operational workflows.**

Do not introduce a separate general-purpose workflow engine.

Use durable jobs only for actual asynchronous responsibilities:

- Examination deadline finalization.
- Learning evidence recovery.
- Completion-record issuance recovery.
- Transactional notifications.
- Audit anchoring and verification.
- Expiration housekeeping.
- Approved recurring responsibilities.
- Approved data-retention processing.

Approvals and enforcement decisions remain explicit domain workflows, not arbitrary executable workflow definitions.

## **Q16. Required scheduled jobs**

**Decision: Approve the following execution targets.**

| Background job                        | Target frequency                  | Maximum acceptable processing delay |
| ------------------------------------- | --------------------------------- | ----------------------------------- |
| Examination deadline finalization     | Every 1 minute                    | 2 minutes                           |
| Learning evidence recovery            | Every 5 minutes                   | 15 minutes                          |
| Credential issuance recovery          | Every 5 minutes                   | 15 minutes                          |
| Assignment reminder evaluation        | Every 5 minutes                   | 15 minutes                          |
| Privileged-access reminder evaluation | Every 5 minutes                   | 10 minutes                          |
| Expired approval/grant housekeeping   | Every 5 minutes                   | 15 minutes                          |
| Transactional notification delivery   | Every 1 minute or event-triggered | 5 minutes                           |
| Signed audit checkpoint creation      | Every hour                        | 15 minutes after scheduled time     |
| Audit integrity verification          | Daily                             | 2 hours                             |
| Emergency-review overdue detection    | Every 15 minutes                  | 15 minutes                          |
| Access-review task generation         | Daily check                       | 24 hours                            |
| Notification retention cleanup        | Daily                             | 24 hours                            |
| Approved general retention cleanup    | Daily                             | 24 hours                            |
| Failed-job and stale-lease recovery   | Every 5 minutes                   | 15 minutes                          |

Quarterly access reviews should be created every three calendar months.

Where possible, group compatible jobs under a single bounded dispatcher instead of creating a separate provider schedule for every operation.

### **Security-sensitive timing**

Actual access expiration must remain server-authoritative.

The permitted background delay must never extend:

- Examination submission deadlines.
- Sessions.
- Entitlements.
- Staff privileges.
- Approval validity.
- Emergency grants.

If the infrastructure cannot meet these targets, affected live functionality must not be represented as fully operational.

## **Q17. Job retries, timeouts and manual recovery**

**Decision: Approve bounded retries with exponential-style backoff and jitter.**

| Setting                     | Default                        |
| --------------------------- | ------------------------------ |
| Maximum total attempts      | 5, including initial execution |
| First retry delay           | 30 seconds                     |
| Second retry delay          | 2 minutes                      |
| Third retry delay           | 10 minutes                     |
| Fourth retry delay          | 30 minutes                     |
| External email/API timeout  | 15 seconds                     |
| Normal job execution budget | 60 seconds                     |
| Default execution lease     | 2 minutes                      |
| Default processing batch    | 100 records                    |
| Maximum retry jitter        | 20%                            |
| Expired lease recovery      | Within 5 minutes               |

These are starting defaults and may be lowered where a specific operation requires a tighter bound.

Requirements:

- Retry only transient failures.
- Do not retry authorization failures, invalid payloads or permanent provider rejections blindly.
- Never repeat completed business operations.
- Never deliver expired deadline-related notifications.
- After the final failed attempt, create a recoverable dead-letter record and operational alert.
- Inspect and retry failed work only through explicitly authorized capabilities.
- Never expose raw secrets or unrestricted job payloads in failure screens.

Use the established retry principle that repeated execution should have the same business effect rather than duplicating writes.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.aws.amazon.com\&sz=32)

AWS Prescriptive Guidance



## **Q18. SPEC-24: CI/CD and release process**

**Decision: GitHub Actions and Vercel deployment integration, subject to company approval.**

### **Required pull-request checks**

- Frozen dependency installation.
- Repository-wide lint.
- Type checking.
- Unit tests.
- Module integration tests.
- Isolated database integration tests.
- API contract tests.
- Production build.
- Applicable browser tests.
- Dependency vulnerability review.
- Secret scanning.
- Architecture-boundary verification.

### **Branch policy**

- Protect `main`.
- No force pushes.
- No branch deletion of protected branches.
- Require successful mandatory checks.
- Require at least one independent human review for production changes.
- Dismiss stale approvals after materially changed commits.
- Prevent self-approved high-impact release changes.

GitHub supports protected-branch controls and required status checks, subject to repository visibility and subscription eligibility.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.github.com\&sz=32)

GitHub Docs



Continue using Greptile and CodeRabbit where available, but AI review must not replace mandatory security-sensitive human approval.

### **Release cadence**

- Planned releases: weekly, when changes are ready.
- Preferred maintenance window: Sunday, 1:00–3:00 AM IST.
- Minimum advance notice for planned disruptive maintenance: 24 hours.
- Emergency security fixes: outside the normal window when authorized.
- No automatic production release merely because a PR is merged.

The application must not allow a planned deployment to silently invalidate active examination attempts.

## **Q19. Monitoring and alerting**

**Decision: Use provider-native monitoring initially, with structured application telemetry and an internal operational incident workflow.**

Prefer existing Vercel, MongoDB Atlas, Clerk and Zoho CPaaS operational information.

Do not purchase additional observability services without approval.

| Signal                                    | Proposed alert threshold                                       |
| ----------------------------------------- | -------------------------------------------------------------- |
| Availability failure                      | 2 consecutive failed checks, 1 minute apart                    |
| HTTP 5xx rate                             | Above 2% over 5 minutes, with at least 20 requests             |
| API p95 latency                           | Above 2 seconds for 10 minutes                                 |
| Database connection failures              | Sustained for 2 minutes                                        |
| Background-job exhaustion                 | Immediate after last failed attempt                            |
| Examination deadline backlog              | Any item overdue by more than 2 minutes                        |
| Audit-integrity failure                   | Immediate P0/P1 classification                                 |
| Unauthorized privilege escalation attempt | Immediate security review                                      |
| Evidence or credential recovery backlog   | Oldest pending item exceeds 15 minutes                         |
| Email delivery failure                    | 5 consecutive failures or more than 10% over at least 20 sends |

Monitoring thresholds are internal operating targets, not advertised SLAs.

Recipients:

- Technical operator: infrastructure and application incidents.
- PO/PA: platform operational incidents.
- TSO: relevant security and safety incidents.
- AUD: audit-integrity and oversight incidents.
- Designated legal/privacy contact: potential reportable privacy incidents.

Do not implement real-time monitoring dashboards that expose unnecessary private learner data.

## **Q20. Backup and recovery**

**Decision: Approve the following launch-readiness recovery objectives.**

| Recovery parameter                        | Target                            |
| ----------------------------------------- | --------------------------------- |
| Production recovery point objective (RPO) | 15 minutes                        |
| Production recovery time objective (RTO)  | 4 hours                           |
| Point-in-time recovery window             | 7 days                            |
| Daily snapshot retention                  | 30 days                           |
| Weekly snapshot retention                 | 90 days                           |
| Backup restoration rehearsal              | Monthly during pilot              |
| Additional restore rehearsal              | Before major schema migrations    |
| Recovery verification                     | Mandatory after every restoration |

RPO describes the maximum acceptable data loss resulting from a disaster. RTO describes the target time to restore service.

These are desired VocaClin recovery objectives, not guarantees the currently configured provider has been shown to meet.

### **Restore requirements**

- Restore to an isolated destination first.
- Validate tenant separation.
- Verify required indexes.
- Verify audit-chain consistency against external anchors.
- Verify entitlements, examination history and credential references.
- Reconcile deletion records and applicable legal holds before resuming service.
- Prevent unintended replay of old outgoing notifications.

Production recovery must be authorized by the Platform Owner or designated technical lead with independent operational review.

## **Q21. Migrations**

**Decision: Preserve separately authorized migration execution.**

| Order | Environment                        |
| ----- | ---------------------------------- |
| 1     | Disposable local replica set       |
| 2     | Isolated integration-test database |
| 3     | Approved development database      |
| 4     | Approved staging database          |
| 5     | Approved production database       |

Before each persistent migration:

1. Verify database and environment identity.
2. Perform a duplicate and invariant preflight.
3. Verify recoverable backups.
4. Review partial-failure behavior.
5. Obtain the required authorization.
6. Execute the migration.
7. Verify indexes, data integrity and compatibility.
8. Record the result.

Add `db:migrate:phase15` only if actual migration requirements justify it.

Code-only migrations and execution against disposable test environments are approved.

Persistent database migration execution requires separate authorization.

## **Q22. Deployment, rollback and emergency mitigation**

**Decision: Use independent release approval and manual operational release records.**

| Responsibility                   | Authority                                                 |
| -------------------------------- | --------------------------------------------------------- |
| Prepare release                  | Technical operator/authorized PA                          |
| Approve production deployment    | PO and independent authorized reviewer                    |
| Execute deployment               | Authorized technical operator                             |
| Preplanned rollback              | Authorized technical operator                             |
| Emergency reversible containment | Authorized PO/PA/TSO within their respective capabilities |
| Verify incident resolution       | Independent authorized reviewer/AUD as applicable         |

Deployment and rollback history should remain manually recorded in Platform Operations.

Do not implement direct production deployment or rollback buttons through generic administrative settings.

# **Section 3. Launch content, learning and academic policy**

## **Q23. SPEC-01: Professions and specialties**

**Decision: Approve initial healthcare pathways for nursing and medicine, alongside general English.**

### **Initial reference taxonomy**

| Profession | Initial learning contexts                                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Nursing    | Patient communication, handover, ward communication, documentation, outpatient communication                                      |
| Medicine   | Patient interviews, clinical communication, professional documentation, outpatient communication, multidisciplinary communication |

Medical and nursing students may select their relevant profession or educational pathway without claiming professional registration.

Do not require a learner to select a specialty.

Do not introduce licensing, specialty certification or professional credential-verification functionality.

Dentistry, pharmacy, physiotherapy, laboratory sciences and other allied health pathways may be added through approved reference-data operations in future releases.

### **Ownership**

- Product owner approves the product taxonomy.
- CAA proposes and manages reference definitions.
- Qualified academic/clinical reviewer validates applicable content.
- Independent authorized approval is required before consequential taxonomy changes become active.

Avoid hardcoded profession and specialty enums throughout the application.

## **Q24. SPEC-02: English levels and skills**

**Decision: Approve A1–B2 as the initial curriculum target range.**

| CEFR reference level | Learner-facing descriptive label      |
| -------------------- | ------------------------------------- |
| A1                   | Beginner                              |
| A2                   | Elementary                            |
| B1                   | Intermediate                          |
| B2                   | Upper-intermediate                    |
| C1                   | Advanced, future catalogue coverage   |
| C2                   | Proficient, future catalogue coverage |

The A1–C2 reference structure follows the Council of Europe's framework.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.coe.int\&sz=32)

coe.int



Important distinction:

- A learner may select a self-reported starting level.
- A curriculum may have an academically reviewed target level.
- Neither establishes assessed proficiency.
- VocaClin must not infer a verified CEFR level from completed activities or objective practice examinations.

### **Skills**

| Skill                      | Release 1 delivery                                               |
| -------------------------- | ---------------------------------------------------------------- |
| Reading                    | Supported                                                        |
| Writing                    | Text-based practice supported                                    |
| Listening                  | Reference classification only; media-dependent delivery gated    |
| Speaking                   | Text-based preparation permitted; recording and assessment gated |
| Vocabulary                 | Supported as a learning category                                 |
| Grammar                    | Supported as a learning category                                 |
| Professional communication | Supported through approved contextual activities                 |

Include an explicit **Not sure** option for self-reported starting level.

## **Q25. SPEC-03: Destination priorities**

**Decision: Use a future-ready destination taxonomy with India as the initial launch market.**

| Destination         | Priority                                              |
| ------------------- | ----------------------------------------------------- |
| India               | Primary launch context                                |
| United Kingdom      | Future international healthcare communication pathway |
| Ireland             | Future pathway                                        |
| Australia           | Future pathway                                        |
| New Zealand         | Future pathway                                        |
| Canada              | Future pathway                                        |
| Other / Not decided | Learner preference                                    |

Learners may express a destination interest without receiving individualized immigration, licensing or professional-registration advice.

Destination interest does not imply that a corresponding accredited course or official professional pathway is operational.

Do not publish jurisdiction-specific licensing requirements until independently reviewed and sourced.

## **Q26. SPEC-04: External examination programmes**

**Decision: Recognize IELTS Academic and OET as external examination-related interests, subject to brand and content-rights review.**

Release 1 may support independently authored English language learning and healthcare communication practice.

Do not implement:

- Official examination simulation claims.
- Official scores or equivalent bands.
- Profession-specific licensing eligibility calculations.
- Reproduced protected examination questions.
- Claims of partnership, endorsement or accreditation.
- Guaranteed examination success.

IELTS is operated by its own external organizations, not by VocaClin.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.ielts.org\&sz=32)

About IELTS



Where legally approved, use wording such as:

> Independently developed English language practice for learners interested in IELTS Academic or OET. This material is not an official examination or a representation of an official score.

Until brand usage and programme mapping are approved, use neutral VocaClin practice labels in the live catalogue.

## **Q27. Launch catalogue**

**Decision: Approve a minimum viable, academically reviewed catalogue.**

The minimum launch catalogue must contain the following original content.

| Course                                                | Minimum activities | Intended level |
| ----------------------------------------------------- | ------------------ | -------------- |
| General English Foundations: Everyday Communication   | 12                 | A1–A2          |
| General English: Workplace Communication              | 12                 | A2–B1          |
| Healthcare English: Patient Communication Foundations | 12                 | A2–B1          |
| Healthcare English: Clinical Workplace Communication  | 12                 | B1–B2          |
| Nursing Communication Practice                        | 12                 | B1–B2          |
| Medical Communication Practice                        | 12                 | B1–B2          |

### **Additional standalone content**

| Resource                                         | Minimum target |
| ------------------------------------------------ | -------------- |
| Standalone text-based practice activities        | 30             |
| General English practice examinations            | 2              |
| Healthcare English practice examinations         | 2              |
| Questions per platform practice examination      | 25             |
| Distinct reviewed platform examination questions | 100            |

Suggested initial platform practice examination configuration:

- 25 objective questions.
- 30-minute default duration.
- Unlimited practice retakes subject to operational abuse protections.
- No pass/fail certification.
- No official score equivalence.
- Historical results preserved by exact version.

All quantities represent the initial catalogue acceptance target, not automatic generation approval for production academic content.

### **Academic content requirements**

- Original content or material with verified rights.
- Fictional clinical scenarios without real patient information.
- Qualified review of clinically relevant statements.
- Independently approved publication.
- No fabricated citations, made-up qualifications or production sample records disguised as real content.

CAA owns catalogue preparation and publication workflows. Qualified company-designated academic and clinical reviewers must approve actual content.

## **Q28. Reference data, competencies, prerequisites and mappings**

**Decision: Implement protected academic reference-data management.**

| Action                              | Initiator                | Independent approval                        |
| ----------------------------------- | ------------------------ | ------------------------------------------- |
| Create draft reference item         | CAA                      | Not required                                |
| Activate reference item             | CAA                      | Required for consequential taxonomy changes |
| Retire reference item               | CAA                      | Required                                    |
| Create competency definition        | CAA                      | Required before activation                  |
| Create prerequisite relationship    | CAA                      | Required before activation                  |
| Create evidence mapping             | CAA                      | Required before activation                  |
| Revise existing active mapping      | CAA                      | Required                                    |
| Inspect academic governance history | Authorized CAA/PO/PA/AUD | Not required for permitted viewing          |

PO may independently approve authorized academic governance decisions, but must not replace required subject-matter review.

Use stable identifiers and immutable version relationships.

No manually inserted database records should be required for normal catalogue administration.

## **Q29. Evidence-mapping revisions**

**Decision: Later approved mapping revisions supersede earlier revisions prospectively.**

Rules:

- Only one effective revision of a logical mapping may apply at the same time.
- Different mappings targeting different competencies may coexist.
- A new revision requires an effective timestamp.
- Evidence already earned remains associated with its original mapping revision.
- Changes must not retroactively raise or reduce a learner's claimed proficiency.
- Reprocessing the same source must not duplicate a logical evidence contribution.
- Historical backfills require explicitly approved scope, reason and mapping revision.
- Backfill must be idempotent and independently auditable.
- An attempt may contribute to multiple genuinely distinct approved competencies.

Historical records must remain explainable.

## **Q30. Learner-authored goal completion**

**Decision: Learner-declared completion.**

Approve the following goal lifecycle:

| Status    | Meaning                                        |
| --------- | ---------------------------------------------- |
| Active    | Goal currently being pursued                   |
| Paused    | Temporarily inactive                           |
| Completed | Learner has declared their goal complete       |
| Archived  | Historical goal removed from active management |

Allow:

- Active to paused.
- Paused to active.
- Active or paused to completed.
- Completed to active through an explicit reopen action.
- Active, paused or completed to archived.
- Archived goals to remain read-only in Release 1.

A learner-declared goal completion must be labelled as self-declared.

It does not:

- Issue a credential.
- Establish a competency.
- Change assessment results.
- Automatically complete courses.
- Prove professional or language proficiency.

Retain completion and reopening history.

## **Q31. Progress interpretation**

**Decision: Keep progress factual and evidence-based.**

Display:

- Completed activities.
- Course completion.
- Practice participation.
- Recorded learning evidence.
- Goal-associated activity.
- Approved prerequisite progress.

Do not implement:

- Estimated CEFR levels.
- AI-generated proficiency estimates.
- Unvalidated competency thresholds.
- Confidence percentages.
- Clinical competency claims.
- Automated readiness predictions.

Competency mappings describe the learning evidence associated with an activity, not a determination that the learner has mastered that competency.

## **Q32. Course completion rules**

**Decision: Preserve the all-required-activities rule for the exact enrolment and curriculum version.**

| Scenario                          | Rule                                                                                         |
| --------------------------------- | -------------------------------------------------------------------------------------------- |
| Required activities               | Every required activity must have a qualifying completion                                    |
| Optional activities               | Do not block course completion                                                               |
| Alternative activities            | No implicit substitution; explicitly authored alternatives deferred                          |
| Repeated activity attempts        | Any valid qualifying completed attempt within the same enrolment can satisfy the requirement |
| Standalone practice               | Does not automatically complete a course activity                                            |
| Different enrolments              | Cannot be combined automatically                                                             |
| Course version changes            | Existing enrolment remains pinned to its original version                                    |
| Withdrawn personal enrolment      | Cannot produce new completion                                                                |
| Mandatory institutional enrolment | Cannot be self-withdrawn                                                                     |
| Later retirement                  | Previously recorded valid completion is preserved                                            |

Moodle similarly distinguishes selected required activity-completion conditions from other possible completion criteria. VocaClin should retain its narrower, evidence-based rule rather than introduce every configurable alternative.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.moodle.org\&sz=32)

MoodleDocs



A course with no valid required activities must not automatically issue a completion record.

## **Q33. Standalone practice availability**

**Decision: Introduce explicit activity-delivery classification.**

| Classification         | Delivery                                                                       |
| ---------------------- | ------------------------------------------------------------------------------ |
| Course-only            | Through authorized course enrolment                                            |
| Standalone             | Through authorized personal practice                                           |
| Course and standalone  | Both, while preserving their independent contexts                              |
| Institution-restricted | Through authorized institutional assignment or permitted institution ownership |

Default new activities to course-only unless standalone delivery is explicitly approved.

Discovery permission remains separate from delivery permission.

Media-dependent activities must remain unavailable until their required capabilities are approved.

## **Q34. Learner profile fields**

**Decision: Approve a minimal, optional personalization profile.**

| Field                        | Requirement                                            |
| ---------------------------- | ------------------------------------------------------ |
| Display name                 | Required, maximum 100 characters                       |
| Verified account email       | Managed by Clerk                                       |
| Country of residence         | Required for pilot eligibility; use country codes      |
| Age eligibility confirmation | Required, 18+                                          |
| Profession                   | Optional                                               |
| Specialty                    | Optional                                               |
| Education/professional stage | Optional                                               |
| Learning language            | English initially                                      |
| Interface language           | English initially                                      |
| Self-reported starting level | Optional                                               |
| Destination interest         | Optional                                               |
| Timezone                     | Browser-derived with manual override                   |
| Profile photo                | Existing provider avatar only; custom uploads deferred |

Education/professional stage options:

- Student.
- Graduate.
- Healthcare professional.
- Other.
- Prefer not to say.

Do not collect date of birth, Aadhaar, medical registration identifiers, government ID documents or unrelated sensitive personal information merely to personalize learning.

## **Q35. Learner resource library**

**Decision: Do not introduce a separate resource-library module in Release 1.**

Existing resource access should use:

- Courses.
- Practice.
- Assessments.
- Question Banks.
- Discovery/search.
- Credentials, for completion records.
- Learning history and existing dashboard links.

Improve discovery and filtering within these existing experiences where necessary.

Do not create another repository of duplicated learner resources or add a non-functional Library navigation item.

# **Section 4. Editorial governance, content rights and media**

## **Q36. LEG-01: Creator licences and content rights**

**Decision: Original and explicitly licensed content only.**

Approve the following content-rights policy direction:

- VocaClin must record ownership or permission for each applicable exact resource version.
- Third-party text, images, audio and examination material may be used only when rights are established.
- Record the source, rights holder, permitted operations, attribution requirements, applicable restrictions and licence evidence reference.
- Preserve rights activation and revocation history.

### **Authority**

| Responsibility                             | Responsible party                                           |
| ------------------------------------------ | ----------------------------------------------------------- |
| Prepare rights record                      | CAA                                                         |
| Verify supporting rights documentation     | Company-designated legal/content-rights reviewer            |
| Approve activation                         | Independently authorized staff acting under approved policy |
| Revoke rights                              | Authorized governance staff with documented reason          |
| Execute resulting publication restrictions | Existing owning modules                                     |

Do not fabricate licensing terms or authorize live rights activation without the necessary written company/legal approval.

Implement the protected rights-record workflow now, including synthetic test coverage.

Production licence wording remains a formal legal approval requirement.

## **Q37. Content-rights expiration**

**Decision: Support optional rights-expiration dates in Release 1.**

A rights record may be:

- Valid for a defined period.
- Valid without a fixed expiration where the actual approved licence permits it.
- Revoked.

The server must evaluate the current rights state at the time protected access occurs.

### **Expiration effects**

- Remove the resource from discovery.
- Prevent new enrolments and examination starts.
- Prevent unauthorized continuing content delivery.
- Preserve historical enrolment, attempt, result and credential records.
- Prevent further evidence issuance from unauthorized activity.
- Trigger the appropriate owning-module publication restrictions.
- Allow continued delivery only when another valid rights record independently authorizes the exact required use.

For timed examinations, apply the previously approved access-loss versus deadline precedence. If rights expire before or at the examination deadline, freeze the attempt without falsely finalizing it.

An expired right must not remain effective because a scheduled cleanup has not yet executed.

## **Q38. SPEC-08: Editorial staffing and review**

**Decision: Role-based editorial governance with qualification-based review.**

| Content type             | Required reviewer expertise                                                              |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| General English          | Qualified English educator or demonstrably experienced language-content specialist       |
| Healthcare English       | Language-content reviewer and appropriately qualified healthcare subject-matter reviewer |
| Clinical scenarios       | Qualified healthcare subject-matter reviewer                                             |
| Platform examinations    | Relevant academic/content reviewer familiar with question design                         |
| Accessibility and rights | Authorized reviewer competent in the applicable checklist                                |

Maintain the five previously approved review dimensions:

1. Accuracy.
2. Clinical safety.
3. Language quality.
4. Accessibility.
5. Rights and attribution.

Additional targets:

| Editorial activity                  | Internal target   |
| ----------------------------------- | ----------------- |
| Initial triage                      | 2 business days   |
| Standard content review             | 5 business days   |
| Higher-risk clinical content review | 10 business days  |
| Urgent content-safety investigation | Same business day |

These are internal targets, not public commitments.

Do not assume a staff member is qualified merely because CAA appears in their role list.

Actual personnel and professional qualifications must be confirmed by the company.

## **Q39. Editorial workflows and routes**

**Decision: Complete production-capable editorial authoring and governance within Phase 15.**

This explicitly extends the previous Phase 14A boundary that allowed governance of existing platform resources without a complete platform-authoring interface.

The extension is necessary because Release 1 requires a real catalogue and must operate without manual database insertion.

Complete:

- Draft content creation.
- Draft activity creation.
- Version registration.
- Curriculum structure editing.
- Required/optional activity classification.
- Activity-delivery classification.
- Draft review.
- Rights recording.
- Independent approval.
- Publication.
- Retirement and unpublication.
- Version history.
- Recovery from interrupted or partially completed publication.

Use `/admin/content` as the primary content governance workspace.

Recommended nested route structure:

| Route                                     | Purpose                            |
| ----------------------------------------- | ---------------------------------- |
| `/admin/content`                          | Catalogue and editorial workspace  |
| `/admin/content/new`                      | Draft content creation             |
| `/admin/content/[versionId]`              | Exact-version governance           |
| `/admin/content/curricula`                | Curriculum management              |
| `/admin/content/curricula/[curriculumId]` | Curriculum details                 |
| `/admin/content/reference-data`           | Reference taxonomy                 |
| `/admin/content/competencies`             | Competencies and evidence mappings |

Do not add a redundant separate `/admin/curriculum` top-level workspace.

Reuse the owning modules and existing design system.

## **Q40. Platform question-bank and examination authoring**

**Decision: Approve protected platform authoring by CAA.**

This is also an explicit extension of the earlier governance-only boundary, required to make platform practice examinations operational.

| Operation                                       | CAA           | PO         | PA                                     | TSO                | SS | AUD | OA        |
| ----------------------------------------------- | ------------- | ---------- | -------------------------------------- | ------------------ | -- | --- | --------- |
| Create platform bank draft                      | Yes           | No         | No                                     | No                 | No | No  | No        |
| Author question/examination draft               | Yes           | No         | No                                     | No                 | No | No  | No        |
| Inspect exact answer keys                       | Scoped        | No\*       | No                                     | No                 | No | No  | No        |
| Submit draft for review                         | Yes           | No         | No                                     | No                 | No | No  | No        |
| Academic review                                 | Qualified CAA | No\*       | No                                     | No                 | No | No  | No        |
| Independently approve publication               | Authorized    | Authorized | No by default                          | No                 | No | No  | No        |
| Request retirement/unpublication                | Yes           | Yes        | Authorized operational request         | Case-based request | No | No  | No        |
| Review governance history                       | Yes           | Yes        | Yes                                    | Case-scoped        | No | Yes | Aggregate |
| Request institution authorization               | Yes           | Yes        | Authorized                             | No                 | No | No  | No        |
| Independently approve institution authorization | Authorized    | Authorized | Only with explicit approval capability | No                 | No | No  | No        |

\\\* Platform Owner may not automatically inspect private answer keys or perform academic review solely because of seniority. An independently approved, qualified academic role and exact resource scope would be required.

Use existing question-bank and examination modules. Do not introduce separate platform-specific examination engines.

Publication and institution authorization must follow exact-version rights, independent approval and entitlement rules.

## **Q41. R08: Private media**

**Decision: Private learning-media delivery remains deferred from Release 1.**

Launch with fully deliverable text-based learning activities.

Do not enable:

- Audio uploads.
- Video uploads.
- Private recording storage.
- Document evidence uploads.
- Spoken examination responses.
- Audio-dependent listening assessments.

Existing private Vercel Blob usage for audit anchors remains separate from learner media.

Do not imply that audio-based skills are fully operational.

## **Q42. Media policy**

**Decision: No learner-media uploads are permitted in Release 1.**

For future infrastructure planning, the following may be recorded as a proposed candidate policy, without implementing or enabling media uploads.

| Future media type | Candidate formats  | Candidate size limit |
| ----------------- | ------------------ | -------------------- |
| Images            | JPEG, PNG, WebP    | 10 MB                |
| Documents         | PDF                | 20 MB                |
| Audio             | MP3, M4A, WAV, Ogg | 25 MB                |
| Video             | MP4, WebM          | 100 MB               |

Further candidate defaults:

- Upload URL lifetime: 5 minutes.
- Authorized playback URL lifetime: 2 minutes.
- Maximum learner audio recording: 5 minutes.
- Maximum uploaded instructional video: 10 minutes.
- Rejected/quarantined items: inaccessible to ordinary users.
- Malware scanning required before availability.
- Content-type and actual file-signature validation required.
- No public buckets for private media.

These values resolve the planning direction but do not authorize implementation, storage costs or production activation.

The Phase 15 acceptance test must prove that unapproved media delivery and upload routes remain inaccessible.

## **Q43. R09: Media participation**

**Decision: Media participation must not be inferred from missing media or unsupported playback.**

Release 1 rules:

- Reading may qualify through the approved text-activity completion mechanism.
- A transcript-only activity may qualify as reading or text-based practice if explicitly authored and classified accordingly.
- A transcript must not count as verified listening.
- Viewing an instructional prompt must not count as assessed speaking.
- Historical unverified media-dependent completions must not produce new eligible evidence or completion credentials.

Preserve historical records. Do not silently delete or fabricate prior activity outcomes.

## **Q44. Spoken examination responses and recordings**

**Decision: Excluded from Release 1.**

Do not collect learner voice recordings, transcripts or audio responses.

Category F privileged staff access remains prohibited.

No AI speech analysis, pronunciation scoring, speech-to-text evaluation or human recording-review workflow is authorized.

# **Section 5. Commercial access, institutions and assessments**

## **Q45. SPEC-09: Free access**

**Decision: Introduce a meaningful free personal access offering during Release 1.**

During the controlled pilot, all pilot-approved platform resources should be available without payment through valid personal or institution-sponsored entitlements.

The public free-access baseline, when public launch is authorized, should include at minimum:

| Free resource                             | Minimum availability |
| ----------------------------------------- | -------------------- |
| General English Foundations course        | 1 complete course    |
| Healthcare English Foundations course     | 1 complete course    |
| Standalone text-based practice activities | 15                   |
| General English practice examination      | 1                    |
| Healthcare English practice examination   | 1                    |
| Personal learning goals                   | Supported            |
| Personal learning history                 | Supported            |
| Personal question banks and examinations  | Supported            |
| Eligible completion records               | Supported            |

Free access must be meaningful, not merely a dashboard displaying inaccessible resources.

No payment or credit card should be required to activate approved free access.

Apply the existing `learn` capability and dedicated `examinations` capability through the entitlement module rather than introducing an unrelated subscription mechanism.

## **Q46. Personal and institution-sponsored grants**

**Decision: Complete an authorized entitlement-provisioning workflow.**

### **Personal free entitlement**

Once the learner satisfies the current registration or pilot eligibility policy:

1. Ensure the internal learner identity exists.
2. Validate registration eligibility.
3. Create the applicable free-access grant idempotently.
4. Associate the correct capabilities and provenance.
5. Resolve the learner's authorized resource catalogue.

Personal free grants have no fixed expiration while the applicable free-access policy remains active. They may be revoked or restricted only through authorized workflows.

### **Institutional grants**

Institution-sponsored grants must:

- Identify the learner.
- Identify the sponsoring institution.
- Define permitted capabilities.
- Define validity.
- Preserve the grant's provenance.
- Require qualifying active institutional membership.
- Remain separate from personal grants.

### **Permission matrix**

| Operation                                       | Authority                                                 |
| ----------------------------------------------- | --------------------------------------------------------- |
| Standard free grant issuance                    | Approved system provisioning operation                    |
| Standard free grant recovery                    | Authorized PA or system reconciliation                    |
| Exceptional personal grant issuance             | PA initiates; independent PO approval                     |
| Configure an institution-sponsored grant policy | PA initiates; independent PO approval                     |
| Provision grants to qualifying accepted members | Owning-module system operation                            |
| Request sponsored-access renewal                | Institution Owner/Admin                                   |
| Approve sponsored access or renewal             | Authorized platform governance workflow                   |
| Revoke individual access for enforcement        | Existing independent enforcement workflow                 |
| View grant history                              | Authorized staff; learner sees their own permitted access |

A standard pilot-sponsored institution grant may remain valid for the approved pilot period, up to 30 days initially.

Renewals must be explicitly recorded. Do not overwrite the original grant.

Institution suspension, membership loss or grant expiration must not remove an independently valid personal entitlement.

Normal onboarding must not require direct database writes by an administrator.

## **Q47. Exact-version examination eligibility**

**Decision: Implement explicit issuance and revocation of platform examination eligibility.**

A personal examination entitlement alone must not automatically authorize access to every platform examination.

For an approved free platform practice examination, provide a system-controlled eligibility issuance workflow.

Conditions:

- Learner has an active account.
- Learner satisfies the applicable pilot or public access policy.
- Learner possesses the required examinations capability.
- The exact examination version is published and currently authorized for delivery.
- Exact-version content rights remain valid.
- The examination is approved for the applicable access category.

Issue an eligibility record with:

- Learner ID.
- Examination ID.
- Exact version.
- Issuance authority.
- Provenance.
- Start time.
- Expiration, when applicable.
- Revocation status.

### **Validity rules**

- Default free practice eligibility: 30 days, renewable while the learner remains entitled.
- Institution eligibility: limited to the approved assignment and sponsored-access validity.
- Exceptional individual eligibility: PA initiates and an independent authorized approver approves.
- New examination version: evaluate and issue new eligibility separately.
- Historical attempt: preserve the existing exact examination version.

Do not automatically copy eligibility from an old examination version to a new version.

## **Q48. Paid plans**

**Decision: Paid plans are excluded from Release 1.**

| Commercial setting           | Decision                                       |
| ---------------------------- | ---------------------------------------------- |
| Pilot price                  | ₹0                                             |
| Free personal access         | Supported                                      |
| Institution pilot access     | ₹0                                             |
| Paid subscriptions           | Disabled                                       |
| Checkout                     | Disabled                                       |
| Payment provider             | None                                           |
| Billing periods              | Not applicable                                 |
| Taxes, invoices and refunds  | Not applicable because no payment is collected |
| Payment-related usage limits | Not applicable                                 |

Preserve the existing commercial architecture for future paid subscriptions.

Do not introduce Stripe, Razorpay, PayPal or other checkout infrastructure.

Do not advertise a permanent lifetime free plan. This approval concerns Release 1 access, not future pricing commitments.

## **Q49. Institutional seat limits**

**Decision: Approve configurable initial pilot capacity.**

| Limit                                                 | Initial value      |
| ----------------------------------------------------- | ------------------ |
| Participating institutions                            | 2                  |
| Unique learners across the pilot                      | 100                |
| Learner memberships per institution                   | 50                 |
| Non-learner staff/membership accounts per institution | 10                 |
| Total active memberships per institution              | 60                 |
| Active pending institution invitations                | 25 per institution |

Members with multiple institutional roles must be counted once as an active membership. A membership containing the learner role consumes a learner seat.

The same learner participating in two institutions consumes a seat in each relevant institution but counts once toward the overall unique-learner pilot limit.

Capacity increases require an authorized PO/PA request and independent approval.

If capacity is reduced below current usage:

- Preserve existing memberships.
- Block new membership activation until usage falls below the limit.
- Do not randomly remove learners.
- Do not revoke their personal learning access.
- Permit ordinary membership removal and authorized capacity correction.

Invitation acceptance must perform an atomic capacity check to prevent concurrent oversubscription.

Do not treat these pilot limits as permanent commercial subscription plans.

## **Q50. SPEC-05: Organization registration and verification**

**Decision: India-only institutional registration with mandatory controlled activation, without introducing unapproved verification-evidence uploads.**

This replaces the earlier assumption that an individual can create an immediately active organization merely by submitting its name.

### **Required registration information**

| Field                                    | Requirement                                                     |
| ---------------------------------------- | --------------------------------------------------------------- |
| Institution name                         | Required                                                        |
| Legal name                               | Required where institution operates under a distinct legal name |
| Institution country                      | India (`IN`) only                                               |
| Institution type                         | Required                                                        |
| State/union territory                    | Required                                                        |
| City                                     | Required                                                        |
| Postal code                              | Required                                                        |
| Representative name                      | Required                                                        |
| Representative work email                | Required and verified                                           |
| Representative designation               | Required                                                        |
| Representative authorization declaration | Required                                                        |
| Approximate learner count                | Required range                                                  |
| Official website                         | Optional                                                        |
| Official organization email/domain       | Optional, applicable verification later                         |

### **Institution types**

- University.
- College.
- Nursing college or school.
- Medical college.
- Hospital or healthcare institution.
- Healthcare training provider.
- Other relevant educational or healthcare organization.

### **Status lifecycle**

| Registration status             | Meaning                                     |
| ------------------------------- | ------------------------------------------- |
| Draft                           | Representative is preparing the application |
| Submitted                       | Application is awaiting review              |
| Under review                    | Authorized staff are reviewing it           |
| Additional information required | Staff require clarification                 |
| Approved                        | Application approved for activation         |
| Rejected                        | Application not approved                    |
| Withdrawn                       | Applicant withdrew before final decision    |

Keep registration-application status distinct from the existing operational organization states of active, suspended and closed.

### **Controlled pilot activation**

- PO/PA may review applications.
- Approval requires an independent authorized reviewer.
- Staff must verify the pilot institution's legitimacy and representative authority through an approved company-controlled process.
- Record the review outcome and minimal evidence references, not uploaded sensitive documents.
- Activate organization authority only after approval.
- Preserve personal learning independently of the institution application.

**Important:** Administrative approval for pilot participation is not equivalent to formal institution verification or accreditation.

Do not set `verifiedAt`, display a verification badge or claim institutional accreditation without an approved verification policy.

SPEC-05 remains deferred for formal evidence-upload requirements and automated verification.

## **Q51. Institution settings**

**Decision: Complete permitted institutional settings and closure workflows.**

| Setting or action                    | Owner | Admin | Coordinator | Teacher | Evaluator | Learner |
| ------------------------------------ | ----- | ----- | ----------- | ------- | --------- | ------- |
| View organization information        | Yes   | Yes   | Yes         | Yes     | Yes       | Yes     |
| Edit display name                    | Yes   | Yes   | No          | No      | No        | No      |
| Edit ordinary contact information    | Yes   | Yes   | No          | No      | No        | No      |
| Edit website                         | Yes   | Yes   | No          | No      | No        | No      |
| Change approved timezone             | Yes   | Yes   | No          | No      | No        | No      |
| Request legal identity correction    | Yes   | Yes   | No          | No      | No        | No      |
| Change institution country           | No    | No    | No          | No      | No        | No      |
| Change organization verification     | No    | No    | No          | No      | No        | No      |
| Request organization closure         | Yes   | No    | No          | No      | No        | No      |
| Directly suspend/restore institution | No    | No    | No          | No      | No        | No      |
| Change entitlement capacity          | No    | No    | No          | No      | No        | No      |

Legal identity changes require platform governance review.

Closure should occur through an explicit reviewed workflow, not a destructive deletion action.

Suggested route: `/institution/settings`.

After closure:

- Prevent new institutional activity.
- Revoke active institutional authority appropriately.
- Preserve historical records within the approved retention policy.
- Preserve members' independent personal accounts and entitlements.

## **Q52. Self-directed institutional enrolment and assignment withdrawal**

**Decision: Both remain disabled.**

Institutional learning requires an authorized assignment.

Learners may not:

- Create unauthorized institutional enrolments.
- Self-withdraw from mandatory institution assignments.
- Change assigned resources or deadlines.
- Transfer institution-sponsored access into their personal experience.

Authorized institution Owner, Admin or Coordinator may amend, withdraw or replace assignments according to existing Phase 13 policy.

Always preserve assignment and participation history.

## **Q53. SPEC-06: Human evaluation**

**Decision: Human evaluation remains excluded from Release 1.**

The institution Evaluator role may exist as a reserved role classification but receives no manual marking, rubric, grading or result-release capabilities.

Do not introduce:

- Evaluator allocation.
- Subjective marking.
- Rubric authoring.
- Moderation.
- Manual grade entry.
- Human scoring.
- AI evaluation.

An institution's existing teaching or administrative authority must not implicitly grant evaluator permissions.

## **Q54. Unsupported evaluated questions**

**Decision: Reject activation of examinations that require unsupported evaluation.**

| Question type                                    | Evaluated examination                      | Personal self-practice         |
| ------------------------------------------------ | ------------------------------------------ | ------------------------------ |
| Single choice                                    | Supported                                  | Supported                      |
| Multiple choice                                  | Supported with exact authored answer key   | Supported                      |
| True/false                                       | Supported                                  | Supported                      |
| Fill in the blank                                | Supported within existing exact-key policy | Supported                      |
| Matching                                         | Supported                                  | Supported                      |
| Ordering                                         | Supported                                  | Supported                      |
| Short answer requiring subjective interpretation | Not supported                              | Supported as unmarked practice |
| Extended written response                        | Not supported                              | Supported as unmarked practice |
| Spoken response                                  | Not supported                              | Not deliverable in Release 1   |

Platform and institution examinations must be objectively evaluable within the approved deterministic evaluation engine.

Personal examinations may use the existing `self_practice` intent where supported.

Do not allow an evaluated examination to activate with questions that cannot be evaluated and then fabricate a final result or leave learners permanently awaiting nonexistent evaluation.

For historical unsupported records, preserve the attempt and its actual evaluation status.

## **Q55. SPEC-07: Placement**

**Decision: Placement remains deferred.**

Do not implement:

- Placement examinations.
- Automated placement decisions.
- Assessed starting levels.
- Validated proficiency estimates.
- Placement-to-course recommendations.

Learners may select their self-reported starting level, create goals and receive prerequisite-aware learning paths according to the existing factual evidence model.

Do not convert a learner's selected level into a placement result.

## **Q56. Assessment-backed evidence and credentials**

**Decision: Preserve the existing Phase 9, 11 and 12 boundaries.**

Release 1 assessment results may be displayed as assessment results, with exact provenance and authorized access.

They must not automatically become:

- Verified competency achievements.
- CEFR levels.
- Placement outcomes.
- Language-proficiency credentials.
- Professional readiness certificates.

Learning evidence remains based on approved exact learning-activity sources.

Completion credentials remain based on the approved course-completion rule.

## **Q57. Verified examination incident remedies**

**Decision: Allow an independently approved replacement-attempt remedy, without modifying the original attempt.**

Existing frozen, cancelled or invalidated attempts remain historical records.

A replacement attempt may be authorized when:

- A verified technical failure prevented legitimate completion.
- A platform incident affected examination integrity.
- An approved appeal overturns an incorrect restriction.

Requirements:

- Relevant incident or appeal reference.
- Exact learner and examination context.
- Independent authorization.
- Documented remedy.
- New immutable attempt identity.
- Explicit link to the original attempt.
- Revalidation of current rights, entitlement and eligibility.

A replacement authorization may restore one consumed attempt allowance without deleting or decrementing the historical attempt record.

Do not:

- Backdate an examination.
- Alter submitted answers.
- Fabricate results.
- Extend expired access automatically.
- Resume a frozen attempt through unauthorized state changes.

# **Section 6. Privacy, legal and public claims**

## **Q58. LEG-02: Retention periods**

**Decision: Adopt the following proposed retention schedule as the product and engineering baseline, subject to formal legal approval before production enforcement.**

The previous temporary indefinite-preservation rule must not become a permanent retention policy.

### **Retention matrix**

| Data category                                                     | Proposed retention                                                                                    |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Active identity and learner profile                               | While account remains active and processing is necessary                                              |
| Closed-account profile and preferences                            | Erasure or anonymization within 30 days after approved closure                                        |
| Unactivated pending pilot registration                            | 90 days after last activity                                                                           |
| Expired or revoked invitation tokens                              | Invalidate immediately; remove token material within 24 hours                                         |
| Redacted invitation history                                       | 1 year                                                                                                |
| Institution membership history                                    | Membership lifetime plus 2 years                                                                      |
| Institution registration applications                             | 1 year after final decision                                                                           |
| Personal learning attempts and goals                              | While active account requires them; apply account-closure policy afterward                            |
| Institutional assignment and participation records                | 2 years after assignment closure or applicable approved contract term                                 |
| Personal examination attempts and results                         | While account remains active; apply closure policy afterward                                          |
| Institutional examination records                                 | 2 years after assignment/examination closure, unless a valid approved requirement specifies otherwise |
| Personal question banks and draft examinations                    | While retained by the learner; deletion and account closure apply                                     |
| Course completion records                                         | While active account requires them; approved exceptions at closure only                               |
| External self-reported claims                                     | Until learner deletes claim or closes account                                                         |
| Closed institutional enquiries                                    | 180 days after closure                                                                                |
| Consent and policy-acceptance history                             | 3 years after withdrawal/account closure, where justified                                             |
| Closed Trust & Safety cases                                       | 3 years after closure                                                                                 |
| Ordinary application diagnostic logs                              | 30 days                                                                                               |
| Required security and access logs                                 | 365 days                                                                                              |
| Staff governance, critical audit records, checkpoints and anchors | 3 years, subject to legal review                                                                      |
| Operational incident and release records                          | 2 years                                                                                               |
| In-app notifications                                              | 90 days                                                                                               |
| Failed-job diagnostic records                                     | 90 days; retain separately required audit information                                                 |
| Daily backups                                                     | 30 days                                                                                               |
| Weekly backups                                                    | 90 days                                                                                               |
| Failed temporary jobs and abuse-control records                   | Remove when their approved purpose and TTL expire                                                     |
| Learner recordings and transcripts                                | Not collected                                                                                         |

### **Retention safeguards**

- Legal holds override ordinary deletion only for specifically identified relevant records.
- A legal hold must have an owner, reason, scope, effective date and review date.
- Review active legal holds every 90 days.
- Do not keep unrelated personal data because one record is subject to a hold.
- Do not delete append-only audit-chain entries in a way that invalidates integrity verification.
- Design future audit retention using verifiable archive/checkpoint boundaries.
- Deletion and anonymization must be idempotent.
- Data restored from backups must be reconciled with prior approved deletion requests before normal access resumes.
- No automatic destructive production retention job may run until the policy is formally approved.

### **Indian legal considerations**

CERT-In's April 2022 directions include a 180-day security-log retention requirement in India for covered entities.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.cert-in.org.in\&sz=32)

cert-in.org.in



India's notified DPDP Rules also include a one-year retention requirement for certain security-related logs and data when those provisions apply.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.meity.gov.in\&sz=32)

meity.gov.in



The DPDP provisions have phased commencement dates under the November 2025 notification.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.meity.gov.in\&sz=32)

meity.gov.in



Therefore, the recommended 365-day security-log retention baseline is deliberately conservative. It is not a legal conclusion that every data category must be retained for that period.

**Formal approval owner:** Ricoz's designated legal/privacy representative.

## **Q59. User data rights**

**Decision: Implement an operational data-rights request workflow.**

Support:

- Access to one's own personal information.
- Correction of editable personal information.
- Request for access to additional personal data.
- Export of the individual's permitted personal data.
- Consent withdrawal.
- Account closure.
- Erasure requests.
- Grievance submission.
- Recording an applicable lawful retention exception.

The DPDP Act includes correction, erasure and grievance-redress provisions, subject to its commencement and applicable requirements.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.meity.gov.in\&sz=32)

meity.gov.in



### **Proposed workflow**

1. User submits a request.
2. Verify the user's identity through authenticated, fresh reauthentication or a controlled recovery process.
3. Classify the request.
4. Create a private operational case.
5. Review records and applicable exceptions.
6. Execute the authorized correction, export or deletion.
7. Record the outcome and inform the requester.

### **Internal service targets**

| Operation                        | Proposed target                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| Acknowledge request              | 2 business days                                                                     |
| Verify identity                  | 5 business days                                                                     |
| Complete standard request        | 30 calendar days                                                                    |
| Exceptional complex request      | Up to 60 calendar days, only where legally permitted and explained to the requester |
| Invalidate closed-account access | Immediately following authorized closure                                            |
| Execute approved deletion        | Within the approved fulfilment period                                               |

Where a legal deadline is stricter, follow the legal deadline.

### **Personal-data export versus report export**

Personal data rights must be treated separately from administrative report exports.

Approve controlled personal exports in structured JSON and human-readable CSV where appropriate.

Exports must:

- Contain only the requesting person's authorized data.
- Exclude other learners' records.
- Exclude protected answer keys.
- Exclude confidential third-party case information.
- Exclude authentication secrets and internal security-sensitive details.
- Revalidate identity and active authorization before delivery.
- Use a single-use or authenticated download mechanism with a maximum availability window of 24 hours.
- Preserve an audit of preparation and delivery.

Do not introduce unrestricted staff bulk exports.

If additional private storage is needed for generated export packages, obtain the appropriate storage authorization first. Until then, support authorized generation through bounded authenticated operations.

### **Ownership**

SS may triage assigned privacy requests.

PA or designated privacy operator may process them within approved capabilities.

Destructive erasure, exceptional disclosures and retention overrides require independent approval and applicable legal review.

Suggested route: `/learn/settings/privacy`.

## **Q60. Optional processing and consent**

**Decision: Keep unnecessary optional processing disabled.**

| Processing purpose                                             | Release 1 decision                     |
| -------------------------------------------------------------- | -------------------------------------- |
| Essential authentication and security                          | Supported under approved lawful policy |
| Learning activity storage                                      | Supported                              |
| Personal learning preferences                                  | Supported                              |
| Institution assignment and permitted reporting                 | Supported                              |
| Essential transactional notifications                          | Supported when channel approved        |
| Optional product analytics involving identifiable learner data | Disabled initially                     |
| Advertising tracking                                           | Disabled                               |
| Marketing profiling                                            | Disabled                               |
| AI processing                                                  | Disabled                               |
| Voice recordings                                               | Disabled                               |
| Model training using learner data                              | Prohibited                             |

Do not describe a required operational processing purpose as optional consent if the service cannot operate without it.

The company/legal team must approve the applicable lawful basis and notices.

For any genuinely optional consent introduced later:

- Identify the purpose and exact data categories.
- Version the notice.
- Record affirmative consent.
- Permit withdrawal.
- Stop future optional processing after withdrawal.
- Apply the approved retention and deletion policy to existing data.

No preselected optional consent boxes.

## **Q61. LEG-03: Minimum age**

**Decision: Release 1 is restricted to adults aged 18 and above.**

Apply this to:

- Personal learners.
- Institution-sponsored learners.
- Institutional representatives.
- Staff.

India's DPDP Act defines a child as a person below the age of 18.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.meity.gov.in\&sz=32)

meity.gov.in



Requirements:

- Explicit 18+ eligibility confirmation before granting platform access.
- Institution representatives must confirm invited learner eligibility.
- Do not collect government identification documents or full birth dates by default.
- Store confirmation status and applicable policy version.
- Prevent underage users from receiving active learner access.
- Provide an appropriate support route for incorrect eligibility information.

Parental consent and minor-oriented learning functionality remain excluded.

The legal/privacy owner must verify whether self-declaration is sufficient for the intended pilot population before live registration is enabled.

## **Q62. LEG-04 and SPEC-23: Credential wording**

**Decision: Approve neutral product wording for display-only course-completion records.**

### **Recommended learner-facing title**

**VocaClin Course Completion Record**

### **Recommended description**

> This record confirms that the learner completed the required learning activities for the indicated VocaClin course version.

### **Mandatory clarification**

> This is a learning completion record only. It does not certify language proficiency, clinical competence, professional registration, employment eligibility or an official examination result.

Assessment result disclaimer:

> This is a VocaClin practice assessment result. It is not an official external examination score or an independently verified proficiency level.

Do not implement:

- Downloadable certificates.
- Official-looking qualification documents.
- Proficiency credentials.
- Public credential verification.
- QR verification.
- Institution-issued credentials.
- Guaranteed employment or licensing claims.

Product wording is approved for implementation; company/legal review remains required before publishing market-specific claims.

## **Q63. LEG-06: Security and privacy incident notifications**

**Decision: Implement an escalation-ready incident-response process with the following internal targets.**

| Event                                          | Internal response target    |
| ---------------------------------------------- | --------------------------- |
| Critical security incident detected            | Immediate incident creation |
| Notify designated technical/security lead      | Within 15 minutes           |
| Notify PO and designated legal/privacy contact | Within 30 minutes           |
| Initial containment assessment                 | Within 1 hour               |
| Establish affected systems and data            | As soon as available        |
| Initial independent review                     | Within 24 hours             |
| Post-incident review                           | Within 5 business days      |

### **Regulatory handling**

CERT-In's directions require covered entities to report specified cybersecurity incidents within six hours of noticing them or being informed of them.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.cert-in.org.in\&sz=32)

cert-in.org.in



The notified DPDP Rules provide for affected-person and Board notification without delay, with additional detailed information to the Board within 72 hours where the applicable provisions are in force.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.meity.gov.in\&sz=32)

meity.gov.in



Therefore:

- Design for the stricter applicable deadline.
- Do not wait until a complete investigation is finished before an initial time-sensitive notification is considered.
- Record incident awareness time.
- Preserve relevant evidence.
- Avoid unnecessary disclosure.
- Maintain designated contact details.
- Record notification decisions and delivery evidence.

Actual reportability and regulatory communications must be determined by the company's authorized security/legal representative.

Do not automate regulatory submissions without human authorization.

## **Q64. SPEC-12: Commercial name and public identity**

**Decision: VocaClin is the selected product name.**

| Item                          | Decision                                                         |
| ----------------------------- | ---------------------------------------------------------------- |
| Brand name                    | VocaClin                                                         |
| Primary production domain     | `vocaclin.cv`                                                    |
| Alternate domain entry        | `www.vocaclin.cv`, redirect to canonical domain where configured |
| Technology contact            | `it@vocaclin.cv`, subject to verified operational use            |
| Intended support contact      | `care@vocaclin.cv`, subject to mailbox verification              |
| Intended transactional sender | `notifications@vocaclin.cv` (superseded by the approved care mailbox), subject to sender configuration     |
| Trademark clearance           | Required from company/legal authority                            |
| Privacy notice                | Required before real-user pilot                                  |
| Terms of use                  | Required before real-user pilot                                  |

The domain is already selected and configured in the existing project context.

Do not infer trademark clearance from domain availability.

### **Permitted marketing direction**

VocaClin may describe itself as a healthcare-language learning and practice-assessment platform.

It must not claim:

- Official clinical accreditation.
- Government endorsement.
- Guaranteed examination results.
- Guaranteed employment.
- Verified institutional accreditation.
- Legally recognized qualifications without formal authorization.

Draft policies and notices may be prepared for review, but must not be represented as legally approved documents until the responsible authority confirms them.

# **Section 7. Platform Operations and cross-experience completion**

## **Q65. SPEC-17 and SPEC-18: Staffing, priorities and operational targets**

**Decision: Retain the seven approved staff roles and permit compatible role combinations within the five-person team constraint.**

Seven roles represent responsibilities, not a requirement for seven separate employees.

### **Proposed five-person staffing model**

| Person   | Potential responsibility                      |
| -------- | --------------------------------------------- |
| Person 1 | Platform Owner and technical oversight        |
| Person 2 | Platform Admin and Operations Analyst         |
| Person 3 | Content & Academic Admin                      |
| Person 4 | Trust & Safety Officer and Support Specialist |
| Person 5 | Independent Auditor                           |

This is a staffing recommendation, not an automatic role assignment.

Actual personnel, academic qualifications and authority must be confirmed.

An independently authorized second PO may be necessary for protected Owner/Admin changes. This must be provisioned through the separately approved bootstrap/governance process, not by allowing the first owner to approve their own elevation requests.

### **Internal response targets**

| Priority | Description                                                                   | Acknowledge     | Target mitigation/resolution |
| -------- | ----------------------------------------------------------------------------- | --------------- | ---------------------------- |
| P0       | Critical security issue, widespread outage or critical data-integrity failure | 15 minutes      | Mitigation within 4 hours    |
| P1       | Serious operational failure affecting essential capabilities                  | 1 hour          | Within 1 business day        |
| P2       | Ordinary operational, support or content issue                                | 1 business day  | Within 5 business days       |
| P3       | Minor defect, non-urgent request or improvement                               | 3 business days | Within 10 business days      |

Proposed normal support coverage:

- Monday to Saturday.
- 9:00 AM–6:00 PM IST.
- P0 and relevant security incidents require designated on-call coverage during active pilot operation.

Do not advertise 24/7 support or enforce automatic punitive staff escalation if staffing has not been formally established.

| Priority | Escalation target                           |
| -------- | ------------------------------------------- |
| P0       | Technical lead and PO immediately           |
| P1       | PO/PA when acknowledgement target is missed |
| P2       | Queue supervisor when overdue               |
| P3       | Next operational review                     |

Formal staffing confirmation remains a launch-readiness requirement.

## **Q66. Missing staff operations**

**Decision: Complete all previously approved operational actions.**

Read-only administrative listings are insufficient where the approved workflow requires an action.

### **Additional staff capability matrix**

Legend:

- **R:** Authorized read.
- **I:** Initiate/request.
- **A:** Independently approve when eligible.
- **E:** Execute through the owning module after authorization.
- **S:** Scope-limited.
- **—:** Not permitted.

| Workflow                         | PO        | PA                           | TSO            | CAA               | SS              | AUD            | OA                  |
| -------------------------------- | --------- | ---------------------------- | -------------- | ----------------- | --------------- | -------------- | ------------------- |
| Account support lookup           | R         | R                            | S              | S                 | S               | —              | Aggregate           |
| Account suspend/restore          | I/A/E     | I/A/E                        | I/E\*          | —                 | —               | Audit          | —                   |
| Session revocation               | E         | E                            | S/E            | —                 | —               | Audit          | —                   |
| Institution registration review  | R/I/A     | R/I/A/E                      | S              | —                 | S               | Audit          | Aggregate           |
| Institution suspend/restore      | I/A/E     | I/A/E                        | I/E\*          | —                 | —               | Audit          | —                   |
| Personal entitlement exceptions  | A         | I/E                          | I\*            | —                 | Support request | Audit          | Aggregate           |
| Platform examination eligibility | A         | I/E                          | —              | I                 | —               | Audit          | Aggregate           |
| Platform content governance      | R/A       | R                            | Case-based I   | I/A/E             | —               | Audit          | Aggregate           |
| Platform examination governance  | R/A       | R, operational authorization | Case-based I   | I/A/E             | —               | Audit          | Aggregate           |
| Credential administration        | R/A       | I/A/E                        | Case-based I   | I/A/E             | S               | Audit          | Aggregate           |
| Enquiry handling                 | Aggregate | Manage                       | —              | —                 | Assigned only   | Audit metadata | Aggregate           |
| Privacy requests                 | A         | I/E                          | S              | —                 | Assigned triage | Audit          | —                   |
| Security incident handling       | I/A/E     | I/E                          | I/E            | —                 | Report          | R/verify       | Operational records |
| Audit verification               | R/E       | R                            | —              | —                 | —               | R/E            | —                   |
| Failed background-job recovery   | E         | E                            | S              | S\*               | —               | Audit          | Bounded operational |
| Deployment record management     | R/A/E     | I/E                          | Incident notes | Read as permitted | —               | R              | Operational records |

\\\* Execution remains subject to the exact owning-module capability, independent approval and previously approved emergency restrictions. Academic job recovery is limited to approved academic work, not generic infrastructure administration.

No individual may request, approve and execute an operation in a manner that defeats two-person control.

### **Implementation requirements**

- Every operation must call the owning module.
- The approval must identify the exact target and operation.
- Revalidate authorization at execution.
- Prevent duplicate or conflicting execution.
- Record the actual outcome.
- Ensure consequential writes and required audit records have appropriate atomic guarantees.
- Do not allow generic database editing through the admin panel.

## **Q67. Learner and institution Trust & Safety routes**

**Decision: Add complete authenticated report and appeal entry points.**

### **Learner routes**

| Route                        | Purpose                                    |
| ---------------------------- | ------------------------------------------ |
| `/learn/support`             | Support and safety overview                |
| `/learn/support/reports`     | User's own report history                  |
| `/learn/support/reports/new` | Submit a report                            |
| `/learn/support/appeals`     | Eligible enforcement decisions and appeals |

### **Institution routes**

| Route                              | Purpose                                 |
| ---------------------------------- | --------------------------------------- |
| `/institution/support`             | Institution support and safety overview |
| `/institution/support/reports`     | Authorized institution report history   |
| `/institution/support/reports/new` | Submit institution-context report       |
| `/institution/support/appeals`     | Institution enforcement appeals         |

Individual authenticated learners may report incidents relating to their own experiences.

Institution Owner/Admin may appeal an enforcement decision affecting the institution.

Other institution members may submit appropriate reports but must not automatically gain authority to represent the institution in an appeal.

### **Suspended accounts**

Provide a narrowly restricted appeal-only entry point, such as `/account/appeals`, when identity verification remains possible.

This route must not grant access to normal protected learner, institutional or staff functionality.

Alternatively, support an identity-verified staff-recorded appeal when digital account access is unavailable.

Preserve the previously approved 14-day appeal window.

## **Q68. Staff-access transparency**

**Decision: Defer the full learner-facing staff-access transparency log.**

Continue to maintain internal access records containing:

- Staff actor.
- Authorized target.
- Category.
- Purpose.
- Date and time.
- Approval reference.
- Scope.
- Duration.
- Actual exercised access.
- Revocation or expiration.

Learners may submit a legitimate personal-data access request under Q59.

Mandatory privacy or incident notifications must not be deferred merely because the comprehensive learner-facing transparency workspace is excluded.

## **Q69. Manual jobs and operational recovery**

**Decision: Approve purpose-specific operational recovery capabilities.**

| Operation                                   | Authorized initiators                             |
| ------------------------------------------- | ------------------------------------------------- |
| Run assignment reminder evaluation          | PA/OA with explicit scoped capability             |
| Run privileged-access reminder evaluation   | PO/PA                                             |
| Run examination deadline recovery           | PO/PA or designated technical operator            |
| Retry approved learning evidence job        | PA or appropriately authorized CAA                |
| Retry approved credential issuance recovery | PA or appropriately authorized CAA                |
| Generate audit checkpoint                   | PO/AUD with explicit capability                   |
| Verify audit chain                          | PO/AUD                                            |
| Open recurring access-review task           | PO/PA                                             |
| Retry transactional email                   | PA or designated operational delivery operator    |
| Run authorized retention processing         | PA/privacy operator following policy and approval |
| Inspect dead-letter operational metadata    | PA/OA within authorized scope                     |
| Verify corrective recovery outcome          | Independent auditor or authorized reviewer        |

Manual execution must require:

- Explicit operation selection.
- Bounded target scope.
- Server-side authorization.
- Fresh authentication where sensitive.
- Idempotency.
- Audit recording.
- Appropriate concurrency safeguards.

Do not provide a generic button that runs arbitrary shell commands, database queries or background functions.

If no eligible operator is available, create an operational escalation item and retain the failed work without bypassing authorization.

## **Q70. SPEC-20: Zoho CPaaS transactional email**

**Decision: Implement Zoho CPaaS as the Release 1 transactional email provider.**

The existing provider abstraction should remain replaceable.

Zoho CPaaS supports REST email delivery at the documented `/v1.1/email` operation using an agent-specific API key.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.zoho.com\&sz=32)

zoho.com



Use the base URL and data-center configuration confirmed in the actual Zoho CPaaS Agent.

### **Configuration**

Recommended application environment variables:

| Variable                 | Purpose                            |
| ------------------------ | ---------------------------------- |
| `EMAIL_PROVIDER`         | `disabled` or `zoho-cpaas`         |
| `ZOHO_CPAAS_BASE_URL`    | Approved regional endpoint         |
| `ZOHO_CPAAS_API_KEY`     | Server-only sending credential     |
| `EMAIL_FROM_ADDRESS`     | Authorized sender                  |
| `EMAIL_FROM_NAME`        | VocaClin                           |
| `EMAIL_REPLY_TO_ADDRESS` | Verified monitored support address |
| `EMAIL_DELIVERY_ENABLED` | Explicit live-delivery switch      |

Recommended sender: `notifications@vocaclin.cv` (superseded by the approved care mailbox).

Recommended monitored reply address: `care@vocaclin.cv`.

Do not represent either address as operational until verified.

The existing `it@vocaclin.cv` account must not become an unrestricted application sender merely because it was used for a previous test email.

### **Delivery limits**

| Limit                                        | Initial pilot value                     |
| -------------------------------------------- | --------------------------------------- |
| Global application transactional email limit | 200 per day                             |
| Maximum recipient notice limit               | 10 per hour                             |
| Standard delivery timeout                    | 15 seconds                              |
| Maximum delivery attempts                    | 5 total for eligible transient failures |
| Maximum recipients per request               | 1                                       |
| Marketing emails                             | 0                                       |

Security communications and legally required notices must have a separately controlled priority/manual fallback rather than being silently discarded by an ordinary notification limit.

### **Delivery-state requirements**

Distinguish:

- Pending.
- Accepted by provider.
- Delivered, where verified by supported provider events.
- Failed.
- Suppressed.
- Disabled.
- Outcome uncertain.

Do not interpret every provider success response as proof of delivery.

If the provider times out after possibly accepting a message, reconcile the outcome before sending again where supported.

Zoho CPaaS explicitly restricts its email service to transactional rather than bulk promotional communication.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.zoho.com\&sz=32)

Zoho CPaaS



**Provider implementation is approved. Live sending remains disabled until the sender, recipient handling, available credits, credentials and company authorization have been verified.**

## **Q71. Notification and navigation gaps**

**Decision: Complete all remaining approved Phase 14B integration behavior using the following rules.**

### **A. Material assignment changes**

Trigger an update notification when an already published assignment changes materially, including:

- Deadline.
- Availability or withdrawal.
- Exact assigned resource.
- Required participation instructions.
- Target membership/cohort scope.
- Other requirements that materially affect participation.

Do not notify learners for:

- Internal staff notes.
- Non-user-visible metadata.
- Repeated saves with no effective change.
- Background reconciliation with no changed requirements.

The owning module must enforce existing restrictions on whether a published resource can be changed. Where replacement rather than mutation is required, preserve that rule.

### **B. Invitation recipient binding**

Institution and staff invitations must be:

- Intended for a verified recipient email.
- Bound to the approved intended identity.
- Single-use.
- Revocable.
- Time-limited.
- Audited.

Invitation possession alone does not prove identity.

Do not send invitation notifications to legacy records without verified recipient binding.

### **C. Notification recipients**

| Event                             | Recipient                                                   |
| --------------------------------- | ----------------------------------------------------------- |
| Assignment published              | Currently eligible targeted learners                        |
| Assignment materially updated     | Affected eligible learners                                  |
| Assignment withdrawn              | Affected learners                                           |
| Approval requested                | Eligible independent approvers                              |
| Approval decided                  | Requester and other specifically affected authorized actors |
| Case assigned                     | Assigned investigator                                       |
| Queue handoff                     | New assignee                                                |
| Unassigned shared queue task      | Authorized responsible queue members, with deduplication    |
| Privileged access expiring        | Named grant recipient                                       |
| Emergency access invoked          | Named recipient and eligible oversight reviewers            |
| Appeal decided                    | Verified affected party                                     |
| Institution registration decision | Verified representative                                     |
| Enquiry received                  | Enquiry submitter, where email is authorized                |

Do not broadcast sensitive operational notifications to every staff member.

### **D. Reminder lead times**

Preserve the previously approved values.

| Reminder                     | Lead time |
| ---------------------------- | --------- |
| Assignment deadline          | 24 hours  |
| Privileged-access expiration | 1 hour    |

No retroactive reminders for grants or assignments created inside their reminder window. Clearly communicate actual expiration or deadline on creation.

### **E. Failure recovery**

Use durable notification/outbox records.

- Do not roll back an otherwise successful business operation merely because a non-critical notification delivery failed.
- Do not lose the notification permanently after a transient failure.
- Deduplicate by logical event, recipient and relevant version/deadline.
- Retain recoverable failure state.
- Revalidate recipient eligibility before delivery.
- Suppress stale reminders after their deadline.

### **F. Polling**

| Screen                   | Refresh                |
| ------------------------ | ---------------------- |
| Unread notification menu | 60 seconds             |
| Approval queue           | 30 seconds when active |
| Operational queue        | 30 seconds when active |
| Enquiry queue            | 60 seconds when active |

Refresh on focus and after successful relevant operations. Pause unnecessary background polling while hidden.

Polling must not reset authentication inactivity limits.

### **G. Learner-only discovery**

Authenticated learners may discover:

- Publicly discoverable resources.
- Published resources explicitly discoverable to their authorized learner category.

Do not expose institution-private resources through public discovery.

Personal and institutional resource management remain within their respective experiences.

### **H. Remembered experiences**

Resume the last valid experience and institution when the relevant authority remains active.

Fallback behavior:

- Invalid staff experience: personal experience or appropriate reauthentication.
- Invalid institution selection: institution selector.
- No active institution memberships: personal experience.
- Unknown route or inaccessible resource: authorized workspace overview.

Do not restore an arbitrary last visited privileged URL without revalidation.

## **Q72. Final Release 1 exclusions**

**Decision: Confirm the exclusions without introducing further speculative functionality.**

| Feature                                      | Release 1 status |
| -------------------------------------------- | ---------------- |
| Public contributor applications and profiles | Excluded         |
| Contributor marketplace                      | Excluded         |
| Public content submission and sharing        | Excluded         |
| Public personal question-bank publishing     | Excluded         |
| AI-assisted marking                          | Excluded         |
| AI tutoring and generation                   | Excluded         |
| External learner-data AI processing          | Excluded         |
| Adaptive assessment                          | Excluded         |
| Formal placement                             | Excluded         |
| Manual subjective evaluation                 | Excluded         |
| Language-proficiency credentials             | Excluded         |
| Institution-issued credentials               | Excluded         |
| Public credential verification               | Excluded         |
| Institution-created full courses             | Excluded         |
| Paid subscriptions and checkout              | Excluded         |
| Bulk report exports                          | Excluded         |
| Advanced analytics                           | Excluded         |
| User recordings and transcription            | Excluded         |
| Private media infrastructure                 | Deferred         |
| Formal institution verification uploads      | Deferred         |
| German and French learning delivery          | Deferred         |
| German and French interface localization     | Deferred         |
| Real-time WebSocket infrastructure           | Excluded         |
| Public institution directory                 | Excluded         |

The approved personal-data rights export is not a bulk reporting feature and remains permitted within Q59.

# **Section 8. Final acceptance and verification**

## **Q73. Accessibility, success targets, testing, setup and sign-off**

### **Q73a. SPEC-16: Accessibility**

**Decision: Target WCAG 2.2 Level AA for approved Release 1 functionality.**

WCAG 2.2 is a W3C recommendation covering accessibility requirements applicable across web interfaces and devices.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.w3.org\&sz=32)

w3.org



| Requirement                       | Minimum target                                 |
| --------------------------------- | ---------------------------------------------- |
| Standard text contrast            | 4.5:1                                          |
| Large text contrast               | 3:1                                            |
| Relevant non-text UI contrast     | 3:1                                            |
| Keyboard navigation               | All essential operations                       |
| Minimum pointer-target size       | 24 × 24 CSS pixels, subject to WCAG exceptions |
| Preferred mobile touch target     | 44 × 44 CSS pixels                             |
| Text zoom                         | 200% without loss of required functionality    |
| Responsive reflow                 | 320 CSS pixels where applicable                |
| Focus visibility                  | Mandatory                                      |
| Screen-reader labels              | Mandatory                                      |
| Accessible form errors            | Mandatory                                      |
| Status announcements              | Where meaningful and necessary                 |
| Reduced-motion support            | Required for relevant animations               |
| Colour-only communication         | Prohibited                                     |
| Audio-only essential instructions | Prohibited                                     |

Do not declare formal WCAG compliance solely because an automated scanner passes.

Include manual keyboard, screen-reader, focus-order and examination player checks.

### **Supported browsers and devices**

| Browser/platform | Support target                      |
| ---------------- | ----------------------------------- |
| Chrome desktop   | Latest two stable major versions    |
| Edge desktop     | Latest two stable major versions    |
| Firefox desktop  | Latest two stable major versions    |
| Safari macOS     | Latest two supported major versions |
| Android Chrome   | Current supported version           |
| iOS Safari       | Current supported version           |

At minimum, verify Chromium, Firefox and WebKit browser engines with Playwright.

Manual testing on actual representative Android and iOS devices should supplement simulated viewports before production release.

### **Required viewport checks**

- 320 × 568.
- 375 × 667.
- 390 × 844.
- 768 × 1024.
- 1024 × 768.
- 1280 × 720.
- 1440 × 900.

Do not treat a desktop screenshot as mobile acceptance evidence.

### **Q73b. SPEC-11: Release 1 pilot success targets**

**Decision: Conduct a 30-day controlled pilot using the following initial targets.**

| Metric                                                          | Target                                     |
| --------------------------------------------------------------- | ------------------------------------------ |
| Participating institutions                                      | At least 1, up to 2                        |
| Activated learners                                              | At least 30, up to 100                     |
| Invited learners progressing to activation                      | At least 70%                               |
| Activated learners completing their first learning activity     | At least 80%                               |
| Activated learners completing at least one practice examination | At least 50%                               |
| Activated learners returning within 7 days                      | At least 40%                               |
| Platform availability                                           | At least 99.5% during measurement period   |
| Successfully completed valid examination submission operations  | At least 99.5%                             |
| Defined core-journey task completion in usability testing       | At least 90%                               |
| Participant satisfaction                                        | At least 4/5 among at least 20 respondents |
| Confirmed critical data-isolation incident                      | 0                                          |
| Confirmed unauthorized examination answer-key disclosure        | 0                                          |
| Unresolved critical/high security or integrity findings         | 0                                          |

The numerical business targets are proposed pilot goals, not sourced industry averages.

Report the numerator and denominator for every percentage. If the sample is too small, mark the result as inconclusive.

Measure learning participation, not unvalidated language improvement.

Do not introduce precise personal behavioral tracking, advertising identifiers or public learner rankings.

Evaluation owners:

- Product owner.
- Technical lead.
- Assigned operations analyst.
- Qualified academic reviewer where learning-content evaluation is involved.

### **Q73c. Isolated authenticated testing**

**Decision: Prepare all required identities and complete authenticated E2E verification before live pilot release.**

Use an isolated Clerk development/test instance, isolated MongoDB database and synthetic data.

Clerk provides official Playwright testing support and development-instance testing tokens. These facilitate automation but do not replace testing actual staff MFA and sensitive reverification requirements.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://clerk.com\&sz=32)

Clerk Docs



### **Required test identities**

| Identity or scenario                          | Required                 |
| --------------------------------------------- | ------------------------ |
| Ordinary personal learner                     | Yes                      |
| Learner without entitlement                   | Yes                      |
| Learner with expired entitlement              | Yes                      |
| Multi-institution learner                     | Yes                      |
| Suspended learner                             | Yes                      |
| Institution Owner                             | Yes                      |
| Institution Admin                             | Yes                      |
| Institution Coordinator                       | Yes                      |
| Institution Teacher                           | Yes                      |
| Institution Evaluator                         | Yes, denial verification |
| Institution Learner                           | Yes                      |
| Platform Owner                                | Yes                      |
| Platform Admin                                | Yes                      |
| Trust & Safety Officer                        | Yes                      |
| Content & Academic Admin                      | Yes                      |
| Support Specialist assigned to a case/enquiry | Yes                      |
| Unassigned Support Specialist                 | Yes                      |
| Auditor                                       | Yes                      |
| Operations Analyst                            | Yes                      |
| Independent approver                          | Yes                      |
| Conflicted approver                           | Yes, denial verification |
| Staff member without qualifying MFA           | Yes                      |
| Staff member requiring fresh reauthentication | Yes                      |
| Suspended/offboarded staff member             | Yes                      |

Test identities may exercise multiple isolated scenarios where doing so does not compromise the independence required by a test.

Actual staff approval and MFA scenarios must use separately identifiable test actors.

Do not use a production account as the easier testing alternative.

No real learner records are permitted in automated test fixtures.

Credentials must be supplied securely and stored outside committed source.

### **Q73d. Operational setup and custody**

**Decision: Require a formal launch-configuration checklist.**

| Configuration                         | Responsible authority                                                 |
| ------------------------------------- | --------------------------------------------------------------------- |
| Clerk production setup                | Technical lead with company/security approval                         |
| First Platform Owner bootstrap        | Authorized technical operator under approved initialization procedure |
| Additional protected staff enrollment | Independent governance approval                                       |
| Ed25519 signing-key provisioning      | Designated technical/security operator                                |
| Key custody and rotation              | Designated security owner                                             |
| Private Blob anchor configuration     | Authorized technical operator                                         |
| Database backup and restore           | Authorized technical/database operator                                |
| Production worker configuration       | Authorized technical operator                                         |
| Zoho CPaaS production sender          | Technology/email administrator                                        |
| Retention and privacy notices         | Legal/privacy owner                                                   |
| Academic catalogue publication        | Qualified academic reviewers and independent governance approver      |
| Production launch                     | Product owner and company-authorized approvers                        |

Recommended signing-key rotation target: every 12 months, or immediately when compromise is suspected.

Retain historical public verification keys for approved audit verification.

Never commit private signing keys, database credentials, Clerk secrets, email keys or production worker credentials.

### **Q73e. Acceptance sign-off**

**Decision: Maintain an acceptance register covering all 29 requirements.**

Each acceptance record must contain:

- Acceptance ID.
- Applicable approved scope.
- Owning module.
- Actual implementation routes/files.
- Automated test references.
- Manual verification evidence where appropriate.
- Test environment.
- Verification date.
- Result.
- Outstanding limitations.
- Required deciding authority.

### **Acceptance responsibility matrix**

| Acceptance IDs | Primary verification owner                                              |
| -------------- | ----------------------------------------------------------------------- |
| ACC-001–004    | Technical and academic reviewers                                        |
| ACC-005–007    | Technical reviewer and institutional stakeholder                        |
| ACC-008–009    | Academic/editorial reviewer and governance approver                     |
| ACC-010–013    | Technical and product owner; privacy reviewer for applicable processing |
| ACC-014–019    | Security reviewer and Platform Operations owner                         |
| ACC-020–021    | Independent Auditor and security reviewer                               |
| ACC-022–023    | Trust & Safety and operational reviewers                                |
| ACC-024        | Operations Analyst and privacy reviewer                                 |
| ACC-025–027    | Technical lead, operations owner and independent reviewer               |
| ACC-028–029    | Product owner and security/academic/legal reviewer as applicable        |

The product owner provides final product acceptance.

Company, security, legal and academic approvals remain separate responsibilities.

A missing approval or an unexecuted mandatory test must not be recorded as passed.

# **Part 3. Additional decisions identified through independent codebase analysis**

Codex's 73 questions are comprehensive, but several implementation and security issues need more explicit decisions.

The following requirements are also approved for Phase 15.

# **Section 9. Examination and application resource limits**

## **Q74. Examination configuration limits**

The current examination schemas permit some theoretically enormous configurations. These are not reasonable production limits, even if a separate serialized-payload size check exists.

**Decision: Establish practical server-enforced examination limits.**

| Configuration                  | Minimum                   | Maximum                                   | Default                         |
| ------------------------------ | ------------------------- | ----------------------------------------- | ------------------------------- |
| Questions per examination      | 1                         | 200                                       | Author-defined                  |
| Sections per examination       | 1                         | 20                                        | 1                               |
| Groups per section             | 1                         | 20                                        | 1                               |
| Timed examination duration     | 1 minute                  | 240 minutes                               | 30 minutes                      |
| Explicit finite attempt limit  | 1                         | 100                                       | Unlimited for personal practice |
| Options per choice question    | 2                         | 10                                        | Author-defined                  |
| Matching pairs                 | 2                         | 20                                        | Author-defined                  |
| Ordering items                 | 2                         | 20                                        | Author-defined                  |
| Fill-in-the-blank fields       | 1                         | 20                                        | Author-defined                  |
| Short-answer response          | 1 character when required | 2,000 characters                          | —                               |
| Extended written response      | 1 character when required | 10,000 characters                         | —                               |
| Examination title              | 1 character               | 160 characters                            | —                               |
| Examination instructions       | Optional                  | 5,000 characters                          | —                               |
| Shared passage/case material   | Optional                  | 20,000 characters                         | —                               |
| Serialized examination payload | —                         | Preserve existing validated 2 MB boundary | —                               |

Untimed examinations remain supported.

Blank responses are permitted only according to the examination's approved submission policy.

### **Additional requirements**

- The maximum of 200 questions applies to the entire examination, not separately to every group.
- Validate all nested limits on the server.
- Prevent bypass through direct Server Actions or crafted requests.
- Preserve historical examination versions that exceed newly introduced limits.
- Do not rewrite historical attempts.
- Require new or materially revised examination versions to satisfy the current limits.

## **Q75. Personal resource capacity**

**Decision: Introduce generous but bounded personal authoring limits for the free pilot.**

| Resource                                                           | Limit per learner |
| ------------------------------------------------------------------ | ----------------- |
| Active learning goals                                              | 20                |
| Personal question banks                                            | 25                |
| Active questions across personal banks                             | 2,500             |
| Personal examination definitions                                   | 50                |
| Active personal examination attempts across different examinations | 5                 |
| Active attempt per examination/access context                      | 1                 |

The existing rule of one active attempt for each learner, examination and access context remains unchanged.

Archived or retired records must not be destroyed to enforce a limit.

Display understandable capacity errors and allow the learner to retire or archive eligible resources.

These are operational resource limits, not paid subscription restrictions.

## **Q76. Institution resource capacity**

**Decision: Approve the following pilot defaults.**

| Resource                                  | Maximum per institution |
| ----------------------------------------- | ----------------------- |
| Active cohorts                            | 20                      |
| Learners per cohort                       | 50                      |
| Institution question banks                | 50                      |
| Active questions across institution banks | 5,000                   |
| Institution examination definitions       | 100                     |
| Simultaneously published assignments      | 50                      |
| Pending membership invitations            | 25                      |

Enforce these limits atomically where concurrent creation could exceed capacity.

Historical versions and completed examinations must remain preserved.

Allow authorized capacity increases through the commercial governance process rather than hardcoding different limits throughout unrelated modules.

## **Q77. Rate limiting and anti-abuse**

**Decision: Preserve existing approved examination limits and extend protection to other high-risk entry points.**

The repository currently defines an authenticated examination start/resume limit of 30 per minute and an authoring-write limit of 60 per minute.

Retain those values.

| Operation                             | Proposed limit | Scope                            |
| ------------------------------------- | -------------- | -------------------------------- |
| Examination start/resume              | 30/minute      | Authenticated learner            |
| Question/examination authoring writes | 60/minute      | Authenticated actor              |
| Public search                         | 60/minute      | Trusted client IP                |
| Authenticated search                  | 120/minute     | Authenticated actor              |
| Institutional enquiry                 | 5/hour         | Normalized email                 |
| Institutional enquiry                 | 10/hour        | Trusted client IP                |
| Institution registration submission   | 3/day          | Authenticated representative     |
| Institution invitations               | 20/hour        | Institution and initiating actor |
| Staff invitations                     | 10/hour        | Authorized staff actor           |
| Safety reports                        | 5/hour         | Authenticated reporter           |
| Privacy requests                      | 5/day          | Authenticated requester          |
| Privileged access requests            | 10/hour        | Staff actor                      |
| Approval decision attempts            | 30/minute      | Staff actor                      |
| Ordinary operational writes           | 60/minute      | Staff actor                      |

These are initial VocaClin limits. Review their effectiveness using pilot operational evidence.

Use trusted platform-provided request information where IP throttling is required. Do not blindly trust arbitrary client-supplied forwarding headers.

Combine identity and IP-based protection where appropriate, but do not make an IP address the sole authority for security-sensitive operations.

### **Examination integrity exception**

Autosave and final submission must not share an ordinary authoring/start rate-limit bucket.

Apply separate request coalescing and sensible infrastructure resource protection without causing an authorized learner to lose their examination because of an unrelated throttle.

Return an appropriate retry interval when an ordinary operation is rate-limited.

Rate limiting does not replace authentication, authorization or validation.

# **Section 10. Privileged learner-data access security corrections**

## **Q78. Exact target scope**

**Decision: Correct the privileged-access model so every grant identifies the actual data subject or protected resource being accessed.**

### **Identified gap**

The current privileged-access model includes:

- Staff recipient.
- Data category.
- Case ID.
- Reason.
- Expiration.

However, it does not sufficiently identify the particular learner or protected resource that the staff recipient is authorized to inspect.

In `manage-privileged-access.ts`, the approval target is currently derived from the staff recipient ID. This does not establish which learner's data may be accessed.

The current authorization operation also receives the grant ID, actor, category and operation without an explicit target learner/resource argument.

### **Required correction**

Each privileged-access request and grant must contain:

| Scope field         | Requirement                                                    |
| ------------------- | -------------------------------------------------------------- |
| Grant recipient     | Exact authorized staff identity                                |
| Target learner      | Exact internal learner identity when applicable                |
| Institution context | Exact institution ID when applicable                           |
| Case                | Exact legitimate investigation/support case                    |
| Category            | Approved category B–E                                          |
| Operation           | View only                                                      |
| Resource scope      | Specific resource ID or explicitly bounded resource collection |
| Reason              | Mandatory                                                      |
| Effective start     | Server-authoritative                                           |
| Expiration          | Server-authoritative                                           |
| Approval reference  | Exact independent approval                                     |

Category A is accessed through aggregate reporting permissions. It does not need an individual privileged-data grant with unlimited subject scope.

Category F remains prohibited.

SS may request Category B–E access only with a legitimate documented assigned support-case context and applicable role authorization; assignment itself does not grant protected access.

### **Every read must verify**

1. Current staff identity.
2. Mandatory MFA and required freshness.
3. Current staff status and capabilities.
4. Grant expiration and revocation.
5. Grant recipient identity.
6. Exact target learner.
7. Exact institution context.
8. Requested resource relationship.
9. Case status.
10. Allowed data category and operation.

Legacy grants missing sufficient target information must fail closed.

Do not automatically upgrade historical broad grants into unrestricted access.

## **Q79. Privileged access and emergency grant execution**

**Decision: Connect the approved grant workflow to actual protected data readers.**

The approval screen cannot constitute a completed privileged-access feature unless the owning modules enforce the approved grants when protected data is accessed.

Implement the necessary scoped readers for:

- Relevant account identifiers.
- Learning activity metadata.
- Authorized assessment-response records.
- Results and credential records.
- Relevant case-associated information.

Emergency access must use similarly enforceable structured scope. A free-text reason or scope description alone is insufficient authorization.

Require current eligibility and case independence when approving, executing and reviewing privileged or emergency access.

Do not grant access to examination answer keys, unrelated learner records or entire institution datasets through a case-based grant.

Every successful exercise of privileged access must generate the required audit record.

## **Q80. Approved MFA methods**

**Decision: Verify actual approved-factor assurance, not merely the existence of a second-factor timestamp.**

The observed Clerk adapter uses the `fva` claim to establish whether a second factor has been verified.

That is relevant evidence for freshness, but the current adapter alone does not establish that the actual factor satisfies VocaClin's approved method policy.

Requirements:

- Verify passkey/WebAuthn and TOTP configuration.
- Verify provider-issued authentication assurance.
- Ensure SMS/email-only verification cannot satisfy mandatory staff access.
- Preserve the five-minute sensitive reauthentication policy.
- Do not infer MFA assurance merely from a factor being enrolled.
- Revalidate session and staff authority on protected operations.

If a provider capability cannot prove the required assurance, fail closed for affected staff operations and document the configuration dependency.

Do not create a custom MFA bypass to compensate for provider limitations.

# **Section 11. Audit integrity and approval execution**

## **Q81. Atomic audit requirements**

**Decision: Critical business writes and their required audit records must commit together wherever they share the same database transaction boundary.**

The repository contains administrative actions that call a domain operation and subsequently call `recordAudit`.

Codex must verify whether all affected domain changes already have sufficient transactional audit guarantees.

Where they do not, correct them.

| Operation                         | Required audit behavior                          |
| --------------------------------- | ------------------------------------------------ |
| Staff role changes                | Atomic audit                                     |
| Privileged grant issuance         | Atomic audit                                     |
| High-impact approval execution    | Atomic audit                                     |
| Credential correction/revocation  | Atomic audit                                     |
| Content publication/unpublication | Atomic audit                                     |
| Account suspension/restoration    | Atomic audit within owned persistence            |
| Institution activation/suspension | Atomic audit                                     |
| Examination enforcement           | Atomic audit                                     |
| Retention/deletion execution      | Audited, recoverable execution                   |
| Ordinary low-risk learner save    | Normal operational diagnostics where appropriate |

If an external-provider operation cannot participate in a MongoDB transaction, use a durable authorized operation record and reconcile the outcome.

Never perform a critical write successfully and then merely log that its required audit event failed.

Test failure at every relevant boundary.

## **Q82. Denied-operation audit events**

**Decision: Security denial events must be generated by authoritative security checks.**

The current code includes a staff-facing action named `recordPrivilegedAccessDeniedAction`.

Verify that such an action cannot be used to manufacture misleading security audit evidence or trigger arbitrary review flags.

Requirements:

- Generate denied-access records from the actual protected-operation authorization result.
- Bind the authenticated actor and attempted resource.
- Record server-authoritative timestamps.
- Do not trust client-provided descriptions of security events.
- Rate-limit repeated equivalent denial events without concealing genuine security incidents.
- Remove or redesign any unnecessary standalone denial-recording control.

## **Q83. Audit checkpoint recovery and trusted anchors**

**Decision: Protect against audit-history rollback, not only modification of current records.**

Verification must detect:

- Altered audit records.
- Missing audit records.
- Broken hash-chain links.
- Invalid signatures.
- Missing expected checkpoints.
- Conflicting checkpoint order.
- Restoration of an older database state that conflicts with newer independently retained anchors.

Never automatically regenerate a trusted checkpoint merely to make an altered chain appear valid.

### **Recovery requirements**

- Open an incident.
- Restrict affected critical operations.
- Preserve evidence.
- Perform independent verification.
- Restore service only through an authorized recovery decision.

Keep the existing Ed25519 signing direction.

Do not describe application-enforced tamper evidence as guaranteed immutable WORM storage.

# **Section 12. Durable integration and recovery**

## **Q84. Transactional outbox**

**Decision: Implement durable event handoff for approved asynchronous business operations where the existing write-and-notify approach can lose work.**

This is not approval for a general-purpose event-driven architecture.

Use an outbox only where necessary to establish reliability for:

- Learning evidence ingestion.
- Course completion record issuance.
- Assignment notifications.
- Approval and case notifications.
- Entitlement provisioning and reconciliation.
- Publication follow-up.
- Authorized background recovery.

### **Required states**

| State              | Meaning                           |
| ------------------ | --------------------------------- |
| Pending            | Committed and awaiting processing |
| Processing         | Claimed by a valid worker lease   |
| Completed          | Successfully processed            |
| Retry scheduled    | Transient failure, retry pending  |
| Failed permanently | Bounded retries exhausted         |
| Cancelled          | Operation is no longer eligible   |

Requirements:

- Stable logical event key.
- Owning-module provenance.
- Minimal payload.
- Atomic source write and durable handoff where appropriate.
- Expiring execution lease.
- Duplicate prevention.
- Idempotent consumers.
- Authorized recovery.
- Dead-letter visibility.

Do not introduce a message broker merely to support a few Release 1 asynchronous operations.

## **Q85. Amendment and retry behavior**

**Decision: Business recovery must preserve original history and safely tolerate retries.**

Test:

- Process failure immediately after database commit.
- Worker failure before acknowledging successful execution.
- Duplicate scheduler invocation.
- Concurrent worker claims.
- Partial publication recovery.
- Duplicate invitation acceptance.
- Concurrent last-seat acceptance.
- Duplicate credential issuance.
- Expired entitlement during a retry.
- Changed publication rights during recovery.
- Revoked notification recipient eligibility.

Retries must never bypass current business policies.

# **Section 13. Identity, data protection and account deletion**

## **Q86. Account closure and provider deletion events**

**Decision: Implement consistent identity lifecycle handling across Clerk and VocaClin.**

If a Clerk identity is deleted:

- Immediately prevent unauthorized use of the corresponding internal identity.
- Revoke or restrict affected sessions and memberships.
- Preserve records only where the approved retention policy requires them.
- Create a controlled account-closure reconciliation workflow.
- Do not permanently preserve all personal data simply because the Clerk account is gone.
- Do not silently remove legally or operationally necessary historical records.

Handle repeated and out-of-order webhook events idempotently.

A delayed webhook must not reactivate a previously closed or suspended identity without proper authorization.

Test account creation, update, deletion and recovery events.

## **Q87. Data protection and logging**

**Decision: Adopt OWASP ASVS 5.0 Level 2 as the application-security review target, where applicable.**

OWASP ASVS 5.0 provides a maintained set of application-security verification requirements.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://asvs.owasp.org\&sz=32)

OWASP Application Security Verification Standard



Require:

- Server-side authorization.
- Schema validation.
- Authorization-aware database queries.
- HTTPS in production.
- Appropriate security headers.
- Cross-origin and CSRF protection where applicable.
- Secure session handling.
- Restricted administrative operations.
- Protection against NoSQL injection.
- Protection against unauthorized object references.
- Sensitive response minimization.
- Appropriate cache-control policies.
- Secrets restricted to server-side infrastructure.
- Dependency and security vulnerability review.

Do not log:

- Passwords.
- MFA recovery codes.
- Invitation tokens.
- Session tokens.
- Full examination answer bodies.
- Answer keys.
- Signing keys.
- Provider API credentials.
- Unnecessary personal data.

Do not return raw exception stacks, database objects or provider secrets to end users.

# **Section 14. Final authorization matrix reconciliation**

## **Q88. Institution permission baseline**

**Decision: Preserve the approved Phase 13 institution role matrix.**

Do not replace it with the Platform Operations permission system.

| Capability                          | Owner                               | Admin                               | Coordinator                         | Teacher                             | Evaluator                           | Learner          |
| ----------------------------------- | ----------------------------------- | ----------------------------------- | ----------------------------------- | ----------------------------------- | ----------------------------------- | ---------------- |
| View organization information       | Yes                                 | Yes                                 | Yes                                 | Yes                                 | Yes                                 | Yes              |
| Manage organization settings        | Yes                                 | Yes                                 | No                                  | No                                  | No                                  | No               |
| Request organization closure        | Yes                                 | No                                  | No                                  | No                                  | No                                  | No               |
| View members                        | Yes                                 | Yes                                 | Yes                                 | No                                  | No                                  | No               |
| Invite permitted members            | Yes                                 | Yes                                 | Yes                                 | No                                  | No                                  | No               |
| Manage ordinary member roles        | Yes                                 | Yes                                 | No                                  | No                                  | No                                  | No               |
| Manage privileged institution roles | Protected                           | No                                  | No                                  | No                                  | No                                  | No               |
| View cohorts                        | Yes                                 | Yes                                 | Yes                                 | Yes                                 | No                                  | No               |
| Manage cohorts                      | Yes                                 | Yes                                 | Yes                                 | No                                  | No                                  | No               |
| Create/manage assignments           | Yes                                 | Yes                                 | Yes                                 | Read-only                           | No                                  | No               |
| Create institution question banks   | Yes                                 | Yes                                 | Yes                                 | Read-only                           | No                                  | No               |
| Author institution examinations     | Yes                                 | Yes                                 | Yes                                 | Read-only                           | No                                  | No               |
| Inspect answer keys                 | Authorized authoring scope          | Authorized authoring scope          | Authorized authoring scope          | No by default                       | No                                  | No               |
| View authorized institution reports | Yes                                 | Yes                                 | Yes                                 | Yes                                 | No                                  | Own records only |
| Conduct manual evaluation           | No                                  | No                                  | No                                  | No                                  | No                                  | No               |
| Export institution reports          | No                                  | No                                  | No                                  | No                                  | No                                  | No               |
| Complete assigned learning          | When separately entitled as learner | When separately entitled as learner | When separately entitled as learner | When separately entitled as learner | When separately entitled as learner | Yes              |
| Submit safety report                | Yes                                 | Yes                                 | Yes                                 | Yes                                 | Yes                                 | Yes              |

Every permission is institution-scoped.

An organization role must never grant platform staff permissions.

## **Q89. Platform staff authority integrity**

**Decision: Retain the seven-role matrix approved in Phase 14A, together with the explicit Phase 15 additions.**

Add a single authoritative capability-to-role-and-resource matrix to the documentation and maintain its implementation in the existing permission catalogue.

Avoid creating independent permission definitions in route handlers and frontend components.

The authorization matrix must identify:

- Default role capabilities.
- Resource scope.
- Case/assignment restrictions.
- Grantability.
- Sensitive-action classification.
- Independent approval requirement.
- Required freshness.
- Audit requirements.
- Allowed execution authority.

The strongest restrictions remain applicable when roles are combined.

The Auditor remains independent from operational roles.

Do not resolve a lack of eligible independent reviewers through automatic owner override.

# **Section 15. Frontend and missing Release 1 journeys**

## **Q90. Required missing screens**

**Decision: Complete functional screens required by the newly approved Phase 15 workflows.**

| Proposed route                                           | Responsibility                                         |
| -------------------------------------------------------- | ------------------------------------------------------ |
| `/institution/settings`                                  | Institution settings and closure requests              |
| `/institution/organizations/new`                         | Controlled India-only organization registration        |
| `/institution/organizations/application/[applicationId]` | Application status and requested clarifications        |
| `/learn/settings/privacy`                                | Personal data rights and closure requests              |
| `/learn/support`                                         | Learner support and safety                             |
| `/learn/support/reports`                                 | Personal report history                                |
| `/learn/support/appeals`                                 | Learner appeals                                        |
| `/institution/support`                                   | Institution support                                    |
| `/institution/support/reports`                           | Institution-authorized report history                  |
| `/institution/support/appeals`                           | Institution appeals                                    |
| `/account/appeals`                                       | Restricted authenticated appeal access                 |
| `/admin/content/new`                                     | Platform content authoring                             |
| `/admin/content/curricula`                               | Curriculum authoring/governance                        |
| `/admin/content/reference-data`                          | Academic reference management                          |
| `/admin/content/competencies`                            | Competency and evidence-mapping management             |
| `/admin/examinations/question-banks`                     | Platform question-bank authoring                       |
| `/admin/examinations/create`                             | Platform examination authoring                         |
| `/admin/users/[userId]`                                  | Complete authorized account and entitlement operations |
| `/admin/organizations/[organizationId]`                  | Registration, status and commercial governance         |
| `/admin/settings` or appropriate nested routes           | Operational configuration and authorized job recovery  |

These are approved logical route responsibilities. Reuse existing corresponding routes where available rather than creating duplicates.

Before implementation, identify the exact canonical file paths consistent with existing route conventions.

### **Design direction**

- Use finalized Figma references where available.
- Preserve the current VocaClin design system.
- Use existing shadcn/ui primitives.
- Reuse established components and interaction patterns.
- Create missing screens through the existing design system.
- Do not stop necessary implementation because a separate Figma mockup is unavailable.
- Do not ship placeholder buttons, fake statistics or non-functional navigation.
- Implement real loading, empty, restricted, error and recovery states.

Do not expand UI visibility beyond the approved product and permission boundaries.

# **Section 16. Verification infrastructure corrections**

## **Q91. API contract testing**

**Decision: Introduce an explicitly executable API contract test suite.**

The current default Vitest configuration includes unit and module-integration directories but does not include `tests/api-contract`.

Provide:

`pnpm test:api`

Exercise actual applicable Route Handler contracts, including:

- Clerk webhook verification.
- Invalid signatures.
- Replayed webhook events.
- Notification access.
- Authorized and unauthorized requests.
- Invalid payloads.
- Rate limits.
- Error response contracts.
- Worker authorization, where a worker invocation route is implemented.

Do not count API tests as executed merely because files exist.

## **Q92. Browser test coverage**

**Decision: Expand Playwright beyond its current desktop Chromium-only configuration.**

Required projects:

- Desktop Chromium.
- Desktop Firefox.
- Desktop WebKit.
- Mobile Chromium.
- Mobile WebKit.

Use isolated test data and appropriately scoped Clerk test identities.

Primary authenticated journeys:

1. Personal signup and eligibility.
2. Free entitlement provisioning.
3. Course discovery, enrolment and completion.
4. Goal creation, completion and reopening.
5. Personal question-bank authoring.
6. Examination creation and interrupted attempt recovery.
7. Objective results.
8. Completion record issuance.
9. Institution application and activation.
10. Institution member invitation and acceptance.
11. Role and cohort management.
12. Course and examination assignments.
13. Institution reports.
14. Multi-institution switching.
15. Staff onboarding and MFA.
16. Independent staff approval.
17. Catalogue authoring and publication.
18. Privileged learner-data access.
19. Emergency access and review.
20. Trust & Safety reporting, enforcement and appeal.
21. Notification delivery and acknowledgement.
22. Account closure and privacy requests.

Do not confuse signed-out navigation tests with authenticated acceptance tests.

## **Q93. Performance and load testing**

**Decision: Verify the intended pilot scale before launch.**

| Test                                      | Target                                    |
| ----------------------------------------- | ----------------------------------------- |
| Concurrent authenticated learner sessions | 50                                        |
| Concurrent examination attempts           | 25                                        |
| Concurrent active staff users             | 5                                         |
| Sustained API test load                   | 10 requests/second for 15 minutes         |
| Application API p95 target                | Under 1.5 seconds for ordinary operations |
| Application API p99 target                | Under 3 seconds for ordinary operations   |
| Unexpected server-error target            | Below 0.5% under test load                |
| Examination answer-loss incidents         | 0                                         |
| Cross-tenant responses                    | 0                                         |
| Duplicate business execution              | 0                                         |

Benchmark against an approved production-like environment.

Exclude intentionally simulated failures and explicitly expected authorization/rate-limit responses from ordinary unexpected-error metrics, while still reporting them.

Do not introduce a paid load-testing service without approval.

## **Q94. Database consistency and migration replay**

**Decision: Verify a fresh installation and upgrade path.**

Test:

- Migration from an empty disposable database.
- Migration from a representative earlier phase database.
- Running each migration twice.
- Failure during migration and safe recovery.
- Duplicate-data preflight rejection.
- Unique-index compatibility.
- Required transaction support.
- Concurrent writes.
- Database connection interruption.
- Backup restoration.
- Reconciliation of historical records.

Do not assume the cumulative migration list alone proves that every required index and collection is correctly initialized.

## **Q95. Production configuration validation**

**Decision: Expand the environment configuration documentation and startup validation.**

The present `.env.example` primarily describes MongoDB, Clerk and Upstash credentials.

Review every implemented provider and document the actual supported configuration for:

- Clerk.
- MongoDB.
- Upstash, within approved usage.
- Audit signing and verification keys.
- Private Blob anchors.
- Optional Zoho CPaaS email.
- Background worker authentication.
- Environment-specific URLs.
- Pilot and release feature activation.

Production startup or affected protected functionality must fail safely when mandatory configuration is invalid.

Optional disabled functionality must not prevent unrelated approved functionality from operating.

No real secret values may appear in `.env.example`.

# **Part 4. Acceptance traceability for all 29 requirements**

The following matrix establishes how Phase 15 must reconcile the original acceptance scope with the latest product decisions.

| ID      | Required Phase 15 acceptance boundary                                                         |
| ------- | --------------------------------------------------------------------------------------------- |
| ACC-001 | Independent goals, learner-declared completion and explainable prerequisite-aware paths       |
| ACC-002 | Clearly labelled self-reported levels; placement remains unavailable                          |
| ACC-003 | Interrupted examination recovery, exact immutable versions and server-authoritative deadlines |
| ACC-004 | Supported deterministic objective evaluation; manual and AI evaluation denied                 |
| ACC-005 | Authorized institutional private examinations, assignments, attempts, results and history     |
| ACC-006 | Institution application, activation, membership, roles, cohorts, assignments and reports      |
| ACC-007 | Strict institution isolation and independent personal learning                                |
| ACC-008 | Platform content authoring, review, rights and independently approved publication             |
| ACC-009 | Correct issuer-aware result and credential presentation; no proficiency claims                |
| ACC-010 | Separate personal free and institution-sponsored entitlements; billing unavailable            |
| ACC-011 | Working experience switching and server-side route authorization                              |
| ACC-012 | Operational privacy requests and controlled personal-data export; no audio or AI processing   |
| ACC-013 | Meaningful free catalogue and selected platform practice examinations                         |
| ACC-014 | Complete authorized Platform Operations functionality                                         |
| ACC-015 | Seven staff roles, protected grants, restrictions, expiration and history                     |
| ACC-016 | Staff MFA, approved factor verification, session limits and revocation                        |
| ACC-017 | Direct-route, API and Server Action authorization                                             |
| ACC-018 | Independent approvals, conflict prevention and no self-approval                               |
| ACC-019 | Exact-target, case-scoped, expiring privileged learner-data access                            |
| ACC-020 | Tamper-evident audit, verified anchors and fail-safe critical operations                      |
| ACC-021 | Scoped emergency access, notification, expiry and retrospective review                        |
| ACC-022 | Enforcement, content/exam governance, credential administration, cases and appeals            |
| ACC-023 | Operational queues, assignment, handoffs and recoverable notifications                        |
| ACC-024 | Authorized aggregate analytics, privacy suppression and denied report exports                 |
| ACC-025 | Incident lifecycle, corrective actions and independent verification                           |
| ACC-026 | Release readiness, change records, deployment history and recovery documentation              |
| ACC-027 | Operational catalogue, grants, eligibility and administration without manual DB insertion     |
| ACC-028 | Correct ownership boundaries, suspension isolation and external credential integrity          |
| ACC-029 | Excluded contributor/proficiency functionality remains unavailable; appeal boundary preserved |

An acceptance criterion amended by a previous explicit product decision must be marked as verified at that amended boundary, not falsely reported as implementing the excluded functionality.

# **Part 5. Remaining approvals requiring my involvement or company involvement**

The product and engineering decisions above should be sufficient to begin completing the final implementation.

However, the following approvals cannot honestly be supplied by guessing.

| Approval or dependency                        | Responsible authority                      | When required                           |
| --------------------------------------------- | ------------------------------------------ | --------------------------------------- |
| Formal Next.js backend exception              | Ricoz technical authority                  | Before production architecture approval |
| Commercial hosting and infrastructure budget  | Ricoz/company owner                        | Before live deployment                  |
| Final MongoDB production plan and region      | Company technical/infrastructure authority | Before provisioning                     |
| Clerk production configuration                | Technical/security owner                   | Before real-user pilot                  |
| Worker/scheduler activation                   | Technical owner and company                | Before unattended production operation  |
| Actual academic reviewer appointments         | Company/product owner                      | Before catalogue publication            |
| Creator licence wording                       | Company legal reviewer                     | Before live content-rights activation   |
| Privacy and retention approval                | Company legal/privacy reviewer             | Before collecting real learner data     |
| Age eligibility and notice approval           | Company legal/privacy reviewer             | Before live registration                |
| Trademark clearance                           | Company/legal authority                    | Before public commercial launch         |
| Production signing-key custody                | Designated security owner                  | Before live audit anchoring             |
| Support mailbox and email sender verification | Technology/email administrator             | Before email delivery                   |
| Isolated Clerk test identities                | Product owner/technical operator           | Before authenticated E2E completion     |
| Final deployment authorization                | Product owner and company                  | Before production release               |

These are external approval requirements, **not unresolved engineering design questions**.

Implement and test independent approved functionality using isolated configurations without waiting unnecessarily.

Do not falsely close an external gate because the implementation is ready.

# **Part 6. Mandatory Phase 15 implementation sequence**

Complete the phase in the following order.

## **Stage 1. Repository reconciliation**

- Verify the latest `main`.
- Confirm Phase 14B review fixes.
- Create `phase-15-implementation`.
- Reconcile Phase 11 and Phase 14B records.
- Fix repository-wide lint.
- Update open-decisions documentation.
- Prepare the exact file and route implementation plan.

## **Stage 2. Critical security corrections**

- Fix privileged-data target scope.
- Connect privileged-data access to actual readers.
- Verify approved MFA assurance.
- Verify independent approval execution.
- Correct consequential audit atomicity.
- Verify audit integrity and checkpoint recovery.
- Review all direct authorization paths.

## **Stage 3. Complete missing operational workflows**

- Platform catalogue authoring.
- Curriculum and activity registration.
- Reference-data administration.
- Competency and evidence-mapping governance.
- Platform question-bank and examination authoring.
- Entitlement provisioning.
- Exact-version examination eligibility.
- Controlled institution registration and activation.
- Authorized institution settings.
- Learner/institution safety reporting and appeals.
- Personal-data rights workflows.

## **Stage 4. Finalize integration and recovery**

- Durable job handling.
- Transactional outbox.
- Evidence recovery.
- Credential recovery.
- Notification recovery.
- Reminder processing.
- Zoho CPaaS provider implementation.
- Authorized manual job recovery.
- Operational monitoring and failure visibility.

Keep unapproved production execution disabled.

## **Stage 5. Frontend completion**

- Complete missing approved routes.
- Integrate new workflows with existing pages.
- Match approved design references and design-system conventions.
- Verify responsive layouts.
- Eliminate dead controls.
- Verify navigation and experience switching.
- Provide meaningful error and restricted states.

## **Stage 6. Verification**

Run all applicable commands:

- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm test:database`
- `pnpm test:api`
- `pnpm test:e2e`
- `pnpm build`
- `git diff --check`

Also complete:

- Security verification.
- Architecture dependency checks.
- Accessibility verification.
- Load testing.
- Fresh database migration tests.
- Migration replay tests.
- Backup restoration rehearsal.
- Authenticated learner, institution and staff acceptance.

Do not classify skipped, blocked or unexecuted checks as passed.

## **Stage 7. Documentation and final audit**

Update:

- `README.md`
- `AGENTS.md`
- `scope.md`
- `docs/open-decisions.md`
- `docs/release-1-audit.md`
- `docs/architecture/project-structure.md`
- `docs/architecture/module-boundaries.md`
- `docs/architecture/dependency-rules.md`
- `docs/design-inventory.md`
- `docs/development/local-development.md`
- Operational runbooks.
- Testing documentation.
- Relevant phase-decision records.

Create a dedicated Phase 15 decision and verification record.

Preserve the historical approval and decision trail. Clearly identify superseded decisions rather than confusing earlier proposals with current rules.

## **Stage 8. Implementation completion and pilot readiness**

Record:

- Implemented functionality.
- Verification results.
- Acceptance evidence.
- Unresolved external approvals.
- Production configuration requirements.
- Known limitations.
- Pilot readiness.
- Public launch prerequisites.

**Do not deploy automatically. Do not push or open a PR unless I explicitly authorize the relevant action.**

# **Part 7. Final definition of done**

Phase 15 implementation is complete only when:

- All approved Release 1 functionality is implemented.
- Normal operations no longer require manual database insertion.
- The catalogue can be authored, reviewed and published through authorized workflows.
- Learners can receive valid free-access entitlements.
- Platform examination eligibility can be issued legitimately.
- Institution activation follows the approved application workflow.
- Staff privileges are exact-target, scoped and independently controlled.
- Critical operations satisfy audit-integrity requirements.
- Notifications and asynchronous work have recoverable execution.
- All approved screens are functional and responsive.
- Repository-wide lint passes.
- Unit, integration, API and database checks pass.
- Production build passes.
- All 29 acceptance conditions are reconciled against the approved scope.
- Excluded capabilities remain securely unavailable.
- No unresolved critical or high-risk implementation defect remains.

The controlled live pilot may begin only when:

- Authenticated browser acceptance is complete.
- Actual launch content is academically reviewed and rights-approved.
- Production infrastructure and configuration are authorized.
- Staff coverage and independent reviewers are available.
- Privacy notices, terms and retention policy are approved.
- Backup restoration has been verified.
- Required background jobs are operational.
- Incident and recovery procedures have been rehearsed.
- Product owner and company authorize the pilot.

Public launch requires successful pilot evaluation and a separate launch decision.

# **Final authorization**

**Phase 15 implementation is approved according to the product decisions, amendments, limits, permission matrices and verification requirements in this document.**

Do not interpret this as authorization to:

- Purchase subscriptions.
- Execute persistent database migrations.
- Activate unapproved production integrations.
- Approve legal policies on behalf of Ricoz.
- Publish unreviewed academic content.
- Deploy the production release.
- Expand into Release 2 or Release 3.

Engineering decisions that do not change approved product behavior, security policy, architectural boundaries or infrastructure commitments may be made independently.

If a genuine newly discovered conflict materially affects an approved policy, bring that specific conflict to me. Do not repeatedly reopen the questions already resolved here.

**Complete Release 1 properly, rather than marking it complete merely because Phase 15 is the last numbered phase.**


## Implementation progress

Stage 1 reconciled the branch and historical phase records. The application lint scope excludes only the standalone preview with its own lint command, and the Greptile JSON newline is corrected. Phase 11 requires a final bounded audit. Phase 14B integration work remains open and authenticated acceptance moves to Phase 15.

Stage 2 initial changes bind grant requests, approvals, issuance and checks to a learner, institution context and exact resource. Individual category A is excluded. The existing grant repositories retain targets and unscoped legacy records fail closed. Privileged issuance and emergency invocation use a shared MongoDB session with audit writes. Removed the standalone client-triggered denial action. The Clerk adapter requires explicit provider method evidence alongside factor age. The provider must demonstrate that its signed session claims supply approved method evidence before staff access can operate. No live configuration changes were made.

Verification pending. Protected owning-module readers, case relationship validation, authoritative denial recording, wider audit atomicity and recovery remain open.

Verification infrastructure now includes a dedicated API test command using the existing Vitest aliases and five Playwright projects. Route tests use synthetic webhook signatures, isolated persistence substitutes and private notification response checks. Authenticated acceptance and real provider configuration remain outstanding.

### Initial verification, 2026-12-28

Application lint passed with pnpm lint and the final Biome check of 804 files. pnpm typecheck passed after replacing an unsupported .mts import in the API configuration. pnpm test passed 381 tests in 88 files. pnpm test:api passed six tests in two files. pnpm test:database --testTimeout=90000 passed 89 tests in 22 files against a disposable loopback replica set. pnpm build passed 74 page-generation steps. git diff --check passed. The later authority rechecks were verified with TypeScript, Biome and all 381 unit/module tests. After those changes the six governance database tests passed again with pnpm test:database tests/database-integration/platform-operations/phase14a-governance-flow.test.ts --testTimeout=90000. The production build passed again. The scoped grant tests exercise mismatched learner, institution and resource, pre-start access, historical grants without scope and factor-age-only rejection. No persistent migrations were performed.

Desktop Chromium passed all 19 signed-out tests using pnpm test:e2e --project=chromium --workers=2 --timeout=90000. The Firefox and mobile Chromium run used --project=firefox --project=mobile-chromium --workers=3 --timeout=90000. Five Firefox request tests passed and 14 browser launches failed because host libraries are missing. Mobile Chromium passed 18 tests. The navigation test assumed an initial desktop viewport. Setting it explicitly fixed the test and the targeted --project=mobile-chromium --grep "Explore learning" --timeout=90000 rerun passed. Both WebKit projects ran with pnpm test:e2e --project=webkit --project=mobile-webkit --workers=2 --timeout=90000. Ten request tests passed and 28 browser launches failed because GTK, GStreamer and other host libraries are missing. Authenticated acceptance remains outstanding. Clerk development and terminal color warnings occurred.

This checkpoint covers reconciliation and initial security and verification work. The remaining Stage 2 controls and Stages 3–8 are open. The pilot and public launch require separate authorization.

### Protected record access and Phase 14B follow-up

The Approval Center now opens an explicit server action for the named recipient. The reader checks fresh staff assurance, current grant, target, case status, related report, tenant and investigator independence before projecting account identifiers, enrolment metadata, examination responses, released counts, completion records or case metadata. The examination projection excludes questions and keys. The action returns a generic unavailable state on denial and records the view outcome before disclosure. The reader requires a linked case even for B. Case relationship validation at issuance, denial throttling and wider atomicity remain pending.

Phase 14B verification passed 382 unit/module tests, six API tests and 90 isolated database tests using the temporary loopback replica set. The first unit run identified a stale Operations Analyst permission expectation, corrected for Q69. The outbox regression exercises rollback, duplicate writes and concurrent claims. Further verification is pending.

Verification on 2026-12-28: node_modules/.bin/vitest run passed 383 tests across 89 files, including protected-reader denial, minimum projection and audit failure. The API configuration passed six tests. Biome checked 814 files, tsc --noEmit and git diff --check passed. The first build failed on callback narrowing in the approval page. Capturing the authenticated actor ID before rendering fixed it. pnpm build passed 74 page-generation steps. The prior 90-test database run preceded the protected-reader change. Browser acceptance remains outstanding for this checkpoint. No persistent migration was executed.

### Source-bound notification delivery

Phase 14B Q71 and Phase 15 Q84–85 use an embedded notice on the owning MongoDB record. Approval requests and decisions, bound invitations, queue creation and handoffs including enquiry assignment, emergency invocation, investigator assignment and appeal decisions persist delivery intent with the source write. The existing actions attempt delivery after commit. A failed attempt leaves the source outcome intact. The worker in src/server/application/notifications/events.ts reloads the source and checks identity, current staff permissions, assignment, invitation binding and applicable deadlines before writing the existing deduplicated in-app notification. Legacy invitations without a binding are excluded. No contact details or invitation tokens are copied into delivery metadata.

src/server/infrastructure/persistence/mongodb/notice-delivery.ts claims due work with a one-minute lease. A newer event replaces the pending intent and invalidates the previous lease. The worker recovers up to 50 records per source, uses bounded delayed retries and retains exhausted failures. The Phase 15 migration adds partial indexes. Recovery requires an authorized caller. Scheduling, manual dead-letter inspection, provider delivery and live migration remain separate gates. Verification pending in tests/database-integration/phase15-outbox.test.ts.

### Protected access and governance transactions

Q78–80 and ACC-015–021 extend the Trust & Safety case reader with a read-only relationship check. The linked report must match the tenant and subject or connect the reporting learner to the exact resource. The privileged access service rechecks the current case, investigator, applicable capabilities and independent reviewer during request, approval, issuance and access. Support access requires an assignment. Emergency invocation and review check case linkage and reviewer independence when a case is supplied. The manual grant reminder path checks current access and identity.

The generic Approval Center decision routes privileged requests through the specialized service. The governance actions now use the existing transaction wrapper for requests, decisions, revocations and emergency reviews. Approval, grant and case lookups use the transaction session. A failed audit aborts the mutation. Delivery follows commit. Verification pending in tests/database-integration/platform-operations/phase14a-governance-flow.test.ts. Other modules still require separate atomicity review.

Q82 now records protected-read denials for authenticated actors, including missing or unbound grants. The protected-reader.ts action uses protected-denial.ts to bind the attempted grant and grant type to the authenticated actor. Each minute the first equivalent denial creates an audit record. Repeated attempts increment the short-lived counter in the same transaction. Distinct actors, grant types and resources remain independent. The Phase 15 migration adds the expiry index. The one-minute interval permits the existing three-denial hourly review rule to fire. Verification pending in phase15-protected-reader.test.ts and phase15-outbox.test.ts.

### Audit integrity and rollback

Q83 checks independent anchors even if the restored database has no local checkpoints. The private Blob adapter reads every listing page and uses the signed sequence for ordering. Unreadable or conflicting anchors fail verification. Checkpoint generation verifies history before signing and preserves the existing retry for the same signed checkpoint after an interrupted anchor write. The audit guard opens an incident, finding and review flag on failure. A valid chain alone cannot clear an unresolved integrity finding. Staff role changes, individual grants, restriction lifts, privileged issuance, emergency invocation, discovery and credential execution, setting changes and procedure activation now invoke the guard. Existing containment and investigation routes remain available. Verification pending in phase14a-integrity-hardening.test.ts. Live signing and private anchor storage need approved configuration.

Q81 now uses a shared session in platform-operations.ts for staff role changes, credential administration and discovery execution. The staff, approval and credential MongoDB repositories participate in the caller transaction. The discovery projection, approval execution order and audit entry commit together. Credential changes include their history and both audit entries. An aborted operation leaves the previous role, credential or discovery state and approval intact. The existing standalone repository paths still own their transactions. Verification pending in the governance and credential integration suites. Other critical writes need their own transaction coverage.

The Phase 14B recovery handler now includes transactional assignment notices. The local worker in scripts/notification-recovery.ts takes one explicit source and checks the same test-only loopback and database naming restrictions as the Phase 15 migration. Each run selects up to 50 due or abandoned jobs and uses the existing lease, eligibility and deduplication logic. The reported count is the number selected. Production invocation and scheduling require separate authorization. Verification pending.

### Verification on 2026-12-28

On phase-15-implementation, pnpm lint checked 818 files. pnpm typecheck, pnpm test (384 passed across 89 files), pnpm test:api (6 passed across two files), pnpm test:database (94 passed across 23 files), pnpm build (74 page generation steps) and git diff --check passed. The database suite used a disposable MongoDB 8.0.12 loopback replica set with isolated test databases. No persistent migration ran.

The Phase 14B review tests cover bounded recovery. pnpm worker:notifications assignment selected zero jobs on an empty isolated database. An initial standalone React import conflict was resolved with a Node worker bootstrap. The phase15-outbox suite exercises leases, retry exhaustion, stale claims and denial counters. The governance and credential integration suites exercise rollback, independent approval and mismatched case targets. The integrity suite covers missing local checkpoints, independent resolution and concurrent checkpoint generation. Earlier failures involved a missing audit fixture migration, an emergency timestamp, a support denial and a concurrent checkpoint race. The final run passed after corrections.

pnpm test:e2e --workers=2 --timeout=90000 --max-failures=3 stopped with 18 passes, three failures and 74 unrun tests. Two Firefox launches lacked host libraries. The Chromium sign-in timeout passed on rerun with pnpm test:e2e --project=chromium --workers=1 --timeout=90000 tests/e2e/learner/progress-and-learning-path.spec.ts. Clerk development and terminal colour warnings appeared. Firefox and WebKit host libraries and authenticated Clerk identities remain outstanding. Full browser acceptance remains open.

### Catalogue authoring on 2026-12-29

Q28 and Q39 use the existing content workspace. Reading drafts save the validated text activity, governance record and audit entry in one MongoDB session. The detail page previews the exact version. Review submission rechecks the version inside the governance transaction. The curriculum editor creates versioned drafts, supports renaming and appending published activities, and updates the governance pointer transactionally. Each section requires published content before review. The editor verifies current rights for referenced activities.

Reference drafts are inactive in curriculum_reference_data. Activation and retirement use the reference_data_change approval action, exact timestamp, category, label and documented review reference. The requester executes the approved change through the Approval Center with a fresh authorization and audit guard. Stale changes fail the compare-and-set. The approval binds an independent reviewer qualification ID and academic domain. The current implementation requires the qualified reviewer to be the approver for reference changes. The new routes use the existing Content & Academic Admin role and content capability. No migration is required. Tests pending in tests/database-integration/governance/phase15-authoring.test.ts.

### Reviewer qualification amendment, 2026-12-29

The owner approved company-verified, staff-linked records for academic and content-rights review. Only a designated Platform Owner or Platform Admin with an explicit active reviewer_qualifications.manage grant and fresh MFA can manage records. No role includes this capability by default. The existing staff grant workflow requires an independent approval and excludes the requester and recipient. CAA may view their own records. Other staff and institution roles have no qualification authority.

The reviewer page at /admin/content/reviewers creates pending records with staff identity, domains, expertise, qualifications, registration where required, supporting references, validity and notes. Rejection and suspension use a single authorized action. Verification, reinstatement and revocation require a second designated approver. Expiry is calculated at use. Renewal and expanded scope require a new pending record and independent activation. Previous records remain available. Ordinary actions cannot delete history. Revocation flags the qualification for reassessment.

General English, Healthcare English, Nursing, Medicine and content rights require separately documented relevant expertise. The company confirms the reviewer and evidence. Review decisions require the current staff role, capability and matching verified qualification. The governance transaction claims the qualification and persists the verification snapshot with the decision. Reviewers cannot decide their own submissions or authored material. Historical decisions retain their snapshots. External evidence has a separate exact-version representation and storage method. It grants no access and cannot replace approval. No verified production reviewer has been seeded.

The owner will perform signed-in manual testing locally after development. No isolated Clerk accounts are available for authenticated automation. Browser coverage remains separately tracked. Verification pending for the catalogue and reviewer amendments.

Q28–29 add /admin/content/competencies and the competency_change approval action. CAA proposes language competencies and participation mappings for exact published activities. The independent reviewer needs a current academic qualification for the selected domain. Execution checks the approved payload, competency version, publication, rights, skills and mapping sequence. The activation, reviewer snapshot, approval consumption and audit commit together. Ingestion selects the highest eligible revision per logical mapping at source completion, preserving previous evidence and preventing older revisions from resurfacing after retirement. Historical backfills remain separately controlled. Verification pending.

Q36–39 add exact-version rights activation and publication requests through the existing Approval Center. The preparer supplies source, holder, permitted use, attribution, restrictions, supporting evidence, written company approval reference and expiry or an explicit open-ended term. An independent rights-qualified reviewer must approve activation. The current reviewer authority is checked at decision and execution. Publication, unpublication and retirement use the owning governance and curriculum services inside the approval transaction. The content detail screen exposes the review checklist, current rights and documented revocation action. No real rights or production licences have been activated.

Rights expiration is evaluated at access using the stored date. Learning delivery checks both curriculum and activity versions. Platform examination deadline recovery identifies the earliest gap in permission coverage, including expiry or revocation. Overlapping permissions preserve continuity. Historical records remain intact. Verification pending.

### Q40 platform examination authoring

The platform workspace links to /admin/examinations/question-banks and /admin/examinations/create. The existing editors use a same-origin POST route at /admin/examinations/commands. Fresh staff assurance, CAA membership and the examinations capability are required. The server fixes platform ownership and checks bank and examination author scopes. The command route uses bounded JSON, existing authoring limits and actor-bound idempotency. It writes the draft, scope, audit and receipt together. Staging freezes the candidate and registers its exact version for review. Publication is a separate approved change. The examination workflow accepts text practice and mock drafts. The existing authoring modules validate content and version references.

The exact-version review requires an independent, qualified CAA assigned to the review. The server checks the pending review, current version, assignment and qualification before returning question or answer-key data. Inspection is audited. Platform Owners and other staff receive no automatic access to keys. Actual company designation and verified rights remain operational prerequisites. Verification pending.

### Pilot, institution, support and privacy implementation, 2026-12-29

Q45–47 and Q61. /learn/settings/access accepts an adult India resident's request with a verified primary email. The Approval Center requires a Platform Admin request and independent Platform Owner approval. Execution checks current authority and active identity, records a personal grant with provenance, and increments the 100-participant pilot counter atomically. The first grant starts the 30-day pilot. The assessment catalogue issues eligibility for exact approved practice versions with valid rights and an active pilot grant. A revoked version record blocks reissue. Institution invitations require representative and recipient confirmations. Staff invitation acceptance requires an adult declaration. Pilot access does not enable public registration.

Q50–51. /institution/organizations/new records drafts and applications in vc_institution_applications. The representative must confirm adulthood and authority, supply India registration details and verify their work email. The application page supports correction, status and withdrawal. Platform administrators and owners review applications at /admin/organizations. Activation requires an independent approval tied to the application revision and evidence. The owner membership, organization, application state, pilot institution counter, approval and audit commit together. The two-institution limit is enforced. The workspace settings page allows owners and admins to edit ordinary details and request legal correction. Closure requires an owner request. An independent staff review applies changes or records rejection. Closure removes active memberships and preserves history. India uses Asia/Kolkata.

Q67. /learn/support and /institution/support now provide report intake, history and appeals. The server derives the reporter from the session and checks active membership. Members see their own reports. Owners and administrators can review the institution queue and appeal institutional decisions. /account/appeals resolves an existing active or suspended identity without granting workspace access. A case revision conflict, duplicate claim or failed audit aborts the submission. The appeal window starts when the decision is available and lasts 14 days.

Q59. /learn/settings/privacy accepts authenticated requests with a fresh first factor. /admin/privacy supports assigned Support Specialist triage and Platform Admin review. The export endpoint checks origin, active identity, request ownership and expiry. A single-use claim and delivery audit commit together. The download includes profile fields and account creation date. It excludes protected records and third-party data. No export package is stored.

New collections use MongoDB document IDs for application, request, pilot and appeal claim uniqueness. No production migrations, reviewer assignments or pilot grants were run. Verification pending. Remaining implementation includes sponsored grants and renewals, exceptional eligibility and revocation, full data-rights fulfilment and retention controls, broader catalogue workflows and the remaining operational jobs. Company evidence, operational authorization and authenticated manual acceptance remain separate prerequisites.

### Q70 email provider, 2026-12-29

The existing sendEmail abstraction now supports the Zoho CPaaS adapter. The server requires both explicit provider selection and live enablement. The configuration example defaults to disabled. Only one verified recipient should be supplied by a caller. The request uses a generic account notice and hashed client reference. A successful response records acceptance. An ambiguous timeout remains uncertain. Only an explicit rate-limit response permits a bounded retry. The transactional reservation enforces 200 attempts per rolling day and ten per recipient per rolling hour. Pending and ambiguous outcomes prevent duplicate sends. No credentials or live requests were used. Provider verification is pending. Notification event wiring, retry dispatch, delivery reconciliation and manual fallback remain open.

Provider references [Email API](https://www.zoho.com/cpaas/email-api.html) and [request examples](https://www.zoho.com/cpaas/help/sample-code-examples.html).

### Sponsored access and capacity, 2026-12-29

Q46–49 add a sponsorship or renewal request at /institution/settings. A Platform Admin requests approval from a Platform Owner through the existing Approval Center. The request binds the organization, representative, timestamp, access capabilities and duration. Execution rechecks the active representative, records grants for active learners and commits the audit and approval in one transaction. Subsequent qualifying invitation acceptance provisions a grant within the same transaction. Each new approval has its own grant identifiers. The shared participant record counts a learner once across personal and sponsored grants. Sponsorship ends at the earlier of its configured deadline and the pilot deadline.

Invitation creation and acceptance serialize on the organization. The initial limits are 25 pending invitations, 50 learners, 10 non-learners and 60 total memberships. Role changes check seat availability before switching classification. Pilot assignment access requires an active matching grant. Legacy organizations without pilot or sponsorship markers retain the earlier assignment boundary. Institutional eligibility cannot authorize personal platform attempts. Verification pending. Capacity amendment controls, sponsored access after membership role changes and exceptional exam eligibility remain open.

Q70–71 now connect the gated provider to the notification and reminder paths. The Phase 15 migration adds recovery indexes for institution applications and rate-window indexes for email attempts. The source recovery worker accepts institutionApplication and enquiry. Ambiguous delivery requires reconciliation before another send. The operational confirmation of sender, provider and recipient handling remains outstanding. See the Phase 14B record for the verification results.

Q91–92 verification covers the private profile download endpoint and the newly protected routes. Check origin, fresh identity, ownership, active account status, expiry, replay and the projected data. Signed-out browser tests exercise route protection. Signed-in acceptance remains with the owner. Verification pending.

### Acceptance reconciliation, 2026-12-29

Each entry identifies the implementation or test area inspected and the work needed for full acceptance. A route, unit test or successful build alone does not establish a complete journey. The owner will perform authenticated manual testing. The excluded features in Q72 remain outside Release 1.

| Condition | Evidence area | Outstanding verification or implementation |
| --- | --- | --- |
| ACC-001 | Goal lifecycle and path generation | Verify signed-in completion and reopening. |
| ACC-002 | Learner level labels and placement exclusions | Self-reported profile fields need completion. |
| ACC-003 | Exam engine and deadline recovery | Verify authenticated interruption and resumption. |
| ACC-004 | Objective marking and result finalization | Manual and AI marking remain excluded. |
| ACC-005 | Assignment and examination repositories | Verify private delivery and history with real membership. |
| ACC-006 | Application, capacity and role workflows | Verify activation, invitation, reporting and closure together. |
| ACC-007 | Tenant filters and grant separation | Verify cross-tenant denials and personal access after removal. |
| ACC-008 | Reading, curriculum, reviewer and publication workflows | Complete catalogue authoring and verify independent release. |
| ACC-009 | Credential repositories and result projection | Check issuer labels in the complete learner journey. |
| ACC-010 | Pilot and sponsored grant records | Verify renewal, revocation and access after membership changes. |
| ACC-011 | Experience switching and route protection | Verify authenticated switching and fallback. |
| ACC-012 | Privacy requests and bounded profile downloads | Complete retention exceptions, closure and erasure. |
| ACC-013 | Practice eligibility and authoring | Complete approved learning inventory and validate access. |
| ACC-014 | Staff actions and operational queues | Complete remaining enforcement and job controls. |
| ACC-015 | Staff role and capability tests | Verify designated reviewer grant lifecycle with MFA. |
| ACC-016 | Clerk factor and session tests | Verify signed provider method evidence and session revocation. |
| ACC-017 | API and signed-out browser tests | Verify direct signed-in calls for every role. |
| ACC-018 | Approval and conflict checks | Verify the new pilot and institution workflows end to end. |
| ACC-019 | Case-scoped protected reader tests | Confirm actual access across all authorized data categories. |
| ACC-020 | Audit chain, anchor and rollback tests | Verify live key configuration and all critical writes. |
| ACC-021 | Emergency invocation and review tests | Verify recipient delivery and retrospective review. |
| ACC-022 | Governance, cases, credentials and appeals | Complete operational enforcement and remediation. |
| ACC-023 | Outbox, handoff and email tests | Verify operational failure recovery and provider reconciliation. |
| ACC-024 | Reporting and aggregate suppression | Verify live role restrictions and export denial. |
| ACC-025 | Incident and audit actions | Verify independent closure and corrective action. |
| ACC-026 | Operational records and recovery notes | Complete restore, monitoring and deployment evidence. |
| ACC-027 | Catalogue, approvals and provisioning | Complete exceptional eligibility, revocation and missing jobs. |
| ACC-028 | Ownership and suspension checks | Verify account and institution isolation across flows. |
| ACC-029 | Appeal scope and disabled processing tests | Verify excluded routes and restricted suspended account access. |

### Verification checkpoint, 2026-12-29

Branch phase-15-implementation. All 16 canonical page paths exist. The 29-condition reconciliation above records gaps separately from page coverage. No persistent migration, live delivery, production scheduler, deployment or reviewer designation took place.

- pnpm lint --reporter=summary passed with 46 informational template-literal suggestions. pnpm typecheck and git diff --check passed. Initial type failures involved duplicate imports, a MongoDB replacement document, governance history typing and a test fixture. These were corrected.
- pnpm test passed 392 tests in 92 files. Two initial failures in phase14b-review.test.ts came from a missing assignment access fixture. The targeted rerun passed four tests before the full run.
- pnpm test:api passed eight tests in three files, including private download denial, projection, expiry filtering and replay.
- pnpm test:database --testTimeout=90000 passed 102 tests in 28 files on a disposable MongoDB 8.0.12 loopback replica set. An initial recovery index conflict was corrected. The email, outbox and Phase 14B targeted rerun passed 11 tests. The sponsorship and organization repository run passed eight. The authoring, exam and support run passed five. These checks use synthetic evidence and provider responses.
- pnpm test:e2e --project=chromium --project=mobile-chromium --workers=2 --timeout=90000 passed 40 public and signed-out checks. Clerk development and terminal colour warnings appeared. The owner will perform signed-in acceptance.
- The first build found missing Suspense boundaries around authenticated pages. The corrected build generated 97 pages. A final build is required after the later notification updates.

The remaining implementation includes broader authoring and catalogue coverage, profile preferences, exceptional examination eligibility, grant revocation and capacity changes, enforcement execution, privacy fulfilment, retention, operational jobs and manual recovery. Full migration replay, interruption and restoration, pilot load, security and accessibility checks remain open. Company approvals and live readiness are separate.

Final build and browser audit, 2026-12-29. The final pnpm build produced the build ID, prerender manifest and completed next-build trace after the notification changes. The interrupted session's exit code was unavailable. The full pnpm test:e2e --workers=2 --timeout=90000 --max-failures=3 run passed 20 Chromium tests and stopped after three Firefox launch failures, leaving 77 tests unrun. The targeted pnpm test:e2e --project=webkit --project=mobile-webkit --workers=2 --timeout=90000 tests/e2e/phase15-protected-routes.spec.ts failed both launches. The host lacks required GTK and GStreamer libraries and the installed NSS version is too old. These results are separate from the successful 40-test Chromium run. No authenticated acceptance was performed.

Q74 remains open. The current examination schema allows more than 20 sections and groups and does not enforce the approved 240-minute duration, 100-attempt ceiling and per-format response limits. Q75–77 require further resource capacity and abuse-control coverage. The branch is ready for code review with the gaps above. Release completion remains open.

### Final implementation authorization, 2026-12-29

The owner authorized all outstanding engineering and automated checks, isolated browser dependencies and original catalogue drafts. Engineering completion, release acceptance and production authorization are separate milestones. Signed-in manual testing belongs to the owner. The approved technical, academic, security, privacy and operational authorities retain independent sign-off. The corrected Section 4 in the Phase 14B record supersedes earlier sender suggestions. No live delivery or deployment was authorized.

The draft target is six courses with twelve activities each, thirty standalone activities, four practice examinations and one hundred distinct questions. The proposed distribution covers English Foundations, Everyday English Communication, Professional English Communication, Healthcare English Foundations, English for Nursing Professionals and English for Medical Professionals. The draft titles and objectives require academic review. No generated material counts as reviewed or rights-cleared.

### Q74–76 capacity implementation, 2026-12-29

New and revised examinations require 1–20 sections and groups, at least one question per group, no more than 200 questions overall, a title up to 160 characters, a duration up to 240 minutes and a finite attempt ceiling of 100. Untimed and unlimited practice options remain available. New question versions and exam activation enforce the approved choice and item limits. Short and extended written responses have separate limits. Historical records retain their stored version and attempt state.

The resource-capacity helper serializes creation with a transactional owner and resource guard. It counts existing active records before writing goals, banks, questions, exams, personal attempts, cohorts, cohort memberships and published assignments. Retired and archived records remain available. Personal and institutional limits are independent. The guard supports a stored capacity override. Approval and administration of changes to those limits remain open. Verification pending.

### Q27, Q34 and Q77 implementation, 2026-12-29

The review package in docs/catalogue contains original, versioned draft material. prepare.ts builds six sequential courses, 30 standalone activities and four objective practice sets with 25 distinct items each. The draft builder validates activity and question payloads, supplies separate keys, and identifies proposed competencies and prerequisites. Drafts stay outside the application and database. Company verification, rights, mapping activation and independent publication remain required. The package needs an authorized authoring path for non-reading formats.

Learners can edit optional personalization at /learn/settings. The profile schema restricts stage and self-reported level, checks timezone names and limits free text. ProfileMongoRepository stores the fields by authenticated user. The notification endpoint projects the preferred timezone for deadline rendering, with browser time as the fallback. Existing profiles retain their name and language preferences. The learner can clear the optional fields.

The request-limits module reuses the MongoDB sliding window and existing TTL index. Search, enquiry, institutional registration and invitations, privacy, reports, staff invitations, privileged requests, decisions and staff actions check their limits before mutation or results. Anonymous requests use the managed Vercel client address or a shared unidentified bucket. Verify trusted ingress before production. The existing enquiry email cap also applies. Verification pending.

### Q47 and Q86, 2026-12-29

The Approval Center supports individual platform exam eligibility and revocation requests. A PA uses pilot.request. Independent pilot.approve and the original requester's fresh authorization are required for execution. The target binds the learner, exam, version and operation. Issuance checks active identity, personal exam capability and publication with rights. A shared transaction guard serializes pilot and exceptional issuance. Revocation excludes institutional assignments. The approval and audit commit with the eligibility change.

Clerk deletion now revokes the internal user's grants and exam eligibility and opens a governance reconciliation task in the deactivation transaction. Existing identity tombstones block late reactivation. The task identifies records requiring retention decisions. No historical records are erased automatically. Verification pending.

### Q49, Q75 and Q76 capacity administration, 2026-12-29

The Approval Center accepts capacity requests through admin/capacity.ts. Staff need settings.manage and fresh verification to request and independently approve. Execution binds the request to the owner, policy revision, resource and proposed limit. A changed revision requires a fresh approval. The operation writes the policy, operational maximum, execution history and audit together. Existing memberships remain active after a reduction. Registration, pilot enrollment, invitation, acceptance and role changes read current limits. The capacity guard serializes resource creation. Verification pending.

### Structured activity authoring, 2026-12-29

The existing /admin/content/new CAA form accepts plain reading text or a structured JSON activity with content and evaluation. The server assigns a new identity and version, rejects unsupported media and validates evaluation references through createLearningActivity. Draft, registry and audit commit together. The content detail page displays the activity and restricts evaluation preview to CAA. Existing review, rights and publication gates apply. The offline catalogue can supply individual activities. Verification pending.

### Enforcement execution, 2026-12-29

The case detail form requests independent approval for the exact operation, subject and rationale. The existing Trust & Safety workflow now commits the decision, case revision, approval, owning-module effect and audit together. Account and organization changes check current state, content withholding invokes governance unpublication, and attempt invalidation freezes the attempt with its original answers and submission timestamp. The affected learner is bound to the decision for appeal visibility. Formal warnings remain recorded decisions. Verification pending.

### Q69 manual recovery, 2026-12-29

The operations settings screen offers single-target recovery. PO and PA can requeue a parked examination deadline. PA and CAA can recheck completion evidence or retry credential issuance for an active learner. Fresh staff verification and a reason are required. Deadline requeue and audit share a transaction. Learning recovery records the request and outcome around the existing idempotent domain services. No scheduler was configured. Verification pending.

The content screen also exposes the academic recovery form for authorized CAA users without extending access to staff settings or operational records.

### Q57 replacement attempts, 2026-12-29

The Approval Center checks for a resolved incident linked to the original attempt or an overturned appeal linked to its invalidation. Independent examination governance approval binds the original revision, learner, version, context and assignment. The original requester executes with fresh authorization. The service checks active identity, delivery rights and current access. A unique original-attempt record restores one allowance. A new start consumes the authorization in the same transaction and links the new attempt to the original. Historical records are preserved. Verification pending.

### Q59 and Q86 account closure, 2026-12-29

Privacy processing now supports a reviewed account-closure request followed by independent approval and execution by its original PA requester. The approval binds the user, request and revision. The shared deletion workflow deactivates access, revokes grants and eligibility, and creates a retention reconciliation task. Privacy status and audit commit with the effect. The profile export now includes the six optional fields through an explicit projection. Destructive retention and erasure remain subject to legal review. Verification pending.

### Current verification and handoff, 2026-12-29

The [acceptance record](../phase-15-acceptance.md) consolidates the test results, manual checklist, traceability and open work. Automated checks include original draft validation, resource concurrency, exact-version remedies, account closure rollback and enforcement isolation. The previous reconciliation remains historical. No live email, production data changes or scheduler activation occurred.

### Release 1 foundations, 30 December 2026

The owner narrowed the remaining work to foundations. Q27 and Q40 use the existing CAA command route to stage one original practice set with its own scoped bank, 25 validated questions and pinned keys. A transaction also saves the author scope, receipt, governance draft and audit. The server reads the fixed catalogue source. The browser submits only the set index. Independent review, rights clearance and publication remain mandatory. Q54 rejects subjective, mismatched or unkeyed evaluated questions before staging. The exam detail restricts lookup to platform records.

Q58–59 use the existing privacy request and Approval Center for profile retention. A reviewed erasure request needs a legal review reference, fresh privacy authority and independent approval. The original requester may execute the exact approved revision. A hold records owner, reason, effective date and 90-day review date. A release requires a separate decision. Erasure is limited to a closed account's profile and preferences. A shared transactional guard prevents concurrent hold and erasure, and records the erasure time for reconciliation. The audit and request outcome commit with the change. Other data categories require separate legal review.

Q14–16 add a bounded local maintenance command using existing handlers. The worker records lease ownership, progress and backoff in vc_local_jobs. It handles deadline recovery, completion checks, credentials, reminders, transactional notices, review tasks and isolated notification cleanup. Access and approval expiry remain enforced when used. See src/worker/README.md. Production scheduling, live delivery and destructive retention automation require separate authorization. Verification pending.

The [verification report](../phase-15-acceptance.md) supersedes the earlier engineering gap summary for these foundations. The owner’s revised scope leaves the final release acceptance and production gates open.

### 30 December 2026 · Final implementation audit

The owner restored the full approved Release 1 engineering scope after the earlier foundation milestone. The [implementation and acceptance record](../phase-15-acceptance.md) supersedes earlier status summaries. The India pilot, current roles, independent approvals, exact versions, company verification and operational gates continue to apply. See the final acceptance record for results.

- Staff entry uses the admin sign-in route and a fallback to the staff home. The proxy preserves the destination, including invitation tokens. Initial owner creation uses a unique claim, an active identity check and a single transaction for staff and audit. Ordinary invitations exclude protected roles. Role changes use the Approval Center. The company must separately authorize an eligible independent owner before protected changes requiring two owners.
- Learner administration adds internal ID search, status, scoped grants, pilot and exceptional eligibility operations, activity history and links to privacy and Trust & Safety. Suspension and restoration bind the identity revision. The actor cannot target their own account or staff through this path.
- Q14–19 and Q69–71 use bounded, leased MongoDB operations and a disabled-by-default authenticated dispatcher. The operational workspace displays failed sources and independent verification receipts. Reconciliation reloads the current record. Email ambiguity requires provider review. Monitoring consumes protected samples and generates actionable operational work.
- Q58–59 and Q86 extend the reviewed personal data download, correction, consent withdrawal and grievance handling. Retention decisions bind the category, legal reference and revision. Closure removes active membership, grants, eligibility and pending downloads, restricts active enrolments and creates provider reconciliation work. Destructive processing requires formal approval.
- Q28–29 use immutable curriculum revisions, node hierarchy, ordering, prerequisites and a separately approved exact-source historical backfill. Parent competency versions and matching reviewer qualifications are checked before execution. Historical participation remains factual.
- Reviewer renewal and expansion create linked pending records. Activation checks the predecessor revision and retires the old authority atomically. Revocation creates work for historical reassessment. The reviewing CAA records a separate decision with a current qualification snapshot. External evidence requires company verification, an exact version and an independent qualified validator. It creates no reviewer account.
- Overturned suspensions require an independent restoration approval. A replacement attempt uses the examination remedy path. Execution and the appeal outcome share a transaction. Assignment reconciliation requires an active organization, an active learner membership and matching current sponsorship. Organization-only revocation preserves independent personal grants.
- The approved draft package remains subject to academic and rights review. The PR checks are prepared for company-controlled CI. No production scheduler, service, credential, migration, reviewer designation, deployment or live message was activated.

The [final audit and verification](../phase-15-acceptance.md) records the 12 review areas, local verification, signed-in acceptance and external gates. The product owner will conduct manual role testing. The approved engineering pass is ready for code review.

### Owner bootstrap review fix

The bootstrap command requires an explicit environment selector in the process environment. Development and test now read and normalize the allowlisted email after loading local files. Production uses process configuration only.

30 December 2026, phase-15-implementation. tests/unit/bootstrap-platform-owner.test.ts passed all three cases with pnpm test bootstrap-platform-owner. The temporary file supplied a mixed-case address with surrounding whitespace. The mocked lookup received the normalized value. The other cases covered an explicit process override and denial before local file loading in production. No real owner was created.

pnpm lint --reporter=summary passed with 95 informational style suggestions. pnpm typecheck, node scripts/check-boundaries.mjs, git diff --check and pnpm build passed. pnpm test passed 406 cases, pnpm test:api passed 9 and pnpm test:database --maxWorkers=2 --testTimeout=90000 passed 117 on an isolated loopback replica set. The bootstrap browser run passed 99 of 100 cases. Mobile WebKit encountered an intermittent protected-route redirect loop. Automatic approval review blocked the retry due to a usage limit.

### Privacy and recovery form review

The learner privacy request and download, staff privacy processing, recovery and mandatory notification follow-up forms explicitly submit their existing actions. Base UI defaults to a non-submitting button. The selected decision and operation values travel with the form. Server-side permissions, validation and audit remain in the owning actions.

30 December 2026. A local DOM check rendered all 19 affected buttons with the application components and confirmed click submission, including the retry and verify values. The final pnpm test run passed 406 cases and pnpm test:api passed 9. Lint, type checking, architecture checks and git diff --check passed. The final Turbopack build encountered font network restrictions and then a CSS worker port restriction. The Webpack build was started separately. Signed-in acceptance remains open.
