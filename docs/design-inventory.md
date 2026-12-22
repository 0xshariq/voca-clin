# VocaClin design inventory and route audit

22 December 2026 · [Release 1 scope](../scope.md) · [Design system](../designs/design-system.png) · [Decision register](open-decisions.md)

**47 responsive screen pairs, 94 screen PNGs and one design system.** Every desktop reference has a mobile counterpart. The biggest gap is the examination journey. The assessment artwork shows discovery, while seven other Phase 10 pages have no dedicated pair. Start with the player, review and submission states, then reuse the same question components in authoring.

## What changed

| Folder within each viewport | Desktop | Mobile | Pairs |
|---|---:|---:|---:|
| Top level | 4 | 4 | 4 |
| Learner | 16 | 16 | 16 |
| Institution | 11 | 11 | 11 |
| Platform Operations (admin) | 10 | 10 | 10 |
| Contributor | 6 | 6 | 6 |
| **Total** | **47** | **47** | **47** |

Compared with the previous documented 43 desktop and 35 mobile files, this archive adds **16 screen references** in net terms.

- Four newly catalogued pairs cover course overview, lesson viewer, institution registration and institution sign-in.
- Eight formerly desktop-only concepts now have mobile coverage. These are learner sign-in, sign-up, email verification, institutional enquiry, invitation, onboarding welcome, public learning discovery and placement introduction. The previous authentication overview label is too broad for the current verification image.
- Six pairs use different filenames. Look up examination governance, both institution account screens, email verification, learner dashboard (mobile `dasboard.png`) and onboarding in the tables. The supplied paths are preserved. Do not pair by filename alone.
- Counts use actual PNGs and exclude filesystem metadata. The six contributor pairs remain deferred. The other 41 include proposals, partial flows and gated work.

## How to read the audit

The tables link both images relative to this document. **Current** means a matching `page.tsx` exists in [the App Router](../src/app/). **Variant** shares a route or illustrates one state. **Planned** follows the roadmap. **Gated** requires a later decision or authorization. **Candidate** preserves a possible mapping only. **Deferred** is outside the public Release 1 experience. Recommendations concern the mockups. They are not findings that the corresponding code is broken.

The 28 current pages are accounted for below. Seventeen have a primary screen reference, including several incomplete flows. Eleven lack a dedicated pair and are listed in the [backlog](#design-backlog). Shared auth variants do not count as additional pages. The comparison covers static images, route files and documented decisions. Keyboard operation, actual contrast, responsive reflow and runtime behavior require separate testing.

## Priority corrections

1. **Reconcile placement before drawing the test.** [Assessment](../designs/mobile/learner/assessment.png) says about 40 minutes and includes speaking and microphone access. [Placement](../designs/mobile/placement.png) says about 35 minutes and lists reading, listening and writing. Learners cannot plan around both. Keep placement optional, remove fixed claims until SPEC-07 is resolved and derive requirements from the approved version.
2. **Separate identity from organization access.** The registration art starts a three-step account flow, while an existing user can already belong to an organization. Show the existing-account path, then organization creation or invitation acceptance. Never grant membership from an account type selection.
3. **Use one learner navigation pattern.** Compare the mobile [course header](../designs/mobile/learner/course-overview.png) with the [lesson header](../designs/mobile/learner/lesson-viewer.png). The menu moves from right to left and the logo, avatar and notification controls change. Keep navigation predictable during a lesson and expose only available destinations. Apply the same tokens to the invitation and auth screens.
4. **Remove unsupported outcomes and access promises.** The goals, progress and credential examples imply measured proficiency or qualifications. Public discovery implies free access. These claims affect learner expectations and need a source in approved evidence, issuance or entitlement policy. The tables identify the affected elements.
5. **Check public contact details before release.** The enquiry artwork and [current component](../src/components/public/institution-enquiry-page.tsx) use `hello@vocaclin.com` and promise a two-working-day response. Confirm the monitored inbox and response commitment with operations. Do not silently substitute the website domain.


## Public entry and account access

| Screen | Status | Page or candidate | Desktop | Mobile | Review and recommended action |
|---|---|---|---|---|---|
| Homepage | Current | `/` | [homepage.png](../designs/desktop/homepage.png) | [homepage.png](../designs/mobile/homepage.png) | Keep the page structure. Validate the clinical example, level labels and linked destinations before launch. |
| Public learning discovery | Candidate | TBD | [learning-discovery.png](../designs/desktop/learning-discovery.png) | [learning-discovery.png](../designs/mobile/learning-discovery.png) | Replace the free-account promise with entitlement-aware copy. Publish only approved listings. This public catalogue differs from signed-in courses. |
| Institutional enquiry | Current | `/institutions/enquiry` | [enquiry.png](../designs/desktop/institution/enquiry.png) | [enquiry.png](../designs/mobile/institution/enquiry.png) | Verify the contact and response promise above. Add validation, submission failure and a truthful confirmation for the enabled delivery mode. |
| Shared sign-in | Current | `/sign-in` | [sign-in.png](../designs/desktop/learner/sign-in.png) | [sign-in.png](../designs/mobile/learner/sign-in.png) | Treat the three entry choices as context only. Preserve one Clerk identity and display only configured providers. |
| Learner sign-up | Current | `/sign-up` | [sign-up.png](../designs/desktop/learner/sign-up.png) | [sign-up.png](../designs/mobile/learner/sign-up.png) | Google and Microsoft buttons depend on provider configuration. Explain that creating an account does not grant course access. |
| Email verification | Variant | `/sign-up` | [auth-states.png](../designs/desktop/learner/auth-states.png) | [auth-state.png](../designs/mobile/learner/auth-state.png) | Only a six-digit verification form is shown. Add invalid, expired and resend states consistent with Clerk. This is not a separate route. |
| Institution sign-in | Variant | `/sign-in` | [institution-sign-in.png](../designs/desktop/institution/institution-sign-in.png) | [sign-in.png](../designs/mobile/institution/sign-in.png) | Reuse shared sign-in with a work context. Show no membership or an organization selector after authentication where applicable. |
| Institution registration | Variant | `/sign-up` | [institution-registration.png](../designs/desktop/institution/institution-registration.png) | [sign-up.png](../designs/mobile/institution/sign-up.png) | Step 1 of 3 shows contact details. Separate identity creation from authorized organization setup. No verification guarantee. |
| Invitation | Current | `/institution/invitations/accept` | [invitation.png](../designs/desktop/invitation.png) | [invitation.png](../designs/mobile/invitation.png) | The image stops at sign-in. Show verified-address mismatch, expired, replaced, revoked, already-used and accepted outcomes without exposing member details. |

## Learner

| Screen | Status | Page or candidate | Desktop | Mobile | Review and recommended action |
|---|---|---|---|---|---|
| Onboarding welcome | Candidate | TBD | [learner-onboarding.png](../designs/desktop/learner/learner-onboarding.png) | [learner-onboard.png](../designs/mobile/learner/learner-onboard.png) | Only step 1 of 4 is pictured. Resolve the remaining steps before promising a fixed sequence. Keep skip available. |
| Dashboard | Planned | `/learn` | [dashboard.png](../designs/desktop/learner/dashboard.png) | [dasboard.png](../designs/mobile/learner/dasboard.png) | Replace streaks and OET targets with real next steps, linked goals and an empty state for new learners (§18). |
| Courses list | Current | `/learn/courses` | [learning.png](../designs/desktop/learner/learning.png) | [learning.png](../designs/mobile/learner/learning.png) | This is a list. Distinguish personal enrollment from assigned work and hide unavailable sources. |
| Course overview | Current | `/learn/courses/[courseId]` | [course-overview.png](../designs/desktop/learner/course-overview.png) | [course-overview.png](../designs/mobile/learner/course-overview.png) | The example is assigned by a hospital. Add personally enrolled, eligible to enroll and unavailable states without promising levels. |
| Lesson viewer | Current | `/learn/courses/[courseId]/lessons/[lessonId]` | [lesson-viewer.png](../designs/desktop/learner/lesson-viewer.png) | [lesson-viewer.png](../designs/mobile/learner/lesson-viewer.png) | The sample is a listening step. Add a text lesson, restricted audio and safe continuation. Avoid completion based on unavailable media. |
| Practice | Current | `/learn/practice` | [practice.png](../designs/desktop/learner/practice.png) | [practice.png](../designs/mobile/learner/practice.png) | The list embeds one multiple-choice item. Separate the activity flow and remove unapproved AI, assignment and level assumptions. |
| Learning goals | Current | `/learn/goals` | [learning-goals.png](../designs/desktop/learner/learning-goals.png) | [learning-goals.png](../designs/mobile/learner/learning-goals.png) | Replace suggested templates, risk flags and task counters with learner-authored goals, linked enrollments and evidence actions. |
| Progress | Current | `/learn/progress` | [progress.png](../designs/desktop/learner/progress.png) | [progress.png](../designs/mobile/learner/progress.png) | Replace B1+, streaks and proficiency charts with sourced evidence, pending processing, unresolved mappings and empty history. |
| Assessment list | Current | `/learn/assessments` | [assessment.png](../designs/desktop/learner/assessment.png) | [assessment.png](../designs/mobile/learner/assessment.png) | Separate private and eligible platform exams. Show resume, limits and history. Suppress sample scores, placement and institutional delivery in Phase 10. |
| Placement introduction | Planned | `/learn/placement` | [placement.png](../designs/desktop/placement.png) | [placement.png](../designs/mobile/placement.png) | Keep the skip option and indicative wording. Reconcile requirements above. The introduction does not cover the actual attempt. |
| Feedback example | Planned | `/learn/assessments/results/[attemptId]` | [feedback.png](../designs/desktop/learner/feedback.png) | [feedback.png](../designs/mobile/learner/feedback.png) | Speaking feedback and B1+ are illustrative. Add pending and released variants with authorized evidence only. Keep receipts separate. |
| Credentials | Planned | `/learn/credentials` | [credentials.png](../designs/desktop/learner/credentials.png) | [credentials.png](../designs/mobile/learner/credentials.png) | Remove the verified placement-level award. Use issuer-aware course completion records only, with no implied public verification. |
| Resource library | Candidate | `/learn/library` | [library.png](../designs/desktop/learner/library.png) | [library.png](../designs/mobile/learner/library.png) | Glossaries, audio and templates illustrate a resource collection. Confirm whether a separate library is needed before adding navigation. |
| Profile and settings | Current | `/learn/settings` | [profile-and-settings.png](../designs/desktop/learner/profile-and-settings.png) | [profile-and-settings.png](../designs/mobile/learner/profile-and-settings.png) | Align with the limited profile and preferences screen. Hide unapproved retakes, catalog options and unsupported account controls. |

## Institution workspace

| Screen | Status | Page or candidate | Desktop | Mobile | Review and recommended action |
|---|---|---|---|---|---|
| Organization dashboard | Current | `/institution` | [dashboard.png](../designs/desktop/institution/dashboard.png) | [dashboard.png](../designs/mobile/institution/dashboard.png) | Seat totals and average levels assume a configured cap and approved evidence. Show only available tenant metrics and authorized actions. |
| Members | Current | `/institution/members` | [members.png](../designs/desktop/institution/members.png) | [members.png](../designs/mobile/institution/members.png) | Map role filters to the six approved roles. Hide unsupported CSV import. Include pending invitations and restricted actions. |
| Cohorts | Current | `/institution/cohorts` | [cohorts.png](../designs/desktop/institution/cohorts.png) | [cohorts.png](../designs/mobile/institution/cohorts.png) | Keep grouping and member counts. Omit behind-status labels and completion percentages until the calculation is defined. |
| Assignments | Current | `/institution/assignments` | [assignments.png](../designs/desktop/institution/assignments.png) | [assignments.png](../designs/mobile/institution/assignments.png) | The desktop form is inline and mobile starts collapsed. Show the expanded mobile form, validation and cancellation. Gate exam assignment. |
| Learning activities | Candidate | `/institution/learning-activities` | [learning-activities.png](../designs/desktop/institution/learning-activities.png) | [learning-activities.png](../designs/mobile/institution/learning-activities.png) | Restrict selection to authorized content. The institution-created tab and future language copy do not approve full course authoring or launch dates. |
| Private examinations | Gated | `/institution/examinations` | [examinations.png](../designs/desktop/institution/examinations.png) | [examinations.png](../designs/mobile/institution/examinations.png) | The list and setup checklist omit the bank, builder and assignment journey. Keep access tenant-scoped for Phase 13. |
| Reports | Planned | `/institution/reports` | [reports.png](../designs/desktop/institution/reports.png) | [reports.png](../designs/mobile/institution/reports.png) | Replace unsupported level distributions with authorized aggregates. Show insufficient data and restricted exports before offering downloads. |
| Organization settings | Candidate | `/institution/settings` | [settings.png](../designs/desktop/institution/settings.png) | [settings.png](../designs/mobile/institution/settings.png) | Email-domain auto-join could bypass membership checks. Omit it until policy exists and restrict role changes. |

## Platform Operations

| Screen | Status | Page or candidate | Desktop | Mobile | Review and recommended action |
|---|---|---|---|---|---|
| Overview | Gated | `/admin` | [overview.png](../designs/desktop/admin/overview.png) | [overview.png](../designs/mobile/admin/overview.png) | Remove the degraded AI language feedback service and unapproved SLA indicators. Show only authorized operational queues. |
| User management | Gated | `/admin/users` | [user-management.png](../designs/desktop/admin/user-management.png) | [user-management.png](../designs/mobile/admin/user-management.png) | Preserve masked identifiers. Logging an export does not authorize it. Gate exports and privileged account actions separately. |
| Organization management | Gated | `/admin/organizations` | [organization-management.png](../designs/desktop/admin/organization-management.png) | [organization-management.png](../designs/mobile/admin/organization-management.png) | Plan and seat figures require policy. Show the review state before a high-impact change takes effect. |
| Curriculum and content | Gated | `/admin/content` | [curriculum-and-content-management.png](../designs/desktop/admin/curriculum-and-content-management.png) | [curriculum-and-content-management.png](../designs/mobile/admin/curriculum-and-content-management.png) | The combined tabs hide two approved editorial boundaries. Separate the curriculum view and restrict contributor intake to approved exam material. |
| Examination governance | Gated | `/admin/examinations` | [examination-governance-management.png](../designs/desktop/admin/examination-governance-management.png) | [examination-governance.png](../designs/mobile/admin/examination-governance.png) | Sample retake intervals are not defaults. Show exact version, requester and independent review for policy changes. |
| Credential management | Gated | `/admin/credentials` | [credential-management.png](../designs/desktop/admin/credential-management.png) | [credential-management.png](../designs/mobile/admin/credential-management.png) | An assessment certificate implies unsupported issuance. Limit to permitted completion records and show reason and required review for revocation. |
| Audit and oversight | Gated | `/admin/audit` | [audit-and-oversight-management.png](../designs/desktop/admin/audit-and-oversight-management.png) | [audit-and-oversight-management.png](../designs/mobile/admin/audit-and-oversight-management.png) | Keep auditor access read-only. Separate the logged export control from any authority to approve or act. |
| Trust and safety | Gated | `/admin/trust-safety` | [trust-and-safety-management.png](../designs/desktop/admin/trust-and-safety-management.png) | [trust-and-safety-management.png](../designs/mobile/admin/trust-and-safety-management.png) | Remove fixed SLA countdowns until agreed. Restrict evidence and separate escalation from enforcement. |
| Activity monitoring | Gated | `/admin/activity` | [activity-monitoring-management.png](../designs/desktop/admin/activity-monitoring-management.png) | [activity-monitoring-management.png](../designs/mobile/admin/activity-monitoring-management.png) | Use aggregate signals. Avoid private answers or learner content in event details. Indicate stale or unavailable signals. |
| Analytics and reporting | Gated | `/admin/analytics` | [analytics-and-reporting-management.png](../designs/desktop/admin/analytics-and-reporting-management.png) | [analytics-and-reporting-management.png](../designs/mobile/admin/analytics-and-reporting-management.png) | Remove average CEFR gain until supported. Suppress identifying breakdowns and restrict exports. |

## Contributor concepts

| Screen | Status | Page or candidate | Desktop | Mobile | Review and recommended action |
|---|---|---|---|---|---|
| Dashboard | Deferred | `/contributor` | [dashboard.png](../designs/desktop/contributor/dashboard.png) | [dashboard.png](../designs/mobile/contributor/dashboard.png) | Do not expose a contributor workspace. |
| Create content | Deferred | `/contributor/content/new` | [create-content.png](../designs/desktop/contributor/create-content.png) | [create-content.png](../designs/mobile/contributor/create-content.png) | A public editor cannot stand in for staff intake. |
| Submissions | Deferred | `/contributor/submissions` | [submissions.png](../designs/desktop/contributor/submissions.png) | [submissions.png](../designs/mobile/contributor/submissions.png) | No public review queue or promised turnaround. |
| Content management | Deferred | `/contributor/content` | [content-management.png](../designs/desktop/contributor/content-management.png) | [content-management.png](../designs/mobile/contributor/content-management.png) | No general publishing controls. |
| Contribution history | Deferred | `/contributor/history` | [contribution-history.png](../designs/desktop/contributor/contribution-history.png) | [contribution-history.png](../designs/mobile/contributor/contribution-history.png) | No public history or contributor profile. |
| Profile and settings | Deferred | `/contributor/settings` | [profile-and-settings.png](../designs/desktop/contributor/profile-and-settings.png) | [profile-and-settings.png](../designs/mobile/contributor/profile-and-settings.png) | No public contributor registration or verification. |

## Design backlog

### Existing pages without a dedicated pair

These are design gaps in existing routes. Create desktop and mobile examples for each layout and component variants for the states. The two builder routes can share one design. A dedicated screenshot is optional under [scope §3.4.1](../scope.md#341-pages-without-complete-ux-pilot-coverage).

| Order | Page | What to draw and why |
|---|---|---|
| 1 | **Exam player** `/learn/assessments/[examinationId]/attempts/[attemptId]` | Show shared material, question, progress, timer or untimed mode, allowed navigation and flags. Keep save status visible on mobile. Include disconnected, retry, stale tab, review, unanswered warning and final confirmation states. Never expose keys. |
| 2 | **Attempt receipt** `/learn/assessments/[examinationId]/history/[attemptId]` | Distinguish manual submission, timeout submission and frozen attempts. Show saved status and timestamps without scores. A frozen attempt must not look submitted. |
| 3 | **Exam instructions** `/learn/assessments/[examinationId]` | Show eligibility, duration, remaining starts, attempt consumption at start, resume instead of duplicate start, unavailable media and denied access. |
| 4 | **Bank index** `/learn/question-banks` | Show private banks, first use, create and edit entry points. Avoid public sharing controls. |
| 5 | **Bank detail** `/learn/question-banks/[bankId]` | Show question list, author editor, version history and retirement. Use a distinct owner-only key editor. Show how editing creates a version without changing past attempts. |
| 6 | **Builder, new** `/learn/assessments/create` | Start with purpose, evaluation intent, sections, shared material and question selection. Validate settings and explain why activation is blocked. |
| 7 | **Builder, edit** `/learn/assessments/[examinationId]/edit` | Reuse the builder with draft changes, exact versions, activation confirmation and existing-attempt protections. |
| 8 | **Learning path** `/learn/learning-path` | Show active goal selection, link learning, prerequisites and a reason for each next step. Distinguish no goal, no linked learning and unavailable dependencies. |
| 9 | **Practice activity** `/learn/practice/[activityId]` | Expand the inline example into a full interaction with per-item feedback where allowed, continuation, completion and inaccessible media. Keep exam review separate. |
| 10 | **Organization creation** `/institution/organizations/new` | Show the signed-in organization form, validation, duplicate submission prevention and successful entry into the tenant. Step 1 of registration covers only the contact. |
| 11 | **Staff authentication** `/admin/sign-in` | Provide the staff-specific sign-in, MFA challenge, denied access and recovery guidance. Preserve the staff boundary on both viewports. |

### Reusable states for the first design sprint

- **Question controls.** Cover single choice, multiple choice, true/false, multiple blanks, matching, ordering, short answer and extended response. Include a keyboard alternative to dragging and a readable narrow-screen layout for shared passages and cases. Audio and spoken response remain structural until media approval.
- **Builder validation.** Personal practice defaults to self-practice and mock exams to evaluated intent. Either can be changed before activation. Only evaluated intent requires complete objective keys. Never imply Phase 10 marking.
- **Attempt lifecycle.** A disconnected timer keeps running. Show the last acknowledged save. At expiry, use acknowledged answers. Explicit revocation or loss of the last qualifying grant at or before the deadline freezes the attempt without submission. Distinguish both reasons. Do not promise unattended production execution while scheduling remains gated.
- **Access and empty states.** Reuse loading, empty, validation, retry, permission loss and successful-save patterns. A valid personal examinations grant alone does not establish platform eligibility. Exact approved publication, rights and learner/version eligibility also apply. Keep private ownership separate.
- **Shared shell.** Design open and closed mobile navigation, current experience, organization selection and focus return. Hide inaccessible links. Include cross-experience switching and notifications only as authorized under §21.6.

### Later work by approval boundary

| Phase | Additional artwork after approval | Existing starting point |
|---|---|---|
| 11 · Evaluation and placement (§17) | Placement progress, skip and resume, self-reported levels, indicative outcome, pending evaluation and released feedback. Add a rubric review form with qualification and access checks. `/institution/evaluations` remains conditional under SPEC-06 and §17.5. | Placement intro and feedback example |
| 12 · Learner journey (§18) | First-use dashboard, no eligible completions, issuer-aware detail, claim form and claim status. Keep self-reported claims distinct from issued records. | Dashboard and credentials |
| 13 · Institutions (§19) | `/institution/assignments/new`, assignment detail, `/institution/cohorts/[cohortId]`, private exam creation and assignment, scoped report filters and learner results index at `/learn/results`. The index is distinct from individual Phase 11 feedback. | Assignments, cohorts, examinations and reports |
| 14A · Operations (§20) | Dedicated `/admin/curriculum` and `/admin/question-banks` views, independent request review at `/admin/approvals` and authorized settings at `/admin/settings`. Include blocked self-approval, second review, rejection and read-only variants. | Combined content screen, governance and audit |
| 14B · Shared and public (§21) | Experience switcher, institution selector and notification menu states. Decide whether public discovery needs a separate page before designing any additional public detail views. | Homepage and discovery |

No public contributor screens need to be created for Release 1. The six references are retained for later review. Narrow staff handling of submitted examination material does not establish a public submission workflow. Do not invent additional onboarding steps, marketing routes or a public credential verifier from the artwork.

## Decisions and handoff

- [Phase 5](decisions/phase-5-foundation-only.md) and [Phase 6](decisions/phase-6-organization-boundaries.md) govern profile limits, tenant roles, grants and invitation handling. Member role editing remains gated.
- [Phase 7](decisions/phase-7-foundation-boundaries.md) separates content and curriculum. Ten staff pairs do not resolve the eight operational areas or the SPEC-26 permission matrix. Preserve independent approval for high-impact actions. Do not add placeholder staff pages.
- [Phase 8](decisions/phase-8-learning-delivery.md), [Phase 9](decisions/phase-9-learning-progress.md) and [Phase 10](decisions/phase-10-examinations.md) govern learning, evidence and exam behavior. The current page map supersedes the old proposed course, assessment and feedback paths.
- Use the design system, existing CSS tokens, Plus Jakarta Sans headings, Inter body text, teal and ink palette, shared shells and shadcn controls. Build one responsive web experience. Preserve approved behavior when applying new artwork. Missing images alone never block an approved page.
- For each implemented change record the route, experience, reference paths or design-system fallback, component, tested viewports and outstanding issues. Check keyboard navigation, visible focus, contrast, labels, zoom, long content and narrow-screen reflow. Retest affected behavior and permissions when replacing references. These are handoff checks, not completed test results.
