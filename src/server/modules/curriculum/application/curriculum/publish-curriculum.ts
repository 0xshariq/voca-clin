import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { transitionContentRecord } from "@/server/modules/governance";
import { transitionCurriculum } from "../../domain/curriculum/curriculum";
import type { CurriculumAccessPolicy } from "../../ports/curriculum-access-policy";
import type { CurriculumPublicationGate } from "../../ports/curriculum-publication-gate";
import type { CurriculumUnitOfWork } from "../../ports/curriculum-unit-of-work";

export async function publishCurriculum(
  input: Readonly<{
    id: string;
    version: number;
    reason: string;
  }>,
  dependencies: Readonly<{
    accessPolicy: CurriculumAccessPolicy;
    publicationGate: CurriculumPublicationGate;
    unitOfWork: CurriculumUnitOfWork;
    now?: () => Date;
  }>,
) {
  const actor = await dependencies.accessPolicy.authorize({
    action: "curriculum.publish",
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
    if (curriculum.status !== "draft") {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "Only a draft curriculum version can be published.",
      );
    }
    const eligibility = await dependencies.publicationGate.check(curriculum);
    if (
      !eligibility.rightsEvidenceRecorded ||
      !eligibility.reviewApproved ||
      !eligibility.referencedContentPublished
    ) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The curriculum requires recorded rights evidence, an approved review, and published referenced content.",
      );
    }
    const governanceContent = await repositories.governanceContent.findById(
      curriculum.id,
    );
    if (
      !governanceContent ||
      governanceContent.status !== "in-review" ||
      governanceContent.currentVersion?.module !== "curriculum" ||
      governanceContent.currentVersion.contentId !== curriculum.id ||
      governanceContent.currentVersion.versionId !== String(curriculum.version)
    ) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The matching curriculum governance version is not in review.",
      );
    }
    const published = transitionCurriculum(curriculum, "published", at);
    const updated = await repositories.curricula.updateStatus({
      id: curriculum.id,
      version: curriculum.version,
      expectedStatus: "draft",
      curriculum: published,
    });
    if (!updated) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The curriculum changed before publication could be recorded.",
      );
    }
    const publishedGovernanceContent = transitionContentRecord(
      governanceContent,
      "published",
      at,
    );
    const governanceUpdated = await repositories.governanceContent.updateStatus(
      {
        id: governanceContent.id,
        expectedStatus: "in-review",
        expectedVersion: governanceContent.currentVersion,
        record: publishedGovernanceContent,
      },
    );
    if (!governanceUpdated) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The curriculum governance record changed before publication could be recorded.",
      );
    }
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "curriculum.publish",
        resourceType: "curriculum",
        resourceId: curriculum.id,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => at },
    );
    return published;
  });
}
