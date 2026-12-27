export type ReportAssignmentRow = Readonly<{
  id: string;
  title: string;
  resourceModule: "curriculum" | "examinations";
  resourceId: string;
  versionId: string;
  resourceTitle: string | null;
  status: "draft" | "published" | "cancelled";
  availableFrom: Date | null;
  dueAt: Date | null;
  attemptLimit: number | null;
  cohortIds: readonly string[];
  learnerUserIds: readonly string[];
}>;

export type InstitutionEnrolmentReportRow = Readonly<{
  enrolmentId: string;
  learnerUserId: string;
  assignmentId: string | null;
  assignmentTitle: string | null;
  curriculumId: string;
  curriculumVersion: number;
  curriculumTitle: string | null;
  status: "active" | "completed" | "withdrawn";
  enrolledAt: Date;
  completedAt: Date | null;
  dueAt: Date | null;
  requiredCount: number;
  completedCount: number;
}>;

export type InstitutionAttemptReportRow = Readonly<{
  attemptId: string;
  learnerUserId: string;
  assignmentId: string | null;
  assignmentTitle: string | null;
  examinationId: string;
  examinationVersion: string;
  examinationTitle: string;
  status: "active" | "submitted" | "expired" | "frozen";
  startedAt: Date;
  submittedAt: Date | null;
  evaluation: Readonly<{
    status: "pending" | "released" | "returned";
    correctItems: number | null;
    evaluatedItems: number | null;
  }> | null;
}>;

export type ReportAssignmentSummary = Readonly<{
  id: string;
  title: string;
  resourceModule: "curriculum" | "examinations";
  resourceTitle: string | null;
  versionId: string;
  status: "draft" | "published" | "cancelled";
  dueAt: Date | null;
}>;

export interface InstitutionReportSource {
  listAssignments(
    organizationId: string,
  ): Promise<readonly ReportAssignmentRow[]>;
  listAcceptedLearnerMemberIds(
    organizationId: string,
  ): Promise<readonly string[]>;
  getCohortLearnerIds(input: {
    organizationId: string;
    cohortId: string;
  }): Promise<readonly string[] | null>;
  listCohortSummaries(
    organizationId: string,
  ): Promise<readonly Readonly<{ id: string; name: string }>[]>;
  listInstitutionalEnrolments(
    organizationId: string,
  ): Promise<readonly InstitutionEnrolmentReportRow[]>;
  listInstitutionalAttempts(
    organizationId: string,
  ): Promise<readonly InstitutionAttemptReportRow[]>;
  getCohortName(input: {
    organizationId: string;
    cohortId: string;
  }): Promise<string | null>;
  getLearnerDirectoryNames(input: {
    organizationId: string;
    learnerUserIds: readonly string[];
  }): Promise<Readonly<Record<string, string>>>;
}
