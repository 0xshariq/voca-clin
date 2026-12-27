export type LearnerEnrolmentReportRow = Readonly<{
  enrolmentId: string;
  curriculumId: string;
  curriculumVersion: number;
  curriculumTitle: string | null;
  context: "personal" | "institution";
  organizationId: string | null;
  organizationName: string | null;
  assignmentId: string | null;
  assignmentTitle: string | null;
  dueAt: Date | null;
  status: "active" | "completed" | "withdrawn";
  enrolledAt: Date;
  completedAt: Date | null;
  requiredCount: number;
  completedCount: number;
}>;

export type LearnerAttemptReportRow = Readonly<{
  attemptId: string;
  examinationId: string;
  examinationTitle: string;
  examinationVersion: string;
  context: "personal" | "institution";
  organizationName: string | null;
  assignmentId: string | null;
  status: "active" | "submitted" | "expired" | "frozen";
  startedAt: Date;
  submittedAt: Date | null;
  evaluation: Readonly<{
    status: "pending" | "released";
    correctItems: number | null;
    evaluatedItems: number | null;
  }> | null;
}>;

export type LearnerCompletionRecordRow = Readonly<{
  credentialId: string;
  displayTitle: string;
  status: string;
  issuedAt: Date;
}>;

export type LearnerGoalSummary = Readonly<{
  id: string;
  title: string;
}>;

export type GoalEvidenceSummary = Readonly<{
  id: string;
  label: string;
  evidenceType: string;
  occurredAt: Date;
}>;

export interface LearnerReportSource {
  listEnrolments(
    learnerUserId: string,
  ): Promise<readonly LearnerEnrolmentReportRow[]>;
  listAttempts(
    learnerUserId: string,
  ): Promise<readonly LearnerAttemptReportRow[]>;
  listCompletionRecords(
    learnerUserId: string,
  ): Promise<readonly LearnerCompletionRecordRow[]>;
  listGoals(learnerUserId: string): Promise<readonly LearnerGoalSummary[]>;
  getGoalScope(input: {
    learnerUserId: string;
    goalId: string;
  }): Promise<Readonly<{
    goal: LearnerGoalSummary;
    linkedEnrolmentIds: readonly string[];
    evidence: readonly GoalEvidenceSummary[];
  }> | null>;
}
