import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { evaluateActivityResponse } from "../../domain/activity/activity-evaluation";
import { getLearnerActivityContent } from "../../domain/activity/learning-activity";
import type { ActivityAttemptRepository } from "../../ports/activity-attempt-repository";
import type { AuthorizedActivityReader } from "../../ports/authorized-activity-reader";
import { toLearnerActivityAttempt } from "./learner-attempt";

export async function resumeActivityAttempt(
  input: Readonly<{ attemptId: string; learnerUserId: string }>,
  dependencies: Readonly<{
    activities: AuthorizedActivityReader;
    attempts: ActivityAttemptRepository;
  }>,
) {
  const attempt = await dependencies.attempts.findByIdForLearner({
    attemptId: input.attemptId,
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
  return Object.freeze({
    attempt: toLearnerActivityAttempt(attempt),
    activity: getLearnerActivityContent(activity.activity),
    feedback: attempt.response
      ? evaluateActivityResponse(activity.activity, attempt.response)
      : null,
  });
}
