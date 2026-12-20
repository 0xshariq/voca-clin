import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { completeActivityAttemptSchema } from "@/shared/contracts/learning/complete-activity-attempt";
import {
  type ActivityAttempt,
  ActivityAttemptConflictError,
  ActivityAttemptInvariantError,
  completeActivityAttempt as completeDomainAttempt,
} from "../../domain/activity/activity-attempt";
import type { ActivityAttemptRepository } from "../../ports/activity-attempt-repository";
import type { AuthorizedActivityReader } from "../../ports/authorized-activity-reader";
import { toLearnerActivityAttempt } from "./learner-attempt";

export async function completeActivityAttempt(
  input: Readonly<{
    learnerUserId: string;
    attemptId: string;
    expectedRevision: number;
  }>,
  dependencies: Readonly<{
    activities: AuthorizedActivityReader;
    attempts: ActivityAttemptRepository;
    now?: () => Date;
  }>,
) {
  const request = completeActivityAttemptSchema.parse({
    attemptId: input.attemptId,
    expectedRevision: input.expectedRevision,
  });
  const attempt = await dependencies.attempts.findByIdForLearner({
    attemptId: request.attemptId,
    learnerUserId: input.learnerUserId,
  });
  if (!attempt) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The activity attempt was not found.",
    );
  }
  const activity = await dependencies.activities.getForLearner({
    learnerUserId: attempt.learnerUserId,
    activityId: attempt.activityId,
    publishedVersionId: attempt.publishedVersionId,
    learningEnrolmentId: attempt.learningEnrolmentId,
    organizationAssignmentId: attempt.organizationAssignmentId,
  });
  if (
    !activity ||
    activity.activity.content.id !== attempt.activityId ||
    activity.activity.content.version !== attempt.activityVersion ||
    activity.activity.content.type !== attempt.activityType ||
    activity.publishedVersionId !== attempt.publishedVersionId
  ) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "Access to this activity is no longer authorized.",
    );
  }
  if (attempt.status === "completed") return toLearnerActivityAttempt(attempt);
  if (
    activity.activity.content.type === "listening" ||
    activity.activity.content.type === "video" ||
    activity.activity.content.type === "speaking_practice"
  ) {
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "This activity cannot be completed until its required media or participation verification is available.",
    );
  }

  let completed: ActivityAttempt;
  try {
    completed = completeDomainAttempt(attempt, {
      expectedRevision: request.expectedRevision,
      at: dependencies.now?.() ?? new Date(),
      activity: activity.activity.content,
    });
  } catch (error) {
    if (error instanceof ActivityAttemptConflictError) {
      throw new ApplicationError(applicationErrorCodes.conflict, error.message);
    }
    if (error instanceof ActivityAttemptInvariantError) {
      throw new ApplicationError(
        applicationErrorCodes.validation,
        error.message,
      );
    }
    throw error;
  }
  if (
    !(await dependencies.attempts.updateIfRevision({
      attempt: completed,
      expectedRevision: request.expectedRevision,
    }))
  ) {
    const latest = await dependencies.attempts.findByIdForLearner({
      attemptId: request.attemptId,
      learnerUserId: input.learnerUserId,
    });
    if (!latest) {
      throw new ApplicationError(
        applicationErrorCodes.notFound,
        "The activity attempt was not found.",
      );
    }
    const latestActivity = await dependencies.activities.getForLearner({
      learnerUserId: latest.learnerUserId,
      activityId: latest.activityId,
      publishedVersionId: latest.publishedVersionId,
      learningEnrolmentId: latest.learningEnrolmentId,
      organizationAssignmentId: latest.organizationAssignmentId,
    });
    if (
      !latestActivity ||
      latestActivity.activity.content.id !== latest.activityId ||
      latestActivity.activity.content.version !== latest.activityVersion ||
      latestActivity.activity.content.type !== latest.activityType ||
      latestActivity.publishedVersionId !== latest.publishedVersionId
    ) {
      throw new ApplicationError(
        applicationErrorCodes.forbidden,
        "Access to this activity is no longer authorized.",
      );
    }
    if (latest.status === "completed") {
      return toLearnerActivityAttempt(latest);
    }
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The activity attempt changed. Reload and retry.",
    );
  }
  return toLearnerActivityAttempt(completed);
}
