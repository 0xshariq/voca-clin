import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import type { CurriculumReferenceIds } from "../../domain/curriculum/curriculum";
import { reviseCurriculumStructure } from "../../domain/curriculum/curriculum";
import type { CurriculumNode } from "../../domain/curriculum/curriculum-node";
import type { CurriculumAccessPolicy } from "../../ports/curriculum-access-policy";
import type { CurriculumUnitOfWork } from "../../ports/curriculum-unit-of-work";
import type { PublishedContentReader } from "../../ports/published-content-reader";
import type { ReferenceDataRepository } from "../../ports/reference-data-repository";
import { validateCurriculumReferences } from "./validate-curriculum-references";

export async function updateCurriculumStructure(
  input: Readonly<{
    id: string;
    expectedVersion: number;
    name?: string;
    referenceIds?: CurriculumReferenceIds;
    nodes: readonly CurriculumNode[];
    reason: string;
  }>,
  dependencies: Readonly<{
    accessPolicy: CurriculumAccessPolicy;
    unitOfWork: CurriculumUnitOfWork;
    referenceData: ReferenceDataRepository;
    publishedContent: PublishedContentReader;
    now?: () => Date;
  }>,
) {
  const actor = await dependencies.accessPolicy.authorize({
    action: "curriculum.update",
    curriculumId: input.id,
  });
  const at = dependencies.now?.() ?? new Date();
  return dependencies.unitOfWork.transact(async (repositories) => {
    const current = await repositories.curricula.findById({ id: input.id });
    if (!current) {
      throw new ApplicationError(
        applicationErrorCodes.notFound,
        "The curriculum was not found.",
      );
    }
    if (current.version !== input.expectedVersion) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The curriculum changed after the editor loaded it.",
      );
    }
    const revised = reviseCurriculumStructure(current, {
      name: input.name,
      referenceIds: input.referenceIds,
      nodes: input.nodes,
      at,
    });
    await validateCurriculumReferences(revised, dependencies);
    await repositories.curricula.createVersion(revised);
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "curriculum.revise",
        resourceType: "curriculum",
        resourceId: revised.id,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => at },
    );
    return revised;
  });
}
