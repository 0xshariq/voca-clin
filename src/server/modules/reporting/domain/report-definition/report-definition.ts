import type { ReportKind, ReportMetricId } from "./metric-definition";
import { reportMetricCatalogueVersion } from "./metric-definition";

export type ReportDefinition = Readonly<{
  kind: ReportKind;
  id: string;
  title: string;
  description: string;
  metrics: readonly ReportMetricId[];
  catalogueVersion: string;
}>;

const learnerProgressMetrics: readonly ReportMetricId[] = [
  "course.enrolments",
  "course.enrolment_status",
  "course.assignment_deadline",
  "course.required_activities",
  "examination.attempts",
  "examination.evaluation_state",
  "examination.released_results",
  "credential.completion_records",
];

const institutionLearnerMetrics: readonly ReportMetricId[] = [
  "course.enrolments",
  "course.enrolment_status",
  "course.assignment_deadline",
  "course.required_activities",
  "examination.attempts",
  "examination.evaluation_state",
  "examination.released_results",
];

const cohortMetrics: readonly ReportMetricId[] = [
  "institution.assigned_learners",
  "institution.enrolled_learners",
  "institution.completed_enrolments",
  "institution.in_progress_enrolments",
  "institution.past_due_enrolments",
  "institution.submitted_attempts",
  "institution.frozen_attempts",
  "institution.pending_evaluations",
  "institution.released_evaluations",
];

const platformMetrics: readonly ReportMetricId[] = [
  "platform.organizations",
  "platform.accepted_memberships",
  "platform.cohorts",
  "platform.assignments",
  "platform.institutional_enrolments",
  "platform.institutional_completions",
  "platform.examination_attempts",
  "platform.credentials_issued",
];

export const reportDefinitions: readonly ReportDefinition[] = Object.freeze([
  Object.freeze({
    kind: "learner_progress" as const,
    id: "r1-learner-progress",
    title: "Learner progress report",
    description:
      "A learner's own personal and authorized institutional enrolment, activity, examination and completion history.",
    metrics: learnerProgressMetrics,
    catalogueVersion: reportMetricCatalogueVersion,
  }),
  Object.freeze({
    kind: "goal_learner" as const,
    id: "r1-goal-learner",
    title: "Goal learning report",
    description:
      "Private learner-owned report filtered by one existing learning goal.",
    metrics: ["course.enrolments", "course.required_activities"] as const,
    catalogueVersion: reportMetricCatalogueVersion,
  }),
  Object.freeze({
    kind: "institution_learner" as const,
    id: "r1-institution-learner",
    title: "Institution learner report",
    description:
      "Organization-scoped institutional learning and examination progress for active learner members.",
    metrics: institutionLearnerMetrics,
    catalogueVersion: reportMetricCatalogueVersion,
  }),
  Object.freeze({
    kind: "cohort" as const,
    id: "r1-cohort",
    title: "Cohort report",
    description:
      "Raw counts and explicit numerator/denominator representations for one organization cohort.",
    metrics: cohortMetrics,
    catalogueVersion: reportMetricCatalogueVersion,
  }),
  Object.freeze({
    kind: "platform" as const,
    id: "r1-platform-metrics",
    title: "Platform aggregate metrics",
    description:
      "Global aggregate counts only, without identifiable learner records or breakdowns.",
    metrics: platformMetrics,
    catalogueVersion: reportMetricCatalogueVersion,
  }),
]);

export function getReportDefinition(kind: ReportKind): ReportDefinition {
  const definition = reportDefinitions.find((entry) => entry.kind === kind);
  if (!definition) throw new Error(`Unknown report kind: ${kind}`);
  return definition;
}
