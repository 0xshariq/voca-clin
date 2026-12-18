import { randomBytes } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { startActivityAttemptSchema } from "@/shared/contracts/learning/start-activity-attempt";
import { createActivityAttempt } from "../../domain/activity/activity-attempt";
import type { ActivityAttemptRepository } from "../../ports/activity-attempt-repository";
import type { AuthorizedActivityReader } from "../../ports/authorized-activity-reader";
import { toLearnerActivityAttempt } from "./learner-attempt";

export async function startActivityAttempt(
  input: Readonly<{
    learnerUserId: string;
    activityId: string;
    publishedVersionId: string;
    learningEnrolmentId?: string | null;
    organizationAssignmentId?: string | null;
    idempotencyKey: string;
  }>,
  dependencies: Readonly<{
    activities: AuthorizedActivityReader;
    attempts: ActivityAttemptRepository;
    now?: () => Date;
  }>,
) {
  const learnerUserId = input.learnerUserId.trim();
  if (!learnerUserId) {
    throw new ApplicationError(
      applicationErrorCodes.unauthenticated,
      "An authenticated learner is required.",
    );
  }
  const request = startActivityAttemptSchema.parse({
    activityId: input.activityId,
    publishedVersionId: input.publishedVersionId,
    learningEnrolmentId: input.learningEnrolmentId,
    organizationAssignmentId: input.organizationAssignmentId,
    idempotencyKey: input.idempotencyKey,
  });
  const learningEnrolmentId = request.learningEnrolmentId ?? null;
  const organizationAssignmentId = request.organizationAssignmentId ?? null;
  const activity = await dependencies.activities.getForLearner({
    learnerUserId,
    activityId: request.activityId,
    publishedVersionId: request.publishedVersionId,
    learningEnrolmentId,
    organizationAssignmentId,
  });
  if (
    !activity ||
    activity.activity.content.id !== request.activityId ||
    activity.publishedVersionId !== request.publishedVersionId
  ) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The authorized published activity was not found.",
    );
  }

  const attempt = createActivityAttempt({
    id: randomBytes(12).toString("hex"),
    learnerUserId,
    activity: activity.activity.content,
    publishedVersionId: activity.publishedVersionId,
    learningEnrolmentId,
    organizationAssignmentId,
    idempotencyKey: request.idempotencyKey,
    at: dependencies.now?.() ?? new Date(),
  });
  const result = await dependencies.attempts.createOrGet(attempt);
  if (
    result.attempt.activityId !== attempt.activityId ||
    result.attempt.activityVersion !== attempt.activityVersion ||
    result.attempt.publishedVersionId !== attempt.publishedVersionId ||
    result.attempt.learningEnrolmentId !== attempt.learningEnrolmentId ||
    result.attempt.organizationAssignmentId !== attempt.organizationAssignmentId
  ) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The idempotency key was already used for a different activity context.",
    );
  }
  return Object.freeze({
    attempt: toLearnerActivityAttempt(result.attempt),
    created: result.created,
  });
}
