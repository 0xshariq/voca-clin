import {
  type ActivityAttempt,
  isActivityResponseComplete,
} from "../../domain/activity/activity-attempt";
import { evaluateActivityResponse } from "../../domain/activity/activity-evaluation";
import type { ActivityAttemptRepository } from "../../ports/activity-attempt-repository";
import type { LearningActivityRepository } from "../../ports/learning-activity-repository";

const evidencePageLimitSchema = 100;

export async function listLearningEvidenceSources(
  input: Readonly<{
    learnerUserId: string;
    afterAttemptId: string | null;
    limit: number;
  }>,
  dependencies: Readonly<{
    attempts: ActivityAttemptRepository;
    activities: LearningActivityRepository;
  }>,
) {
  if (
    !input.learnerUserId.trim() ||
    !Number.isSafeInteger(input.limit) ||
    input.limit < 1 ||
    input.limit > evidencePageLimitSchema
  ) {
    throw new Error("The learning evidence page request is invalid.");
  }
  const page = await dependencies.attempts.listByLearnerPage({
    learnerUserId: input.learnerUserId,
    afterAttemptId: input.afterAttemptId,
    limit: input.limit,
  });
  const sources = await Promise.all(
    page.attempts.map((attempt) =>
      projectEvidenceSource(attempt, dependencies.activities),
    ),
  );
  return Object.freeze({
    sources: Object.freeze(sources),
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  });
}

export async function projectEvidenceSource(
  attempt: ActivityAttempt,
  activities: LearningActivityRepository,
) {
  const base = {
    id: attempt.id,
    learnerUserId: attempt.learnerUserId,
    activityId: attempt.activityId,
    activityTitle: null,
    activityVersion: attempt.activityVersion,
    publishedVersionId: attempt.publishedVersionId,
    activityType: attempt.activityType,
    learningEnrolmentId: attempt.learningEnrolmentId,
    organizationAssignmentId: attempt.organizationAssignmentId,
    status: attempt.status,
    completedAt: attempt.completedAt,
  } as const;
  if (attempt.status !== "completed" || !attempt.completedAt) {
    return Object.freeze({
      ...base,
      activityTitle: null,
      activitySkills: Object.freeze([]),
      sourceVersionVerified: false,
      participationEligible: false,
      performanceOutcomes: Object.freeze([]),
    });
  }

  const version = await activities.findByPublishedVersion({
    activityId: attempt.activityId,
    publishedVersionId: attempt.publishedVersionId,
  });
  const activity = version?.activity;
  if (
    !activity ||
    activity.content.id !== attempt.activityId ||
    activity.content.version !== attempt.activityVersion ||
    activity.content.type !== attempt.activityType ||
    version.publishedVersionId !== attempt.publishedVersionId ||
    !isActivityResponseComplete(activity.content, attempt.response)
  ) {
    return Object.freeze({
      ...base,
      activityTitle: null,
      activitySkills: Object.freeze([]),
      sourceVersionVerified: false,
      participationEligible: false,
      performanceOutcomes: Object.freeze([]),
    });
  }

  const participationEligible = !(
    attempt.activityType === "listening" ||
    attempt.activityType === "video" ||
    attempt.activityType === "speaking_practice"
  );
  const feedback =
    attempt.response === null
      ? null
      : evaluateActivityResponse(activity, attempt.response);
  return Object.freeze({
    ...base,
    activityTitle: activity.content.title,
    activitySkills: Object.freeze([...activity.content.skills]),
    sourceVersionVerified: true,
    participationEligible,
    performanceOutcomes: Object.freeze(
      feedback?.parts.map(({ partId, correct }) =>
        Object.freeze({ partId, correct }),
      ) ?? [],
    ),
  });
}
