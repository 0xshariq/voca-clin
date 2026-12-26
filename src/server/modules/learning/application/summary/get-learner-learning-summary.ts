import type { ActivityType } from "../../domain/activity/activity-content";
import type { ActivityAttemptRepository } from "../../ports/activity-attempt-repository";
import type { LearningActivityRepository } from "../../ports/learning-activity-repository";

export type LearnerLearningSummaryDay = Readonly<{
  date: string;
  count: number;
}>;

export type LearnerRecentActivity = Readonly<{
  attemptId: string;
  activityId: string;
  activityVersion: number;
  publishedVersionId: string;
  activityType: ActivityType;
  completedAt: Date;
  title: string;
}>;

export type LearnerLearningSummary = Readonly<{
  totalCompletedActivities: number;
  readingParticipationCount: number;
  days: readonly LearnerLearningSummaryDay[];
  recent: readonly LearnerRecentActivity[];
}>;

const DEFAULT_DAYS = 7;
const DEFAULT_RECENT_LIMIT = 4;
const MAX_DAYS = 31;
const MAX_RECENT_LIMIT = 20;
const DAY_MS = 86_400_000;

export async function getLearnerLearningSummary(
  input: Readonly<{ learnerUserId: string; now?: Date; days?: number }>,
  dependencies: Readonly<{
    attempts: Pick<ActivityAttemptRepository, "summarizeCompletedForLearner">;
    activities: Pick<LearningActivityRepository, "findByPublishedVersion">;
    now?: () => Date;
    recentLimit?: number;
  }>,
): Promise<LearnerLearningSummary> {
  const learnerUserId = input.learnerUserId.trim();
  if (!learnerUserId) {
    throw new Error("A learner is required for the learning summary.");
  }
  const now = input.now ?? dependencies.now?.() ?? new Date();
  if (Number.isNaN(now.getTime())) {
    throw new Error("The learning summary date is invalid.");
  }
  const days = clamp(input.days ?? DEFAULT_DAYS, 1, MAX_DAYS);
  const recentLimit = clamp(
    dependencies.recentLimit ?? DEFAULT_RECENT_LIMIT,
    1,
    MAX_RECENT_LIMIT,
  );
  const todayStart = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const since = new Date(todayStart - (days - 1) * DAY_MS);
  const summary = await dependencies.attempts.summarizeCompletedForLearner({
    learnerUserId,
    since,
    recentLimit,
  });

  const countsByDate = new Map(
    summary.dailyCounts.map((entry) => [entry.date, entry.count]),
  );
  const dayEntries: LearnerLearningSummaryDay[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(since.getTime() + offset * DAY_MS)
      .toISOString()
      .slice(0, 10);
    dayEntries.push(
      Object.freeze({ date, count: countsByDate.get(date) ?? 0 }),
    );
  }

  const recent = await Promise.all(
    summary.recent.map(async (attempt) => {
      const version = await dependencies.activities.findByPublishedVersion({
        activityId: attempt.activityId,
        publishedVersionId: attempt.publishedVersionId,
      });
      const exact =
        version &&
        version.publishedVersionId === attempt.publishedVersionId &&
        version.activity.content.id === attempt.activityId &&
        version.activity.content.version === attempt.activityVersion
          ? version.activity.content
          : null;
      const title =
        exact?.title.trim().slice(0, 500).trimEnd() || "Untitled activity";
      return Object.freeze({
        attemptId: attempt.attemptId,
        activityId: attempt.activityId,
        activityVersion: attempt.activityVersion,
        publishedVersionId: attempt.publishedVersionId,
        activityType: attempt.activityType,
        completedAt: attempt.completedAt,
        title,
      });
    }),
  );

  return Object.freeze({
    totalCompletedActivities: summary.totalCompleted,
    readingParticipationCount: summary.readingCompleted,
    days: Object.freeze(dayEntries),
    recent: Object.freeze(recent),
  });
}

function clamp(value: number, minimum: number, maximum: number): number {
  if (!Number.isSafeInteger(value)) return minimum;
  return Math.min(Math.max(value, minimum), maximum);
}
