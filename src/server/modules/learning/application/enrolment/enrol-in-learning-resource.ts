import { randomBytes } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { resolveEntitlement } from "@/server/modules/commercial/domain/entitlement-grant/entitlement-grant";
import { enrolLearningResourceSchema } from "@/shared/contracts/learning/enrol-learning-resource";
import {
  createLearningEnrolment,
  type LearningEnrolment,
  LearningEnrolmentConflictError,
  type LearningEnrolmentContext,
} from "../../domain/enrolment/learning-enrolment";
import type { CurriculumReader } from "../../ports/curriculum-reader";
import type { LearningEntitlementReader } from "../../ports/entitlement-reader";
import type { LearningGoalReader } from "../../ports/learning-goal-reader";
import type { LearningRepository } from "../../ports/learning-repository";

export async function enrolInLearningResource(
  input: Readonly<{
    learnerUserId: string;
    curriculumId: string;
    curriculumVersion: number;
    learningGoalId?: string | null;
    context: LearningEnrolmentContext;
  }>,
  dependencies: Readonly<{
    curricula: CurriculumReader;
    entitlements: LearningEntitlementReader;
    learningGoals?: LearningGoalReader;
    enrolments: Pick<
      LearningRepository,
      "findCompletedByIdentity" | "createOrGetActive"
    >;
    now?: () => Date;
  }>,
): Promise<Readonly<{ enrolment: LearningEnrolment; created: boolean }>> {
  const request = enrolLearningResourceSchema.parse({
    curriculumId: input.curriculumId,
    curriculumVersion: input.curriculumVersion,
    learningGoalId: input.learningGoalId,
    context: input.context,
  });
  if (request.context.kind !== "personal") {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "Institutional enrollment is unavailable until membership, assignment, and self-directed enrollment policies can be verified.",
    );
  }

  const at = dependencies.now?.() ?? new Date();
  const learnerUserId = input.learnerUserId.trim();
  if (!learnerUserId) {
    throw new ApplicationError(
      applicationErrorCodes.unauthenticated,
      "An authenticated learner is required.",
    );
  }
  const [published, grants] = await Promise.all([
    dependencies.curricula.isPublishedVersion({
      curriculumId: request.curriculumId,
      version: request.curriculumVersion,
    }),
    dependencies.entitlements.findCurrentForUser({
      userId: learnerUserId,
      at,
    }),
  ]);
  if (!published) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The published curriculum version was not found.",
    );
  }

  const entitlement = resolveEntitlement({
    userId: learnerUserId,
    capability: "learn",
    at,
    grants,
  });
  if (
    !entitlement.grants.some(
      (grant) =>
        grant.source.kind === "personal" &&
        grant.source.userId === learnerUserId,
    )
  ) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "An applicable personal learning entitlement is required.",
    );
  }

  const learningGoalId = request.learningGoalId ?? null;
  if (learningGoalId) {
    if (
      !dependencies.learningGoals ||
      !(await dependencies.learningGoals.isOwnedByLearner({
        learningGoalId,
        learnerUserId,
      }))
    ) {
      throw new ApplicationError(
        applicationErrorCodes.forbidden,
        "The learning goal could not be verified for this learner.",
      );
    }
  }

  const identity = {
    learnerUserId,
    curriculumId: request.curriculumId,
    curriculumVersion: request.curriculumVersion,
    context: request.context,
  };
  if (await dependencies.enrolments.findCompletedByIdentity(identity)) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "A completed enrollment cannot be retaken.",
    );
  }

  const enrolment = createLearningEnrolment({
    id: randomBytes(12).toString("hex"),
    learnerUserId,
    curriculumId: request.curriculumId,
    curriculumVersion: request.curriculumVersion,
    learningGoalId,
    context: request.context,
    at,
  });
  try {
    return await dependencies.enrolments.createOrGetActive(enrolment);
  } catch (error) {
    if (!(error instanceof LearningEnrolmentConflictError)) throw error;
    throw new ApplicationError(applicationErrorCodes.conflict, error.message);
  }
}
