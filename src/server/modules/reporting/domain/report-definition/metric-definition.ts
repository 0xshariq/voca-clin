/**
 * Version-controlled reporting metric catalogue. Metric definitions are owned
 * by this codebase (never a database-driven editor) and are derived from
 * authoritative source modules at read time.
 */
export const reportMetricCatalogueVersion = "2026-12-27";

export const reportMetricDefinitions = Object.freeze([
  {
    id: "course.enrolments",
    label: "Course enrolments",
    boundary:
      "Personal and authorized institutional enrolment history with exact curriculum version and context.",
  },
  {
    id: "course.enrolment_status",
    label: "Enrolment status",
    boundary: "Authoritative learning enrolment lifecycle status.",
  },
  {
    id: "course.assignment_deadline",
    label: "Assignment deadline",
    boundary:
      "Institutional enrolments only; stored as a UTC instant and displayed in Asia/Kolkata.",
  },
  {
    id: "course.required_activities",
    label: "Required activities completed",
    boundary:
      "Completed required activities out of the authoritative required total.",
  },
  {
    id: "examination.attempts",
    label: "Examination attempts",
    boundary:
      "Authoritative attempt status: in progress, submitted, deadline-submitted or frozen.",
  },
  {
    id: "examination.evaluation_state",
    label: "Evaluation state",
    boundary: "Pending or released automatic evaluation status.",
  },
  {
    id: "examination.released_results",
    label: "Released results",
    boundary:
      "Objective responses correct out of the evaluated total; released results only.",
  },
  {
    id: "credential.completion_records",
    label: "VocaClin completion records",
    boundary:
      "The learner's own course-completion records; completion only, never proficiency.",
  },
  {
    id: "institution.assigned_learners",
    label: "Assigned learners",
    boundary: "Distinct learners targeted by at least one active assignment.",
  },
  {
    id: "institution.enrolled_learners",
    label: "Enrolled learners",
    boundary: "Distinct learners holding an institutional course enrolment.",
  },
  {
    id: "institution.completed_enrolments",
    label: "Completed enrolments",
    boundary: "Institutional enrolments in the completed lifecycle state.",
  },
  {
    id: "institution.in_progress_enrolments",
    label: "In-progress enrolments",
    boundary: "Active institutional enrolments that are not past due.",
  },
  {
    id: "institution.past_due_enrolments",
    label: "Past-due enrolments",
    boundary: "Active institutional enrolments past their assignment deadline.",
  },
  {
    id: "institution.submitted_attempts",
    label: "Submitted examination attempts",
    boundary: "Submitted and deadline-submitted institutional attempts.",
  },
  {
    id: "institution.frozen_attempts",
    label: "Frozen attempts",
    boundary: "Institutional attempts frozen on access revocation.",
  },
  {
    id: "institution.pending_evaluations",
    label: "Pending evaluations",
    boundary: "Automatic evaluations not yet released.",
  },
  {
    id: "institution.released_evaluations",
    label: "Released evaluations",
    boundary: "Automatic evaluations released to the learner.",
  },
  {
    id: "platform.organizations",
    label: "Organizations",
    boundary: "Global aggregate count of organizations.",
  },
  {
    id: "platform.accepted_memberships",
    label: "Accepted memberships",
    boundary: "Global aggregate count of active organization memberships.",
  },
  {
    id: "platform.cohorts",
    label: "Cohorts",
    boundary: "Global aggregate count of organization cohorts.",
  },
  {
    id: "platform.assignments",
    label: "Assignments",
    boundary: "Global aggregate count of organization assignments.",
  },
  {
    id: "platform.institutional_enrolments",
    label: "Institutional enrolments",
    boundary: "Global aggregate count of institutional learning enrolments.",
  },
  {
    id: "platform.institutional_completions",
    label: "Institutional completions",
    boundary: "Global aggregate count of completed institutional enrolments.",
  },
  {
    id: "platform.examination_attempts",
    label: "Examination attempts",
    boundary: "Global aggregate count of examination attempts.",
  },
  {
    id: "platform.credentials_issued",
    label: "VocaClin credentials issued",
    boundary:
      "Global aggregate count of issued VocaClin course-completion records.",
  },
] as const);

export type ReportMetricId = (typeof reportMetricDefinitions)[number]["id"];

export type ReportKind =
  | "learner_progress"
  | "goal_learner"
  | "institution_learner"
  | "cohort"
  | "platform";

export function metricDefinition(id: ReportMetricId) {
  return reportMetricDefinitions.find((definition) => definition.id === id);
}

/**
 * Raw count with an explicit numerator/denominator representation. No
 * percentage scores, rankings or weighted indicators are produced.
 */
export function formatCountRatio(
  numerator: number,
  denominator: number,
): string {
  return `${numerator} of ${denominator}`;
}
