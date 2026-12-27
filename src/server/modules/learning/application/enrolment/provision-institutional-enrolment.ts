import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  createLearningEnrolment,
  LearningEnrolmentConflictError,
} from "../../domain/enrolment/learning-enrolment";
import type { CurriculumReader } from "../../ports/curriculum-reader";
import type { LearningRepository } from "../../ports/learning-repository";

/**
 * Assignment-driven institutional enrolment. Authorization is established by
 * the organizations module from a published assignment and the exact resource
 * version; this use case only creates the idempotent institutional enrolment
 * record and never grants personal entitlement or self-directed enrolment.
 */
export async function provisionInstitutionalEnrolment(
  input: Readonly<{
    learnerUserId: string;
    curriculumId: string;
    curriculumVersion: number;
    organizationId: string;
    assignmentId: string;
    id: string;
    at: Date;
  }>,
  dependencies: Readonly<{
    curricula: CurriculumReader;
    enrolments: Pick<
      LearningRepository,
      "createOrGetActive" | "findCompletedByIdentity"
    >;
  }>,
): Promise<"created" | "existing"> {
  const context = {
    kind: "institutional" as const,
    organizationId: input.organizationId,
    assignmentId: input.assignmentId,
  };
  const published = await dependencies.curricula.isPublishedVersion({
    curriculumId: input.curriculumId,
    version: input.curriculumVersion,
  });
  if (!published) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The assigned published curriculum version was not found.",
    );
  }
  const identity = {
    learnerUserId: input.learnerUserId,
    curriculumId: input.curriculumId,
    curriculumVersion: input.curriculumVersion,
    context,
  };
  if (await dependencies.enrolments.findCompletedByIdentity(identity)) {
    return "existing";
  }
  const enrolment = createLearningEnrolment({
    id: input.id,
    learnerUserId: input.learnerUserId,
    curriculumId: input.curriculumId,
    curriculumVersion: input.curriculumVersion,
    context,
    at: input.at,
  });
  try {
    const result = await dependencies.enrolments.createOrGetActive(enrolment);
    return result.created ? "created" : "existing";
  } catch (error) {
    if (error instanceof LearningEnrolmentConflictError) return "existing";
    throw error;
  }
}
