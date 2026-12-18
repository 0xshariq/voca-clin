import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { saveActivityResponseSchema } from "@/shared/contracts/learning/save-activity-response";
import {
  type ActivityAttempt,
  ActivityAttemptConflictError,
  ActivityAttemptInvariantError,
  isActivityResponseValidForActivity,
  saveActivityResponse as saveDomainResponse,
} from "../../domain/activity/activity-attempt";
import type { ActivityAttemptRepository } from "../../ports/activity-attempt-repository";
import type { AuthorizedActivityReader } from "../../ports/authorized-activity-reader";
import { toLearnerActivityAttempt } from "./learner-attempt";

export async function saveActivityResponse(
  input: Readonly<{
    learnerUserId: string;
    attemptId: string;
    expectedRevision: number;
    response: unknown;
  }>,
  dependencies: Readonly<{
    activities: AuthorizedActivityReader;
    attempts: ActivityAttemptRepository;
    now?: () => Date;
  }>,
) {
  const request = saveActivityResponseSchema.parse({
    attemptId: input.attemptId,
    expectedRevision: input.expectedRevision,
    response: input.response,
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
  if (
    !isActivityResponseValidForActivity(
      activity.activity.content,
      request.response,
    )
  ) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "The response does not match the activity or its response constraints.",
    );
  }

  let updated: ActivityAttempt;
  try {
    updated = saveDomainResponse(attempt, {
      response: request.response,
      expectedRevision: request.expectedRevision,
      at: dependencies.now?.() ?? new Date(),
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
      attempt: updated,
      expectedRevision: request.expectedRevision,
    }))
  ) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The activity attempt changed. Reload and retry.",
    );
  }
  return toLearnerActivityAttempt(updated);
}
