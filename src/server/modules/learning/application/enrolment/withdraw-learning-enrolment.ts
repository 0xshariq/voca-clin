import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { withdrawLearningEnrolment as withdrawDomainEnrolment } from "../../domain/enrolment/learning-enrolment";
import type { LearningRepository } from "../../ports/learning-repository";

export async function withdrawLearningEnrolment(
  input: Readonly<{ enrolmentId: string; learnerUserId: string }>,
  dependencies: Readonly<{
    enrolments: Pick<
      LearningRepository,
      "findByIdForLearner" | "updateLifecycle"
    >;
    now?: () => Date;
  }>,
) {
  const enrolment = await dependencies.enrolments.findByIdForLearner({
    enrolmentId: input.enrolmentId,
    learnerUserId: input.learnerUserId,
  });
  if (!enrolment) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The learning enrollment was not found.",
    );
  }
  if (enrolment.context.kind !== "personal") {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "Institutional withdrawal is unavailable until the organization's withdrawal policy can be verified.",
    );
  }
  if (enrolment.status !== "active") {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The learning enrollment changed. Reload and retry.",
    );
  }

  const withdrawn = withdrawDomainEnrolment(enrolment, {
    actorUserId: input.learnerUserId,
    policy: "personal",
    at: dependencies.now?.() ?? new Date(),
  });
  const updated = await dependencies.enrolments.updateLifecycle({
    enrolment: withdrawn,
    expectedRevision: enrolment.revision,
  });
  if (!updated) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The learning enrollment changed. Reload and retry.",
    );
  }
  return withdrawn;
}
