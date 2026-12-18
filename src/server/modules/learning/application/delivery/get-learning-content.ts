import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { activityContentSchema } from "@/shared/contracts/learning/activity-content";
import { getLearnerActivityContent } from "../../domain/activity/learning-activity";
import type { AuthorizedActivityReader } from "../../ports/authorized-activity-reader";

export async function getLearningContent(
  input: Readonly<{
    learnerUserId: string;
    activityId: string;
    publishedVersionId: string;
    learningEnrolmentId?: string | null;
    organizationAssignmentId?: string | null;
  }>,
  dependencies: Readonly<{ activities: AuthorizedActivityReader }>,
) {
  const learnerUserId = input.learnerUserId.trim();
  if (!learnerUserId) {
    throw new ApplicationError(
      applicationErrorCodes.unauthenticated,
      "An authenticated learner is required.",
    );
  }
  const activity = await dependencies.activities.getForLearner({
    learnerUserId,
    activityId: input.activityId,
    publishedVersionId: input.publishedVersionId,
    learningEnrolmentId: input.learningEnrolmentId?.trim() || null,
    organizationAssignmentId: input.organizationAssignmentId?.trim() || null,
  });
  if (
    !activity ||
    activity.activity.content.id !== input.activityId ||
    activity.publishedVersionId !== input.publishedVersionId
  ) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The authorized published activity was not found.",
    );
  }
  return activityContentSchema.parse(
    getLearnerActivityContent(activity.activity),
  );
}
