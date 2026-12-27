export {
  type CohortReportResult,
  getCohortReport,
} from "./application/institution-reports/get-cohort-report";
export {
  getInstitutionLearnerReport,
  type InstitutionLearnerReportResult,
} from "./application/institution-reports/get-institution-learner-report";
export { getGoalLearnerReport } from "./application/learner-reports/get-goal-learner-report";
export { getLearnerProgressReport } from "./application/learner-reports/get-learner-progress-report";
export {
  exportAggregatedReport,
  type ReportExportAuditRecorder,
  type RestrictedReportOperation,
} from "./application/report-export/export-aggregated-report";
export {
  getPlatformMetrics,
  type PlatformMetricsResult,
} from "./application/staff-analytics/get-platform-metrics";
export {
  assertReportOperationPermitted,
  assertReportViewAccess,
  authorizedReportOperations,
  canPerformReportOperation,
  canRolePerformReportOperation,
  ReportAccessDeniedError,
  type ReportOperation,
  ReportOperationNotPermittedError,
  reportAccessMatrix,
  reportOperationLabels,
  reportOperations,
} from "./domain/report-access/report-access-classification";
export {
  formatCountRatio,
  metricDefinition,
  type ReportKind,
  type ReportMetricId,
  reportMetricCatalogueVersion,
  reportMetricDefinitions,
} from "./domain/report-definition/metric-definition";
export {
  getReportDefinition,
  type ReportDefinition,
  reportDefinitions,
} from "./domain/report-definition/report-definition";
export type {
  InstitutionAttemptReportRow,
  InstitutionEnrolmentReportRow,
  InstitutionReportSource,
  ReportAssignmentRow,
  ReportAssignmentSummary,
} from "./ports/institution-report-source";
export type {
  GoalEvidenceSummary,
  LearnerAttemptReportRow,
  LearnerCompletionRecordRow,
  LearnerEnrolmentReportRow,
  LearnerGoalSummary,
  LearnerReportSource,
} from "./ports/learner-report-source";
export type {
  PlatformAnalyticsAccess,
  PlatformAnalyticsOperation,
  PlatformMetricsSource,
  PlatformMetricValues,
} from "./ports/platform-metrics-source";
