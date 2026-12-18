import type { LearningActivityVersion } from "./learning-activity-repository";

export interface AuthorizedActivityReader {
  getForLearner(input: {
    learnerUserId: string;
    activityId: string;
    publishedVersionId: string;
    learningEnrolmentId: string | null;
    organizationAssignmentId: string | null;
  }): Promise<LearningActivityVersion | null>;
}
