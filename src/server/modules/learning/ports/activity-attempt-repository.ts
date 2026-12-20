import type { ActivityAttempt } from "../domain/activity/activity-attempt";

export interface ActivityAttemptRepository {
  findByIdForLearner(input: {
    attemptId: string;
    learnerUserId: string;
  }): Promise<ActivityAttempt | null>;
  findLatestForActivity(input: {
    learnerUserId: string;
    activityId: string;
    activityVersion: number;
    publishedVersionId: string;
    learningEnrolmentId: string | null;
    organizationAssignmentId: string | null;
  }): Promise<ActivityAttempt | null>;
  findByIdempotencyKey(input: {
    learnerUserId: string;
    idempotencyKey: string;
  }): Promise<ActivityAttempt | null>;
  listByLearnerPage(input: {
    learnerUserId: string;
    afterAttemptId: string | null;
    limit: number;
  }): Promise<
    Readonly<{
      attempts: readonly ActivityAttempt[];
      nextCursor: string | null;
      hasMore: boolean;
    }>
  >;
  createOrGet(
    attempt: ActivityAttempt,
  ): Promise<Readonly<{ attempt: ActivityAttempt; created: boolean }>>;
  updateIfRevision(input: {
    attempt: ActivityAttempt;
    expectedRevision: number;
  }): Promise<boolean>;
}
