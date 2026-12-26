export type CompletedCourseEvidence = Readonly<{
  learnerUserId: string;
  enrolmentId: string;
  curriculumId: string;
  curriculumVersion: number;
  curriculumTitle: string;
  completedAt: Date;
  requiredActivityCount: number;
  coveredActivityCount: number;
}>;

export interface CompletionEligibilityReader {
  findCompletedForLearner(input: {
    learnerUserId: string;
    enrolmentId: string;
  }): Promise<CompletedCourseEvidence | null>;
  listCompletedForLearner(
    learnerUserId: string,
  ): Promise<readonly CompletedCourseEvidence[]>;
}
