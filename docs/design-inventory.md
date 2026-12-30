# VocaClin Release 1 design inventory

23 December 2026 · [Browse all pairs](design-catalogue.md) · [Offline gallery](../designs/index.html) · [Keep, replace and remove](design-comparison.md) · [Decision register](open-decisions.md)

**Start with the route below.** The [scope](../scope.md) and phase decisions govern behavior. The [original design system](../designs/design-system.png) governs the visual language. Use Make for updated layouts and states, then consult the 20 earlier examples only for the details identified in the comparison. Prototype warnings, sample names, preview controls and fictional records do not belong in production copy.

The gallery covers 102 base views and 36 additional states, each at desktop and mobile widths. These include design system samples, proposed workflows and restricted screens. A picture of an unavailable action provides no evidence that its enabled flow is complete or approved. The source labels New, Reference and Variant describe the export.

## Current route map

All 28 `src/app/**/page.tsx` entries in the supplied repository are included. Route groups are omitted. Links open desktop PNGs. The [catalogue](design-catalogue.md) pairs them with mobile images using the same filename under `mobile/`. The notes compare reference coverage with the implementation contract. They do not certify the running pages.

### Current visual-alignment pass

- Scope is the 28 existing routes listed above that belong to reviewed Phase 1–10 screens. This pass does not add deferred routes, prototype-only sample data, unsupported metrics, or backend-dependent workflow states.
- VocaClin-specific shared components now compose (and leave unchanged) the shadcn primitives: `src/components/vocaclin/{button,card,badge,input,textarea,page-heading}.tsx`. The learner pages use these consistent surfaces, actions, status labels, controls, and page headings. Institution routes use the shared responsive `InstitutionShell`; it preserves permission-scoped navigation links and does not replace route authorization.
- Public/authentication, institution, learner, progress, and examination screens are aligned against this inventory and the original `designs/design-system.png`; screen references remain the linked paired desktop/mobile files above. The home and access pages preserve their responsive page-specific composition while sharing the same component language.
- No route access, business rules, data flow, or authorization behavior is changed by the visual pass. Prototype-only timed/recovery, verification, issuance, placement, scoring, or media states remain unavailable until their approved logic exists. Contact-address and response-time conflicts remain unresolved and unchanged.
- `tests/e2e/app-shell.spec.ts` is being kept in sync with the current home-card and VocaClin sign-up labels; route coverage remains unchanged.
- Implementation review is in progress. Final build, browser viewport checks, and remaining protected-route verification are pending; no phase completion status is changed by this UI pass.


### Public and authentication

| Existing route | Reference | Implementation boundary |
|---|---|---|
| `/` | [home](../designs/desktop/shared/home.png) · [discovery](../designs/desktop/shared/discovery.png) | Public entry. Confirm catalogue destinations and sample copy before use. |
| /discovery/search and /learn/search | Public discovery search results | Exact-version public titles with learner shell access. |
| /admin/enquiries | Operations queue | Assigned support and authorized platform administrators with cursor pagination and separate assignment permission. |
| `/institutions/enquiry` | [enquiry](../designs/desktop/shared/enquiry.png) | Form layout only. Reconcile the inbox and delivery promise below. |
| `/sign-in` | [signin](../designs/desktop/shared/signin.png) · [institution-signin](../designs/desktop/institution/institution-signin.png) · [recovery](../designs/desktop/shared/recovery.png) · [session](../designs/desktop/shared/session.png) | One Clerk identity. Context selection never grants membership. |
| `/sign-up` | [signup](../designs/desktop/shared/signup.png) · [verification](../designs/desktop/shared/verification.png) | Provider-owned verification. Preserve configured methods and resend errors. |
| `/admin/sign-in` | [staff-signin](../designs/desktop/admin/staff-signin.png) · [session-staff-expired](../designs/desktop/shared/session-staff-expired.png) · [session-staff-fresh](../designs/desktop/shared/session-staff-fresh.png) | Separate staff entry and MFA. Include denial and recovery. |

### Institution foundations

| Existing route | Reference | Implementation boundary |
|---|---|---|
| `/institution` | [institution-overview](../designs/desktop/institution/institution-overview.png) · [experiences](../designs/desktop/shared/experiences.png) | Use the authorized organization context. Show empty or unavailable data honestly. |
| `/institution/organizations/new` | [institution-registration](../designs/desktop/institution/institution-registration.png) · [registration-step-2](../designs/desktop/institution/registration-step-2.png) | Partial. Reuse identity and organization fields. See proposal boundary below. |
| `/institution/invitations/accept` | [invitation](../designs/desktop/institution/invitation.png) · [invitation-ready](../designs/desktop/institution/invitation-ready.png) · [invitation-mismatch](../designs/desktop/institution/invitation-mismatch.png) · [invitation-retry](../designs/desktop/institution/invitation-retry.png) | Joining is separate from creation. Also see expired, invalid, unverified, revoked and used variants. |
| `/institution/members` | [members](../designs/desktop/institution/members.png) · [institution-invitations](../designs/desktop/institution/institution-invitations.png) · [institution-member-detail](../designs/desktop/institution/institution-member-detail.png) | Partial. Invitation, tenant and role restrictions take precedence over sample actions. |
| `/institution/cohorts` | [cohorts](../designs/desktop/institution/cohorts.png) · [institution-cohort-detail](../designs/desktop/institution/institution-cohort-detail.png) | Use the directory for this route. The detail layout is later work. |
| `/institution/assignments` | [assignments](../designs/desktop/institution/assignments.png) · [institution-assignment-detail](../designs/desktop/institution/institution-assignment-detail.png) | Keep foundation behavior. Expanded assignment workflows belong to Phase 13. |

### Personal learning

| Existing route | Reference | Implementation boundary |
|---|---|---|
| `/learn/settings` | [settings](../designs/desktop/learner/settings.png) | Use the approved profile and preferences subset. This is the canonical settings route. |
| `/learn/courses` | [learning](../designs/desktop/learner/learning.png) | Distinguish available content from personal enrolments. |
| `/learn/courses/[courseId]` | [course](../designs/desktop/learner/course.png) · [course-active](../designs/desktop/learner/course-active.png) · [course-restricted](../designs/desktop/learner/course-restricted.png) · [course-no-access](../designs/desktop/learner/course-no-access.png) · [course-completed](../designs/desktop/learner/course-completed.png) · [course-withdrawn](../designs/desktop/learner/course-withdrawn.png) | Match access and enrolment status to server data. |
| `/learn/courses/[courseId]/lessons/[lessonId]` | [lesson](../designs/desktop/learner/lesson.png) · [media-playback](../designs/desktop/learner/media-playback.png) | Use the text lesson. Never imply completion through unsupported media. |
| `/learn/practice` | [practice](../designs/desktop/learner/practice.png) | Exercise discovery. Keep learner work separate from formal assessments. |
| `/learn/practice/[activityId]` | [practice-activity](../designs/desktop/learner/practice-activity.png) | Single choice example. Add feedback and completion states for supported formats. |
| `/learn/goals` | [goals](../designs/desktop/learner/goals.png) | Personal goals and links only. No unapproved academic defaults. |
| `/learn/progress` | [progress](../designs/desktop/learner/progress.png) | Factual evidence and history. Include pending or unmapped evidence. |
| `/learn/learning-path` | [learning-path](../designs/desktop/learner/learning-path.png) | Goal context and prerequisites. Add missing-link and unavailable-dependency states. |

### Phase 10 examinations

| Existing route | Reference | Implementation boundary |
|---|---|---|
| `/learn/assessments` | [assessment](../designs/desktop/learner/assessment.png) · [private-exams](../designs/desktop/learner/private-exams.png) | Keep private exams distinct from eligible platform delivery. Include history and resume. |
| `/learn/assessments/[examinationId]` | [exam-detail](../designs/desktop/learner/exam-detail.png) | Partial. Example is untimed. Show real limits and eligibility. |
| `/learn/assessments/[examinationId]/attempts/[attemptId]` | [exam-attempt](../designs/desktop/learner/exam-attempt.png) · [exam-choice](../designs/desktop/learner/exam-choice.png) · [exam-review](../designs/desktop/learner/exam-review.png) | Partial. Player and review share a route. Add time, saving and recovery states. |
| `/learn/assessments/[examinationId]/history/[attemptId]` | [exam-submitted](../designs/desktop/learner/exam-submitted.png) · [result-frozen](../designs/desktop/learner/result-frozen.png) | Partial. Distinguish manual, deadline and frozen records. No Phase 10 scoring. |
| `/learn/question-banks` | [question-bank](../designs/desktop/learner/question-bank.png) | Dedicated index missing. The pictured list contains questions inside one bank. |
| `/learn/question-banks/[bankId]` | [question-bank](../designs/desktop/learner/question-bank.png) | Partial. Add objective key editing, versions and retirement. |
| `/learn/assessments/create` | [exam-builder](../designs/desktop/learner/exam-builder.png) | Partial. Show exam settings, grouped material and validation. |
| `/learn/assessments/[examinationId]/edit` | [exam-builder](../designs/desktop/learner/exam-builder.png) · [private-exams](../designs/desktop/learner/private-exams.png) | Reuse creation layout. Add version changes, activation and historical attempt protection. |

### Phase 13 institutional workflows (implemented 2026-12-27)

New routes built by the Phase 13 localized responsive composition. Where no screen-specific mockup existed, the layout follows `designs/design-system.png` and the matching Phase 10/12 institution or learner patterns; those screens are marked as design-system fallbacks below and can be refined against a supplied reference.

| Route | Reference | Implementation boundary |
|---|---|---|
| `/institution/question-banks` | [question-bank](../designs/desktop/learner/question-bank.png) (design-system fallback) | Organization-scoped list; create bank form only for roles with the authoring capability. Separate from personal banks. |
| `/institution/question-banks/[bankId]` | [question-bank](../designs/desktop/learner/question-bank.png) (design-system fallback) | Bank detail with questions; read-only for Teacher, no access for Evaluator/Learner. |
| `/institution/examinations` | [exam-builder](../designs/desktop/learner/exam-builder.png) (design-system fallback) | Organization-owned examinations with lifecycle state (draft/published/retired). |
| `/institution/examinations/create` | [exam-builder](../designs/desktop/learner/exam-builder.png) (design-system fallback) | Authoring form bound to this institution's question banks only. |
| `/institution/examinations/[examinationId]` | [exam-builder](../designs/desktop/learner/exam-builder.png) (design-system fallback) | Detail and lifecycle actions; keys never shown outside the owner editor. |
| `/institution/examinations/[examinationId]/edit` | [exam-builder](../designs/desktop/learner/exam-builder.png) (design-system fallback) | Draft editing; published versions stay immutable. |
| `/institution/cohorts/[cohortId]` | [institution-cohort-detail](../designs/desktop/institution/institution-cohort-detail.png) | Cohort detail with membership controls, role and last-owner restrictions, and contextual link to cohort report. |
| `/institution/reports` | [institution reports reference missing → design-system fallback](../designs/design-system.png) | View-only filter form (`cohortId`, `learnerId`), learner/cohort reports as raw counts with explicit numerator/denominator text. No export/download/share actions. |
| `/institution/members` (extended) | [institution-member-detail](../designs/desktop/institution/institution-member-detail.png) | Role controls authorized by the requester's role, confirmation for privileged changes, last-owner feedback. |
| `/learn/results` | [assessment](../designs/desktop/learner/assessment.png) (design-system fallback) | Learner's own assessment attempts and results; reachable from Assessments and dashboard, no sidebar entry. |

Responsive states created without dedicated mockups (Q27): first-use empty lists, restricted/no-permission states, invalid filter states, past-due labels, pending vs released evaluation states, and role-control confirmation states. Verified unauthenticated redirect and sign-in responsiveness in the browser; authenticated screen verification remains outstanding (see `scope.md` §19.7).

## Design backlog

### Fix first

1. **Timed attempt and recovery.** The preview says answers disappear on reload. The [Phase 10 contract](decisions/phase-10-examinations.md) persists acknowledged answers. Design saving, saved, disconnected, retry, stale-tab conflict, navigation limits, unanswered review and confirmation. Keep the timer and last acknowledged save visible on mobile. Preserve question order and position when resuming.
2. **Instructions and receipt.** Show attempts consumed at start, resume, remaining starts, eligibility denial and unavailable media. A timed disconnection does not stop the clock. Show deadline submission using saved answers, separately from a manual submission. Explicit revocation or the first loss of continuous qualifying access at or before the deadline freezes without submission. Distinguish the reasons. Do not promise a production scheduler while APP-05, APP-06 and SPEC-25 remain open.
3. **Personal bank and builder.** The example edits written questions and a private draft. Add single and multiple choice, true/false, blanks, matching, ordering, short and extended response variants. Keep objective keys confined to the owner editor. Practice defaults to self-practice and mock to evaluated intent. Both are changeable before activation. Only evaluated intent requires complete objective keys. Add settings, sections, shared passages and cases, immutable version selection, validation and activation. Audio and spoken responses remain structural. No keys in delivery or marking here.
4. **Institution setup.** Use the same identity for an authorized representative and preserve the distinct invitation route. Design country-specific fields for future expansion. For Release 1 show India only for organization setup and direct other countries to enquiry. This restriction does not extend to learners. The [evidence example](../designs/desktop/institution/registration-step-3.png) labels an authorization letter required. Treat it and the alternative correction, review, rejection and activation states as proposals. [Phase 6](decisions/phase-6-organization-boundaries.md) does not require formal verification. Keep those steps out of the enabled path pending a separate decision. Do not infer proof requirements, MFA timing, permissions or activation from the mockups.
5. **Contact and public copy.** The Make homepage and enquiry show `care@vocaclin.cv`. The supplied `src/components/public/institution-enquiry-page.tsx` uses `hello@vocaclin.com` and promises a response within two working days. Phase 14B removes unconfirmed addresses and response promises pending verification. Show truthful delivery, validation and failure states. Never promise access from registration alone.

### Create or extend next

| Priority | Deliverable | Reason |
|---|---|---|
| 1 | Private bank index with first use, create, rename and multiple banks | The current question list cannot show selection between banks. Reuse the detail editor. |
| 2 | Timed and interrupted attempt, terminal receipts and builder variants above | Missing states affect whether learners know their work is saved and whether an attempt was submitted. |
| 3 | Organization setup without an evidence gate, invitation success and replacement, scoped empty directories | The proposal and restricted examples cannot substitute for the enabled foundation. |
| 4 | Responsive state sheet for empty, loading, failure, denied, focus return, long names and narrow navigation | Single static captures cannot demonstrate transitions or keyboard behavior. Include empty learning paths and practice feedback. |

### Later work by approval boundary

| Phase | Existing visual starting point | Remaining work and restrictions |
|---|---|---|
| 11 · §17 | `/learn/assessments/results/[attemptId]`; placement and `/institution/evaluations` deferred | The result-detail route implements pending/released/corrected lifecycle for the approved deterministic objective core. Placement is deferred until SPEC-07 and owned-goal requirements are resolved. Human evaluator qualification, permissions and screen remain blocked by SPEC-06/SPEC-26; AI assistance remains blocked by SPEC-15/LEG-05. |
| 12 · §18 | `/learn` and `/learn/credentials` | Add first use, no eligible completions, issuer-aware detail and external claim states. Preserve course completion boundaries. No verified placement award or public verifier. |
| 13 · §19 | `/institution/assignments/new`, `/institution/cohorts/[cohortId]`, `/institution/reports`, `/learn/results` | Implemented 2026-12-27 with the localized responsive composition above. Assignment detail, scoped exam authoring, publication, delivery, insufficient data and export restrictions are present; screens lacking a dedicated mockup use the design-system fallback. Institution-created full courses remain deferred and authenticated visual verification is still pending a signed-in session. |
| 14A · §20 | [Operations collection](design-catalogue.md#platform-operations-37-pairs) | Map staff access to the approved functional areas under SPEC-26. Add real authorized queues and read-only, denied, blocked self-approval, independent review and rejection states. Staff material intake depends on SPEC-22. Exclude the public contributor workspace. |
| 14B · §21 | Discovery, notifications, experience switcher, search and session examples | Confirm authorized destinations and cross-experience visibility. Library, onboarding, privacy, search and institution settings examples do not create new routes. |

### Staff route guide

These are planned mappings from §20.7. Only staff sign-in appears in the current page list. Editorial examples and detail panels may reuse a parent route. Confirm routing before implementation.

| Planned path | Starting point |
|---|---|
| `/admin` | [operations-overview](../designs/desktop/admin/operations-overview.png) |
| `/admin/users` | [operations-users](../designs/desktop/admin/operations-users.png) |
| `/admin/organizations` | [operations-organizations](../designs/desktop/admin/operations-organizations.png) |
| `/admin/content` | [content](../designs/desktop/admin/content.png) · [curriculum](../designs/desktop/admin/curriculum.png) |
| `/admin/examinations` | [operations-exams](../designs/desktop/admin/operations-exams.png) |
| `/admin/credentials` | [credential-management](../designs/desktop/admin/credential-management.png) |
| `/admin/trust-safety` | [operations-safety](../designs/desktop/admin/operations-safety.png) |
| `/admin/activity` | [operations-activity](../designs/desktop/admin/operations-activity.png) |
| `/admin/analytics` | [operations-analytics](../designs/desktop/admin/operations-analytics.png) |
| `/admin/audit` | [operations-audit](../designs/desktop/admin/operations-audit.png) |
| `/admin/approvals` | [operations-approvals](../designs/desktop/admin/operations-approvals.png) |
| `/admin/settings` | [ops-platform-config](../designs/desktop/admin/ops-platform-config.png) |

## Decisions and handoff

- [Phase 5](decisions/phase-5-foundation-only.md) and [Phase 6](decisions/phase-6-organization-boundaries.md) govern profile limits, tenant roles, grants and invitation handling. Member role editing remains gated.
- [Phase 7](decisions/phase-7-foundation-boundaries.md) separates content and curriculum. Ten staff pairs do not resolve the eight operational areas or the SPEC-26 permission matrix. Preserve independent approval for high-impact actions. Do not add placeholder staff pages.
- [Phase 8](decisions/phase-8-learning-delivery.md), [Phase 9](decisions/phase-9-learning-progress.md) and [Phase 10](decisions/phase-10-examinations.md) govern learning, evidence and exam behavior. The current page map supersedes the old proposed course, assessment and feedback paths.
- Use the design system, existing CSS tokens, Plus Jakarta Sans headings, Inter body text, teal and ink palette, shared shells and shadcn controls. Build one responsive web experience. Preserve approved behavior when applying new artwork. Missing images alone never block an approved page.
- For each implemented change record the route, experience, reference paths or design-system fallback, component, tested viewports and outstanding issues. Check keyboard navigation, visible focus, contrast, labels, zoom, long content and narrow-screen reflow. Retest affected behavior and permissions when replacing references. These are handoff checks, not completed test results.

The editorial workspace now links to /admin/content/new, /admin/content/reference-data and /admin/content/curricula. The new forms compose AdminShell and AdminSection with existing inputs, labels and buttons. The design-system fallback uses the desktop and mobile content and curriculum references. Authenticated viewport verification is pending.

The reviewer workspace /admin/content/reviewers uses the staff administration shell and design-system forms. Managers see the verification controls. Content & Academic Admins see their own records. Signed-in viewport checks remain pending.

The content workspace links to /admin/content/competencies. It uses the existing administration cards and labelled forms for competency proposals and mapping revisions. Authenticated responsive checks are pending.

The platform examination authoring routes reuse the question-bank editor and examination builder in the staff shell. The existing learner and institution editor references supplement the design system. The examination detail links to the separate exact-version governance page. Authenticated browser verification remains manual.

The institution application, settings, support and appeal screens use the existing workspace components. The restricted account appeal page omits the workspace shell. Privacy and pilot access use the learner shell. Staff review uses the existing administration and approval screens.

The existing staff settings page includes a transactional delivery review panel. The panel projects only category, status, attempt count, date and hashed reference. Recovery controls require the designated capability.

Phase 15 extends the existing profile form with optional personalization and the Approval Center with capacity and examination eligibility requests. These use existing form and section components. The signed-in review should exercise both desktop and mobile layouts.

The existing /admin/content/new and /admin/content/[versionId] screens now use the same admin form layout for structured activities and protected evaluation previews.

The existing examination and privacy screens now include practice draft controls and profile retention actions. Both use the existing staff shell, form controls and section layout.

The final Phase 15 pass extends existing staff user, reviewer, curriculum, competency, privacy, case and settings screens. It uses the staff shell, existing form components, native grouped choices and responsive layouts. Learner privacy uses the existing settings shell. Check keyboard navigation, focus, screen-reader labels and narrow layouts during signed-in acceptance.

Phase 16 extends the public home and enquiry experience through the existing shell, design tokens and public footer. The new company, product, insights, careers, contact, partner, testimonial, FAQ and legal routes use the shared desktop and mobile home references and design system.

The legal routes use the shared public heading and cards, with a responsive table of contents and return links. Registration and account settings use the shared legal links.
