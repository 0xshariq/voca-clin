# VocaClin · Release 1 export catalogue

23 December 2026 · [Open the offline gallery](../designs/index.html) · [File manifest](../designs/manifest.csv)

Extract the ZIP before opening the gallery in a browser. Search by title or file name, filter by experience or collection and open any pair. The gallery tiles show only the top of each page. Select a tile for the full pages, then open either PNG to inspect native resolution. Arrow keys navigate the filtered pairs.

Use **With earlier layout** to find the 20 comparisons. Open a pair and switch between **Earlier layout** and **Return to Make**. The [route map](design-inventory.md) explains implementation limits.

## Export coverage

| Collection | Pairs | Purpose |
|---|---:|---|
| New | 59 | All names in the Make source's release-design-inventory.ts, including gated states |
| Reference | 43 | Remaining named views and workspace sections, including the design system |
| Variant | 36 | Additional setup, invitation, course, session, practice and exam states |
| **Total** | **138** | **276 lossless full-page PNGs** |

The source exposes 86 picker entries. Three entries are workspaces that can switch between eight institution sections, nine operations sections and two editorial sections. Expanding those gives 102 views before the extra states. The 17 reported fixes are audit findings and do not add 17 screens. Of the 47 earlier pairs, 20 remain as supplementary layouts. See the [comparison](design-comparison.md).

## Rendering and use

- Source recorded by the exporter was code.zip from Figma Make. A temporary React build loaded local Inter and Plus Jakarta Sans, selected the existing views and sample states, and hid the outer canvas controls. In-screen sample notices and controls are deliberately preserved. No live credentials, data or production services were used.
- Desktop uses 1440 × 900 CSS pixels. Mobile uses 390 × 844 CSS pixels. Both use a 4× device scale and expand vertically to fit the document. These are local Chromium renders. Exact line wrapping can differ from the hosted preview.
- The attempt and review examples use a started sample attempt and fictional draft answers. The lesson uses active enrollment. Organization setup includes intermediate steps and application outcomes. State variants are selected examples, not an exhaustive traversal of every possible combination.
- Use the full PNGs under designs/desktop and designs/mobile for implementation reference. The smaller WebP files are gallery thumbnails. The selected earlier layouts retain their original paths. Keep static references out of the production public assets.
- The exporter recorded a layout correction. invitation-ready and invitation-retry use a 16px checkmark on both layouts. The original unsized SVG widened the 390px mobile page to 484px. Apply the size-4 class alongside shrink-0 on the verification icon in InvitationAcceptance if updating the prototype. The original ZIP was left untouched.
- For the two registration error examples and invitation retry, the matching local action was triggered before capture so the actual message is visible.
- The manifest lists identifiers, dimensions, state inputs and SHA-256 checksums. The reference labels describe the supplied prototype and do not confer release approval. The implementation scope and recorded product decisions govern.

## Remaining design checks

1. The attempt player demonstrates an untimed exercise. The example does not establish timed expiry, disconnected recovery, stale-save handling or every supported question type. The personal editor illustrates written responses. Check these against the Phase 10 contracts before coding.
2. Several evaluation, placement, credential, media and staff destinations display access restrictions or unavailable states. A matching destination alone cannot validate the complete workflow.
3. The institution examples demonstrate India-only setup and proposed review states. Verify evidence requirements and activation policy separately. The public contact shown is care@vocaclin.cv. Confirm delivery before launch.
4. The export verifies file coverage, dimensions and rendering. It is not an interactive acceptance test, a permissions audit or an accessibility certification.

## Public and shared (15 pairs)

| Screen | Collection | Desktop | Mobile |
|---|---|---|---|
| Homepage | Reference | [5760 × 9536](../designs/desktop/shared/home.png) | [1560 × 14408](../designs/mobile/shared/home.png) |
| Institutional enquiry | Reference | [5760 × 4588](../designs/desktop/shared/enquiry.png) | [1560 × 8324](../designs/mobile/shared/enquiry.png) |
| Learning discovery | Reference | [5760 × 5312](../designs/desktop/shared/discovery.png) | [1560 × 10384](../designs/mobile/shared/discovery.png) |
| Public discovery search results | New | [5760 × 4880](../designs/desktop/shared/public-discovery-search.png) | [1560 × 8444](../designs/mobile/shared/public-discovery-search.png) |
| Notifications | New | [5760 × 3600](../designs/desktop/shared/notifications.png) | [1560 × 4072](../designs/mobile/shared/notifications.png) |
| Learner sign-in | Reference | [5760 × 3804](../designs/desktop/shared/signin.png) | [1560 × 4168](../designs/mobile/shared/signin.png) |
| Learner sign-up | Reference | [5760 × 3600](../designs/desktop/shared/signup.png) | [1560 × 3376](../designs/mobile/shared/signup.png) |
| Verification and provider return | New | [5760 × 3600](../designs/desktop/shared/verification.png) | [1560 × 3376](../designs/mobile/shared/verification.png) |
| Account recovery | New | [5760 × 3600](../designs/desktop/shared/recovery.png) | [1560 × 3376](../designs/mobile/shared/recovery.png) |
| Session warning and reauthentication | New | [5760 × 3600](../designs/desktop/shared/session.png) | [1560 × 3376](../designs/mobile/shared/session.png) |
| Experience and institution switching | New | [5760 × 3600](../designs/desktop/shared/experiences.png) | [1560 × 3976](../designs/mobile/shared/experiences.png) |
| Session · learner-expired | Variant | [5760 × 3600](../designs/desktop/shared/session-learner-expired.png) | [1560 × 3376](../designs/mobile/shared/session-learner-expired.png) |
| Session · staff-warning | Variant | [5760 × 3600](../designs/desktop/shared/session-staff-warning.png) | [1560 × 3376](../designs/mobile/shared/session-staff-warning.png) |
| Session · staff-expired | Variant | [5760 × 3600](../designs/desktop/shared/session-staff-expired.png) | [1560 × 3376](../designs/mobile/shared/session-staff-expired.png) |
| Session · staff-fresh | Variant | [5760 × 3600](../designs/desktop/shared/session-staff-fresh.png) | [1560 × 3376](../designs/mobile/shared/session-staff-fresh.png) |

## Learner (38 pairs)

| Screen | Collection | Desktop | Mobile |
|---|---|---|---|
| Learner dashboard | Reference | [5760 × 4820](../designs/desktop/learner/dashboard.png) | [1560 × 7388](../designs/mobile/learner/dashboard.png) |
| Learning Goals | Reference | [5760 × 4076](../designs/desktop/learner/goals.png) | [1560 × 7452](../designs/mobile/learner/goals.png) |
| Learning | Reference | [5760 × 3600](../designs/desktop/learner/learning.png) | [1560 × 3672](../designs/mobile/learner/learning.png) |
| Course overview | Reference | [5760 × 4528](../designs/desktop/learner/course.png) | [1560 × 5828](../designs/mobile/learner/course.png) |
| Lesson viewer | Reference | [5760 × 5548](../designs/desktop/learner/lesson.png) | [1560 × 7788](../designs/mobile/learner/lesson.png) |
| Practice | Reference | [5760 × 3600](../designs/desktop/learner/practice.png) | [1560 × 3920](../designs/mobile/learner/practice.png) |
| Library | Reference | [5760 × 3600](../designs/desktop/learner/library.png) | [1560 × 4652](../designs/mobile/learner/library.png) |
| Progress | Reference | [5760 × 3884](../designs/desktop/learner/progress.png) | [1560 × 5556](../designs/mobile/learner/progress.png) |
| Learner credentials | Reference | [5760 × 3600](../designs/desktop/learner/credentials.png) | [1560 × 3536](../designs/mobile/learner/credentials.png) |
| Credential detail and status history | New | [5760 × 3600](../designs/desktop/learner/learner-credential-detail.png) | [1560 × 3772](../designs/mobile/learner/learner-credential-detail.png) |
| Institution and external credential claims | New | [5760 × 3600](../designs/desktop/learner/learner-credential-claims.png) | [1560 × 4244](../designs/mobile/learner/learner-credential-claims.png) |
| Assessment | Reference | [5760 × 3780](../designs/desktop/learner/assessment.png) | [1560 × 6664](../designs/mobile/learner/assessment.png) |
| Examination Detail | New | [5760 × 3600](../designs/desktop/learner/exam-detail.png) | [1560 × 3912](../designs/mobile/learner/exam-detail.png) |
| Attempt Player | New | [5760 × 3600](../designs/desktop/learner/exam-attempt.png) | [1560 × 5180](../designs/mobile/learner/exam-attempt.png) |
| Review & Submit | New | [5760 × 3708](../designs/desktop/learner/exam-review.png) | [1560 × 4776](../designs/mobile/learner/exam-review.png) |
| Personal-private Examination List | New | [5760 × 3600](../designs/desktop/learner/private-exams.png) | [1560 × 4276](../designs/mobile/learner/private-exams.png) |
| Examination Builder | New | [5760 × 3908](../designs/desktop/learner/exam-builder.png) | [1560 × 6204](../designs/mobile/learner/exam-builder.png) |
| Private Question Bank | New | [5760 × 4100](../designs/desktop/learner/question-bank.png) | [1560 × 5316](../designs/mobile/learner/question-bank.png) |
| Placement (gated) | Reference | [5760 × 3600](../designs/desktop/learner/placement.png) | [1560 × 3376](../designs/mobile/learner/placement.png) |
| Feedback (gated) | Reference | [5760 × 3600](../designs/desktop/learner/feedback.png) | [1560 × 3376](../designs/mobile/learner/feedback.png) |
| Placement introduction, skip and self-report | New | [5760 × 3600](../designs/desktop/learner/placement-introduction.png) | [1560 × 3756](../designs/mobile/learner/placement-introduction.png) |
| Placement progress and results | New | [5760 × 3600](../designs/desktop/learner/placement-progress.png) | [1560 × 3528](../designs/mobile/learner/placement-progress.png) |
| Results list | New | [5760 × 3600](../designs/desktop/learner/learner-results.png) | [1560 × 3376](../designs/mobile/learner/learner-results.png) |
| Result detail and correction history | New | [5760 × 3600](../designs/desktop/learner/learner-result-detail.png) | [1560 × 3576](../designs/mobile/learner/learner-result-detail.png) |
| Learner onboarding | Reference | [5760 × 3600](../designs/desktop/learner/onboarding.png) | [1560 × 4596](../designs/mobile/learner/onboarding.png) |
| Profile & Settings | Reference | [5760 × 5792](../designs/desktop/learner/settings.png) | [1560 × 5908](../designs/mobile/learner/settings.png) |
| Learning path and prerequisites | New | [5760 × 3600](../designs/desktop/learner/learning-path.png) | [1560 × 4208](../designs/mobile/learner/learning-path.png) |
| Privacy, consent and data requests | New | [5760 × 3600](../designs/desktop/learner/privacy-requests.png) | [1560 × 3944](../designs/mobile/learner/privacy-requests.png) |
| Authorized media playback | New | [5760 × 3600](../designs/desktop/learner/media-playback.png) | [1560 × 3556](../designs/mobile/learner/media-playback.png) |
| Course · active | Variant | [5760 × 5144](../designs/desktop/learner/course-active.png) | [1560 × 6324](../designs/mobile/learner/course-active.png) |
| Course · no-access | Variant | [5760 × 4528](../designs/desktop/learner/course-no-access.png) | [1560 × 5736](../designs/mobile/learner/course-no-access.png) |
| Course · restricted | Variant | [5760 × 4528](../designs/desktop/learner/course-restricted.png) | [1560 × 5828](../designs/mobile/learner/course-restricted.png) |
| Course · withdrawn | Variant | [5760 × 4616](../designs/desktop/learner/course-withdrawn.png) | [1560 × 5828](../designs/mobile/learner/course-withdrawn.png) |
| Course · completed | Variant | [5760 × 4288](../designs/desktop/learner/course-completed.png) | [1560 × 5496](../designs/mobile/learner/course-completed.png) |
| Practice · Handover | Variant | [5760 × 3600](../designs/desktop/learner/practice-activity.png) | [1560 × 3376](../designs/mobile/learner/practice-activity.png) |
| Attempt · Choice question | Variant | [5760 × 3600](../designs/desktop/learner/exam-choice.png) | [1560 × 5572](../designs/mobile/learner/exam-choice.png) |
| Attempt · Submitted | Variant | [5760 × 3600](../designs/desktop/learner/exam-submitted.png) | [1560 × 3376](../designs/mobile/learner/exam-submitted.png) |
| Result · Frozen | Variant | [5760 × 3600](../designs/desktop/learner/result-frozen.png) | [1560 × 3644](../designs/mobile/learner/result-frozen.png) |

## Institution (47 pairs)

| Screen | Collection | Desktop | Mobile |
|---|---|---|---|
| Institution sign-in | Reference | [5760 × 3600](../designs/desktop/institution/institution-signin.png) | [1560 × 3528](../designs/mobile/institution/institution-signin.png) |
| Institution registration | Reference | [5760 × 4128](../designs/desktop/institution/institution-registration.png) | [1560 × 5672](../designs/mobile/institution/institution-registration.png) |
| Invitation acceptance | Reference | [5760 × 3600](../designs/desktop/institution/invitation.png) | [1560 × 3376](../designs/mobile/institution/invitation.png) |
| Member detail | New | [5760 × 3600](../designs/desktop/institution/institution-member-detail.png) | [1560 × 3944](../designs/mobile/institution/institution-member-detail.png) |
| Invitation management | New | [5760 × 3600](../designs/desktop/institution/institution-invitations.png) | [1560 × 4640](../designs/mobile/institution/institution-invitations.png) |
| Cohort detail and membership | New | [5760 × 3600](../designs/desktop/institution/institution-cohort-detail.png) | [1560 × 4060](../designs/mobile/institution/institution-cohort-detail.png) |
| Assignment builder | New | [5760 × 3600](../designs/desktop/institution/institution-assignment-builder.png) | [1560 × 4192](../designs/mobile/institution/institution-assignment-builder.png) |
| Assignment detail and withdrawal | New | [5760 × 3600](../designs/desktop/institution/institution-assignment-detail.png) | [1560 × 4880](../designs/mobile/institution/institution-assignment-detail.png) |
| Private examination builder | New | [5760 × 3600](../designs/desktop/institution/institution-exam-builder.png) | [1560 × 5572](../designs/mobile/institution/institution-exam-builder.png) |
| Private examination delivery | New | [5760 × 3600](../designs/desktop/institution/institution-exam-delivery.png) | [1560 × 4740](../designs/mobile/institution/institution-exam-delivery.png) |
| Private examination results and history | New | [5760 × 3600](../designs/desktop/institution/institution-exam-history.png) | [1560 × 4512](../designs/mobile/institution/institution-exam-history.png) |
| Authorized learner report | New | [5760 × 3600](../designs/desktop/institution/institution-learner-report.png) | [1560 × 4776](../designs/mobile/institution/institution-learner-report.png) |
| Authorized cohort report | New | [5760 × 3600](../designs/desktop/institution/institution-cohort-report.png) | [1560 × 4528](../designs/mobile/institution/institution-cohort-report.png) |
| Evaluation queue | New | [5760 × 3600](../designs/desktop/institution/evaluation-queue.png) | [1560 × 4732](../designs/mobile/institution/evaluation-queue.png) |
| Rubric marking | New | [5760 × 4168](../designs/desktop/institution/rubric-marking.png) | [1560 × 5792](../designs/mobile/institution/rubric-marking.png) |
| Organization settings editor | New | [5760 × 3600](../designs/desktop/institution/organization-settings-editor.png) | [1560 × 4128](../designs/mobile/institution/organization-settings-editor.png) |
| Organization Overview | Reference | [5760 × 3600](../designs/desktop/institution/institution-overview.png) | [1560 × 3376](../designs/mobile/institution/institution-overview.png) |
| Members | Reference | [5760 × 3600](../designs/desktop/institution/members.png) | [1560 × 3664](../designs/mobile/institution/members.png) |
| Cohorts | Reference | [5760 × 3600](../designs/desktop/institution/cohorts.png) | [1560 × 3376](../designs/mobile/institution/cohorts.png) |
| Learning Activities | Reference | [5760 × 3600](../designs/desktop/institution/learning-activities.png) | [1560 × 3412](../designs/mobile/institution/learning-activities.png) |
| Assignments | Reference | [5760 × 3600](../designs/desktop/institution/assignments.png) | [1560 × 3576](../designs/mobile/institution/assignments.png) |
| Examinations | Reference | [5760 × 3600](../designs/desktop/institution/institution-examinations.png) | [1560 × 4132](../designs/mobile/institution/institution-examinations.png) |
| Reports | Reference | [5760 × 3600](../designs/desktop/institution/institution-reports.png) | [1560 × 3612](../designs/mobile/institution/institution-reports.png) |
| Organization Settings | Reference | [5760 × 3600](../designs/desktop/institution/institution-settings.png) | [1560 × 3560](../designs/mobile/institution/institution-settings.png) |
| Registration · Sign-in required | Variant | [5760 × 3600](../designs/desktop/institution/registration-signed-out.png) | [1560 × 3376](../designs/mobile/institution/registration-signed-out.png) |
| Registration · Contact verification | Variant | [5760 × 4208](../designs/desktop/institution/registration-contact-check.png) | [1560 × 5832](../designs/mobile/institution/registration-contact-check.png) |
| Registration · Submitted · read-only | Variant | [5760 × 3600](../designs/desktop/institution/registration-submitted.png) | [1560 × 3376](../designs/mobile/institution/registration-submitted.png) |
| Registration · Under review | Variant | [5760 × 3600](../designs/desktop/institution/registration-review.png) | [1560 × 3376](../designs/mobile/institution/registration-review.png) |
| Registration · Additional information · flagged sections | Variant | [5760 × 3600](../designs/desktop/institution/registration-flagged.png) | [1560 × 3720](../designs/mobile/institution/registration-flagged.png) |
| Registration · Additional information · full editing | Variant | [5760 × 3600](../designs/desktop/institution/registration-full-edit.png) | [1560 × 3928](../designs/mobile/institution/registration-full-edit.png) |
| Registration · Additional information · editing restricted | Variant | [5760 × 3600](../designs/desktop/institution/registration-locked-request.png) | [1560 × 3724](../designs/mobile/institution/registration-locked-request.png) |
| Registration · Rejected · resubmission permitted | Variant | [5760 × 3600](../designs/desktop/institution/registration-rejected.png) | [1560 × 3376](../designs/mobile/institution/registration-rejected.png) |
| Registration · Rejected · resubmission restricted | Variant | [5760 × 3600](../designs/desktop/institution/registration-restricted.png) | [1560 × 3592](../designs/mobile/institution/registration-restricted.png) |
| Registration · Approved · MFA required | Variant | [5760 × 3600](../designs/desktop/institution/registration-approved.png) | [1560 × 3376](../designs/mobile/institution/registration-approved.png) |
| Registration · Draft save failure | Variant | [5760 × 4436](../designs/desktop/institution/registration-save-error.png) | [1560 × 6068](../designs/mobile/institution/registration-save-error.png) |
| Registration · Submission failure | Variant | [5760 × 6644](../designs/desktop/institution/registration-submit-error.png) | [1560 × 9564](../designs/mobile/institution/registration-submit-error.png) |
| Registration · Institution information | Variant | [5760 × 5000](../designs/desktop/institution/registration-step-2.png) | [1560 × 6952](../designs/mobile/institution/registration-step-2.png) |
| Registration · Verification evidence | Variant | [5760 × 5788](../designs/desktop/institution/registration-step-3.png) | [1560 × 7384](../designs/mobile/institution/registration-step-3.png) |
| Registration · Review and declaration | Variant | [5760 × 6340](../designs/desktop/institution/registration-step-4.png) | [1560 × 9168](../designs/mobile/institution/registration-step-4.png) |
| Invitation · Matching verified email | Variant | [5760 × 3600](../designs/desktop/institution/invitation-ready.png) | [1560 × 3376](../designs/mobile/institution/invitation-ready.png) |
| Invitation · Different email | Variant | [5760 × 3600](../designs/desktop/institution/invitation-mismatch.png) | [1560 × 3376](../designs/mobile/institution/invitation-mismatch.png) |
| Invitation · Invited email not verified | Variant | [5760 × 3600](../designs/desktop/institution/invitation-unverified.png) | [1560 × 3376](../designs/mobile/institution/invitation-unverified.png) |
| Invitation · Expired link | Variant | [5760 × 3600](../designs/desktop/institution/invitation-expired.png) | [1560 × 3376](../designs/mobile/institution/invitation-expired.png) |
| Invitation · Withdrawn link | Variant | [5760 × 3600](../designs/desktop/institution/invitation-revoked.png) | [1560 × 3376](../designs/mobile/institution/invitation-revoked.png) |
| Invitation · Already used link | Variant | [5760 × 3600](../designs/desktop/institution/invitation-used.png) | [1560 × 3376](../designs/mobile/institution/invitation-used.png) |
| Invitation · Invalid link | Variant | [5760 × 3600](../designs/desktop/institution/invitation-invalid.png) | [1560 × 3376](../designs/mobile/institution/invitation-invalid.png) |
| Invitation · Acceptance error | Variant | [5760 × 3600](../designs/desktop/institution/invitation-retry.png) | [1560 × 3404](../designs/mobile/institution/invitation-retry.png) |

## Platform Operations (37 pairs)

| Screen | Collection | Desktop | Mobile |
|---|---|---|---|
| Staff sign-in and MFA | New | [5760 × 3600](../designs/desktop/admin/staff-signin.png) | [1560 × 3376](../designs/mobile/admin/staff-signin.png) |
| User account detail | New | [5760 × 3600](../designs/desktop/admin/ops-account-detail.png) | [1560 × 4140](../designs/mobile/admin/ops-account-detail.png) |
| Organization detail and onboarding review | New | [5760 × 3600](../designs/desktop/admin/ops-organization-review.png) | [1560 × 4000](../designs/mobile/admin/ops-organization-review.png) |
| Curriculum structure editor and history | New | [5760 × 3600](../designs/desktop/admin/ops-curriculum-structure.png) | [1560 × 4508](../designs/mobile/admin/ops-curriculum-structure.png) |
| Content version, review and publication detail | New | [5760 × 3600](../designs/desktop/admin/ops-content-version.png) | [1560 × 4228](../designs/mobile/admin/ops-content-version.png) |
| Examination governance detail | New | [5760 × 3600](../designs/desktop/admin/ops-examination-governance.png) | [1560 × 4252](../designs/mobile/admin/ops-examination-governance.png) |
| Question-bank governance detail | New | [5760 × 3600](../designs/desktop/admin/ops-question-governance.png) | [1560 × 4496](../designs/mobile/admin/ops-question-governance.png) |
| Credential correction and status history | New | [5760 × 3600](../designs/desktop/admin/ops-credential-history.png) | [1560 × 4360](../designs/mobile/admin/ops-credential-history.png) |
| Examination material intake and governance review | New | [5760 × 3600](../designs/desktop/admin/ops-contributor-intake.png) | [1560 × 5236](../designs/mobile/admin/ops-contributor-intake.png) |
| Staff access and permission history | New | [5760 × 3600](../designs/desktop/admin/ops-staff-access.png) | [1560 × 4888](../designs/mobile/admin/ops-staff-access.png) |
| Approval request detail | New | [5760 × 3600](../designs/desktop/admin/ops-approval-request.png) | [1560 × 5412](../designs/mobile/admin/ops-approval-request.png) |
| Privileged learner-data access request | New | [5760 × 3600](../designs/desktop/admin/ops-privileged-request.png) | [1560 × 5684](../designs/mobile/admin/ops-privileged-request.png) |
| Emergency access and retrospective review | New | [5760 × 3600](../designs/desktop/admin/ops-emergency-review.png) | [1560 × 5504](../designs/mobile/admin/ops-emergency-review.png) |
| Read-only audit search and record view | New | [5760 × 3600](../designs/desktop/admin/ops-audit-records.png) | [1560 × 5816](../designs/mobile/admin/ops-audit-records.png) |
| Audit finding and corrective action | New | [5760 × 3600](../designs/desktop/admin/ops-audit-finding.png) | [1560 × 4964](../designs/mobile/admin/ops-audit-finding.png) |
| Trust & Safety intake | New | [5760 × 3600](../designs/desktop/admin/ops-safety-intake.png) | [1560 × 4800](../designs/mobile/admin/ops-safety-intake.png) |
| Case investigation, evidence and enforcement | New | [5760 × 3600](../designs/desktop/admin/ops-case-investigation.png) | [1560 × 5472](../designs/mobile/admin/ops-case-investigation.png) |
| Appeal review | New | [5760 × 3600](../designs/desktop/admin/ops-appeal-review.png) | [1560 × 4604](../designs/mobile/admin/ops-appeal-review.png) |
| Work queue and task detail | New | [5760 × 3600](../designs/desktop/admin/ops-work-queue.png) | [1560 × 6204](../designs/mobile/admin/ops-work-queue.png) |
| Incident detail | New | [5760 × 3600](../designs/desktop/admin/ops-incident-detail.png) | [1560 × 5664](../designs/mobile/admin/ops-incident-detail.png) |
| Change and release readiness/history | New | [5760 × 3600](../designs/desktop/admin/ops-release-readiness.png) | [1560 × 5432](../designs/mobile/admin/ops-release-readiness.png) |
| Activity monitoring results | New | [5760 × 3600](../designs/desktop/admin/ops-monitoring-results.png) | [1560 × 5432](../designs/mobile/admin/ops-monitoring-results.png) |
| Aggregate analytics and report detail | New | [5760 × 3836](../designs/desktop/admin/ops-aggregate-report.png) | [1560 × 6252](../designs/mobile/admin/ops-aggregate-report.png) |
| Platform configuration | New | [5760 × 3600](../designs/desktop/admin/ops-platform-config.png) | [1560 × 4676](../designs/mobile/admin/ops-platform-config.png) |
| Authorized staff search results | New | [5760 × 5428](../designs/desktop/admin/staff-discovery-search.png) | [1560 × 9456](../designs/mobile/admin/staff-discovery-search.png) |
| Operations credential management | Reference | [5760 × 3600](../designs/desktop/admin/credential-management.png) | [1560 × 3612](../designs/mobile/admin/credential-management.png) |
| Operations Overview | Reference | [5760 × 3600](../designs/desktop/admin/operations-overview.png) | [1560 × 4332](../designs/mobile/admin/operations-overview.png) |
| User Management | Reference | [5760 × 3600](../designs/desktop/admin/operations-users.png) | [1560 × 4020](../designs/mobile/admin/operations-users.png) |
| Organization Management | Reference | [5760 × 3600](../designs/desktop/admin/operations-organizations.png) | [1560 × 3700](../designs/mobile/admin/operations-organizations.png) |
| Examination Governance | Reference | [5760 × 3600](../designs/desktop/admin/operations-exams.png) | [1560 × 3788](../designs/mobile/admin/operations-exams.png) |
| Trust & Safety | Reference | [5760 × 3600](../designs/desktop/admin/operations-safety.png) | [1560 × 3580](../designs/mobile/admin/operations-safety.png) |
| Activity Monitoring | Reference | [5760 × 3600](../designs/desktop/admin/operations-activity.png) | [1560 × 3376](../designs/mobile/admin/operations-activity.png) |
| Analytics & Reporting | Reference | [5760 × 3600](../designs/desktop/admin/operations-analytics.png) | [1560 × 3376](../designs/mobile/admin/operations-analytics.png) |
| Audit & Oversight | Reference | [5760 × 3600](../designs/desktop/admin/operations-audit.png) | [1560 × 3496](../designs/mobile/admin/operations-audit.png) |
| Approval Center | Reference | [5760 × 3600](../designs/desktop/admin/operations-approvals.png) | [1560 × 3672](../designs/mobile/admin/operations-approvals.png) |
| Content | Reference | [5760 × 3600](../designs/desktop/admin/content.png) | [1560 × 3784](../designs/mobile/admin/content.png) |
| Curriculum | Reference | [5760 × 3600](../designs/desktop/admin/curriculum.png) | [1560 × 3612](../designs/mobile/admin/curriculum.png) |

## Design system (1 pair)

| Screen | Collection | Desktop | Mobile |
|---|---|---|---|
| Design system | Reference | [5760 × 8448](../designs/desktop/system/system.png) | [1560 × 16148](../designs/mobile/system/system.png) |

---
