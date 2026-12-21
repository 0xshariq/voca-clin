# Design inventory and route mapping

This is a Phase 0 working inventory of the supplied UX Pilot website designs. `scope.md` determines Release 1 functionality; a mockup alone never authorizes a feature. The 34 learner, institution, contributor and Platform Operations screens have paired desktop/mobile references. Additional public website references have since been added: homepage (desktop/mobile), sign-in, sign-up, institutional enquiry and an authentication-state overview (desktop-only). These are responsive website references, not native mobile applications. The current public routes are `/`, `/sign-in`, `/sign-up` and `/institutions/enquiry`; treat the desktop-only references as the source of truth and adapt them responsively where no mobile image exists.

`designs/design-system.png` is the visual source of truth. It specifies the VocaClin teal brand color, Ink/Soft Teal/Canvas surfaces, typography (Plus Jakarta Sans headings and Inter body), spacing, component states, accessible contrast/focus, experience-specific navigation, privacy and responsive behavior. Use it alongside the screen reference; do not invent an incompatible visual language.

## Proposed Release 1 route mapping

Routes below are proposed URL targets (route-group names do not appear in URLs), mapped from screen labels and the existing route-group roots. They must be approved before route implementation. The Phase 8 learner routes listed below have since been confirmed as recorded in `decisions/phase-8-learning-delivery.md`; all other proposed routes remain subject to review.

| Experience | Design screen | Desktop file | Mobile file | Proposed route | Release 1 treatment |
|---|---|---|---|---|---|
| Learner | Dashboard | `desktop/learner/dashboard.png` | `mobile/learner/dasboard.png` | `/learn` | R1 learner home; mobile filename typo noted below |
| Learner | Learning goals | `desktop/learner/learning-goals.png` | `mobile/learner/learning-goals.png` | `/learn/goals` | R1 |
| Learner | Library | `desktop/learner/library.png` | `mobile/learner/library.png` | `/learn/library` | R1, available platform-owned learning/examination discovery only |
| Learner | Learning | `desktop/learner/learning.png` | `mobile/learner/learning.png` | `/learn/courses/[courseId]` | R1 course/lesson delivery; Phase 8 routes confirmed below |
| Learner | Practice | `desktop/learner/practice.png` | `mobile/learner/practice.png` | `/learn/practice` | R1 practice |
| Learner | Assessment | `desktop/learner/assessment.png` | `mobile/learner/assessment.png` | `/learn/assessments/[assessmentId]` | R1 assessment attempt; confirm exam versus placement semantics |
| Learner | Feedback | `desktop/learner/feedback.png` | `mobile/learner/feedback.png` | `/learn/results/[attemptId]` | R1 result/feedback; result route convention TBD |
| Learner | Progress | `desktop/learner/progress.png` | `mobile/learner/progress.png` | `/learn/progress` | R1 skill-wise evidence/progress |
| Learner | Credentials | `desktop/learner/credentials.png` | `mobile/learner/credentials.png` | `/learn/credentials` | R1 course-completion records only; no proficiency credential issuance |
| Learner | Profile and settings | `desktop/learner/profile-and-settings.png` | `mobile/learner/profile-and-settings.png` | `/learn/settings` | R1 account/profile/settings; exact profile split TBD |
| Institution | Dashboard | `desktop/institution/dashboard.png` | `mobile/institution/dashboard.png` | `/institution` | R1 institution home |
| Institution | Members | `desktop/institution/members.png` | `mobile/institution/members.png` | `/institution/members` | R1 membership/roles within approved permissions |
| Institution | Cohorts | `desktop/institution/cohorts.png` | `mobile/institution/cohorts.png` | `/institution/cohorts` | R1 basic cohort management |
| Institution | Assignments | `desktop/institution/assignments.png` | `mobile/institution/assignments.png` | `/institution/assignments` | R1 platform learning/exam assignments |
| Institution | Learning activities | `desktop/institution/learning-activities.png` | `mobile/institution/learning-activities.png` | `/institution/learning-activities` | R1 authorized aggregated learner/cohort activity |
| Institution | Examinations | `desktop/institution/examinations.png` | `mobile/institution/examinations.png` | `/institution/examinations` | R1 private exam creation/assignment/results |
| Institution | Reports | `desktop/institution/reports.png` | `mobile/institution/reports.png` | `/institution/reports` | R1 basic authorized reports |
| Institution | Settings | `desktop/institution/settings.png` | `mobile/institution/settings.png` | `/institution/settings` | R1 organization settings |
| Platform Operations | Overview | `desktop/admin/overview.png` | `mobile/admin/overview.png` | `/admin` | R1 staff workspace; role-specific information and permissions required |
| Platform Operations | User management | `desktop/admin/user-management.png` | `mobile/admin/user-management.png` | `/admin/users` | R1 operational workflow; exact staff role/access matrix governs |
| Platform Operations | Organization management | `desktop/admin/organization-management.png` | `mobile/admin/organization-management.png` | `/admin/organizations` | R1 operational workflow |
| Platform Operations | Curriculum and content management | `desktop/admin/curriculum-and-content-management.png` | `mobile/admin/curriculum-and-content-management.png` | `/admin/content` | R1 controlled content lifecycle |
| Platform Operations | Examination governance | `desktop/admin/examination-governance-management.png` | `mobile/admin/examination-governance.png` | `/admin/examinations` | R1 governance of platform-owned exams/content; verify eight-area grouping |
| Platform Operations | Credential management | `desktop/admin/credential-management.png` | `mobile/admin/credential-management.png` | `/admin/credentials` | R1 issuer-aware course-completion records; no proficiency credential issuance |
| Platform Operations | Audit and oversight | `desktop/admin/audit-and-oversight-management.png` | `mobile/admin/audit-and-oversight-management.png` | `/admin/audit` | R1 independent, read-only oversight; privacy boundaries apply |
| Platform Operations | Trust and safety | `desktop/admin/trust-and-safety-management.png` | `mobile/admin/trust-and-safety-management.png` | `/admin/trust-safety` | R1 governed case workflow; role and dual-approval controls apply |
| Platform Operations | Activity monitoring | `desktop/admin/activity-monitoring-management.png` | `mobile/admin/activity-monitoring-management.png` | `/admin/activity` | R1 operations; purpose/access and private-data safeguards TBD |
| Platform Operations | Analytics and reporting | `desktop/admin/analytics-and-reporting-management.png` | `mobile/admin/analytics-and-reporting-management.png` | `/admin/analytics` | R1 privacy-guarded operational analytics |

**Phase 8 route decision (2026-12-17):** Learning discovery uses `/learn/courses`; the learning screen is `/learn/courses/[courseId]`, lesson delivery is `/learn/courses/[courseId]/lessons/[lessonId]`, and practice uses `/learn/practice` with activity interactions at `/learn/practice/[activityId]`. These routes use the approved inventory paths; this decision does not approve any unlisted learner routes.

**Phase 9 route decision (2026-12-19):** The product owner approved `/learn/goals`, `/learn/progress` and `/learn/learning-path` for generic learner-authored goals, factual source evidence and explainable prerequisite-aware paths. Both `desktop/learner/` and `mobile/learner/` supply `learning-goals.png` and `progress.png`. Use their shell and layout cues. Goal templates, skill catalogs, completion bars, levels, streaks and achievements shown in the mockups are outside the approved behavior. Only `/learn/learning-path` lacks a dedicated image and uses the shared learner shell and design system. This approval does not authorize catalog values, proficiency claims, goal completion, media-derived evidence, institutional reporting or any deferred capability. See [the Phase 9 decision record](./decisions/phase-9-learning-progress.md).

## Later-release or conditional concepts

These six contributor screens are present in both device folders, but the R1 scope explicitly excludes public contributor registration, verification, profiles, public discovery and general publishing. Do not implement them as a public contributor portal in R1. R1 includes only narrow administrator-side handling of contributor-submitted examination material; the intake mechanism and eligibility remain open. Whether any staff-only workflow can reuse part of a contributor design requires product review.

| Experience | Design screen | Desktop file | Mobile file | Candidate route | Release 1 treatment |
|---|---|---|---|---|---|
| Contributor | Dashboard | `desktop/contributor/dashboard.png` | `mobile/contributor/dashboard.png` | `/contributor` | Defer public experience |
| Contributor | Create content | `desktop/contributor/create-content.png` | `mobile/contributor/create-content.png` | `/contributor/content/new` | Defer public submission UI; staff intake method open |
| Contributor | Submissions | `desktop/contributor/submissions.png` | `mobile/contributor/submissions.png` | `/contributor/submissions` | Defer public contributor workflow |
| Contributor | Content management | `desktop/contributor/content-management.png` | `mobile/contributor/content-management.png` | `/contributor/content` | Defer public publishing/management |
| Contributor | Contribution history | `desktop/contributor/contribution-history.png` | `mobile/contributor/contribution-history.png` | `/contributor/history` | Defer public contributor profile/history |
| Contributor | Profile and settings | `desktop/contributor/profile-and-settings.png` | `mobile/contributor/profile-and-settings.png` | `/contributor/settings` | Defer public contributor account experience |

The 10 Platform Operations screens above are candidates, not confirmation of the eight functional areas in the scope. Grouping, route consolidation and role-specific access must be reconciled with the approved Platform Operations requirements. The added public/authentication references close the earlier visual-reference gap for the homepage, sign-in, sign-up and institutional enquiry screens; they do not authorize authentication, email delivery, or enquiry submission behavior. Those behaviors remain outside Phase 1 and require their planned implementation phases and approvals.

## Public Release 1 references

| Screen | Desktop file | Mobile file | Route/use |
|---|---|---|---|
| Homepage | `desktop/homepage.png` | `mobile/homepage.png` | `/` |
| Sign-in | `desktop/sign-in.png` | Not supplied | `/sign-in`; adapt the desktop reference responsively |
| Sign-up | `desktop/sign-up.png` | Not supplied | `/sign-up`; adapt the desktop reference responsively |
| Institutional enquiry | `desktop/institution-enquiry.png` | Not supplied | `/institutions/enquiry`; adapt the desktop reference responsively |
| Authentication states | `desktop/authentication-states.png` | Not supplied | Reference for later auth-state workflows; not a standalone route |

## Additional desktop references in the December snapshot

| Supplied file | Review against | Boundary |
|---|---|---|
| `desktop/learning-discovery.png` | Phase 8 courses and practice | The mockup does not approve free access or sample listings. |
| `desktop/learner/invitation.png` | Phase 6 invitation acceptance and Phase 13 workflows | Compare with the existing institution acceptance route before adding any route. |
| `desktop/learner/onboarding.png` | Profile foundation and goal decision | No goal/catalog approval implied. |
| `desktop/learner/placement.png` | Phase 11 placement | SPEC-07 still governs interpretation. |

## Inventory audit

- Desktop: 43 screen files (10 admin, 6 contributor, 8 institution, 13 learner, 5 public/auth references and learning discovery).
- Mobile: 35 screen files (10 admin, 6 contributor, 8 institution, 10 learner, 1 public homepage).
- Paired logical screen count: 35 (the original 34 experience screens plus homepage); eight additional desktop-only references including the four listed above.
- Filename mismatches: mobile admin examination governance omits `-management`; mobile learner dashboard is `dasboard.png` (typo). Preserve these supplied filenames unless assets are deliberately renamed.
- No separate native app screens identified; mobile files are responsive website references.

## Pages without a matching mockup

The counts describe supplied images, not the number of required pages. Follow [scope §3.4.1](../scope.md#341-pages-without-complete-ux-pilot-coverage). Complete approved pages with the design system even if no more UX Pilot designs arrive. For example, use the closest learning screen and shared controls for a lesson state absent from the references. Preserve restricted media behavior.

When recording delivery, add the route, experience, reference paths or “design system only”, related component or screen, tested viewports and outstanding functional issues. If a later design is adopted, update that entry and retest the changed page. A missing mockup does not create a pending redesign obligation.

## Review gates

Product owner must approve route names, feature mapping, R1/later grouping, scope of additional public workflows and reconciliation of 10 admin designs with eight approved operational areas. Accessibility compliance target and formal legal/academic content approval remain open in `open-decisions.md`. Until approved, this inventory is a Phase 0 proposal, not a screen implementation mandate.

**Phase 7 route decision (2026-12-10):** The product owner approved separate `/admin/content` and `/admin/curriculum` route boundaries for editorial screens. The screens themselves remain deferred until the Platform Operations permission matrix is approved; this route decision does not authorize protected UI or infer staff permissions.

## Phase 10 approved learner workflows, 21 December 2026

Desktop and mobile learner assessment references inform `/learn/assessments` discovery and history. Placement, score examples and sample listings are excluded. The approved detail path is `/learn/assessments/[examinationId]`. Its children are `edit`, `attempts/[attemptId]` for delivery, review and submission, and `history/[attemptId]` for acknowledgement and status. Personal creation uses `/learn/assessments/create`. Private authoring uses `/learn/question-banks` and `/learn/question-banks/[bankId]`. Unillustrated states use the learner shell, design tokens and shadcn controls. Both admin routes are reserved with no placeholder.
