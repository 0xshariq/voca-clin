import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { createCurriculum as makeCurriculum } from "../../domain/curriculum/curriculum";
import type { CurriculumNode } from "../../domain/curriculum/curriculum-node";
import type { CurriculumAccessPolicy } from "../../ports/curriculum-access-policy";
import type { CurriculumUnitOfWork } from "../../ports/curriculum-unit-of-work";
import type { PublishedContentReader } from "../../ports/published-content-reader";
import type { ReferenceDataRepository } from "../../ports/reference-data-repository";
import { validateCurriculumReferences } from "./validate-curriculum-references";

export async function createCurriculum(
  input: Readonly<{
    id: string;
    name: string;
    referenceIds?: Parameters<typeof makeCurriculum>[0]["referenceIds"];
    nodes?: readonly CurriculumNode[];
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
    action: "curriculum.create",
  });
  const at = dependencies.now?.() ?? new Date();
  const curriculum = makeCurriculum({
    id: input.id.trim().toLowerCase(),
    name: input.name,
    referenceIds: input.referenceIds,
    nodes: input.nodes,
    createdByUserId: actor.userId,
    createdAt: at,
  });
  await validateCurriculumReferences(curriculum, dependencies);
  await dependencies.unitOfWork.transact(async (repositories) => {
    await repositories.curricula.createVersion(curriculum);
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "curriculum.create",
        resourceType: "curriculum",
        resourceId: curriculum.id,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => at },
    );
  });
  return curriculum;
}
