import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { transitionCurriculum } from "../../domain/curriculum/curriculum";
import type { CurriculumAccessPolicy } from "../../ports/curriculum-access-policy";
import type { CurriculumUnitOfWork } from "../../ports/curriculum-unit-of-work";

export async function retireCurriculum(
  input: Readonly<{
    id: string;
    version: number;
    reason: string;
  }>,
  dependencies: Readonly<{
    accessPolicy: CurriculumAccessPolicy;
    unitOfWork: CurriculumUnitOfWork;
    now?: () => Date;
  }>,
) {
  const actor = await dependencies.accessPolicy.authorize({
    action: "curriculum.retire",
    curriculumId: input.id,
  });
  const at = dependencies.now?.() ?? new Date();
  return dependencies.unitOfWork.transact(async (repositories) => {
    const curriculum = await repositories.curricula.findById(input);
    if (!curriculum) {
      throw new ApplicationError(
        applicationErrorCodes.notFound,
        "The curriculum version was not found.",
      );
    }
    const retired = transitionCurriculum(curriculum, "retired", at);
    const updated = await repositories.curricula.updateStatus({
      id: curriculum.id,
      version: curriculum.version,
      expectedStatus: curriculum.status,
      curriculum: retired,
    });
    if (!updated) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The curriculum changed before retirement could be recorded.",
      );
    }
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "curriculum.retire",
        resourceType: "curriculum",
        resourceId: curriculum.id,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => at },
    );
    return retired;
  });
}
