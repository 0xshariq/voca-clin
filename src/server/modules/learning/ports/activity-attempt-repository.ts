import type { ActivityAttempt } from "../domain/activity/activity-attempt";

export type CompletedActivityAttempt = Readonly<{
  attemptId: string;
  learnerUserId: string;
  activityId: string;
  activityVersion: number;
  publishedVersionId: string;
  activityType: ActivityAttempt["activityType"];
  learningEnrolmentId: string | null;
  organizationAssignmentId: string | null;
  completedAt: Date;
}>;

export type DailyCompletedActivityCount = Readonly<{
  date: string;
  count: number;
}>;

export type CompletedActivitySummary = Readonly<{
  totalCompleted: number;
  readingCompleted: number;
  dailyCounts: readonly DailyCompletedActivityCount[];
  recent: readonly CompletedActivityAttempt[];
}>;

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
  hasCompletedActivity(input: {
    learnerUserId: string;
    activityId: string;
    activityVersion: number;
    publishedVersionId: string;
    learningEnrolmentId: string | null;
    organizationAssignmentId: string | null;
  }): Promise<boolean>;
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
  listCompletedForEnrolment(input: {
    learnerUserId: string;
    learningEnrolmentId: string;
  }): Promise<readonly CompletedActivityAttempt[]>;
  summarizeCompletedForLearner(input: {
    learnerUserId: string;
    since: Date;
    recentLimit: number;
  }): Promise<CompletedActivitySummary>;
  /**
   * True when at least one activity attempt in this enrolment was started at
   * or before the given instant. A provisioned enrolment alone is never proof
   * that the learner started before an assignment deadline.
   */
  hasAttemptStartedBefore(input: {
    learnerUserId: string;
    learningEnrolmentId: string;
    before: Date;
  }): Promise<boolean>;
  createOrGet(
    attempt: ActivityAttempt,
  ): Promise<Readonly<{ attempt: ActivityAttempt; created: boolean }>>;
  updateIfRevision(input: {
    attempt: ActivityAttempt;
    expectedRevision: number;
  }): Promise<boolean>;
}
