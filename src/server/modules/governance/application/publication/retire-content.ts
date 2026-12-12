import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { transitionContentRecord } from "../../domain/content-record/content-record";
import { createPublicationDecision } from "../../domain/publication/publication-decision";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceUnitOfWork } from "../../ports/governance-unit-of-work";

export async function retireContent(
  input: Readonly<{
    decisionId: string;
    contentId: string;
    reason: string;
  }>,
  dependencies: Readonly<{
    accessPolicy: ContentAccessPolicy;
    unitOfWork: GovernanceUnitOfWork;
    now?: () => Date;
  }>,
) {
  const actor = await dependencies.accessPolicy.authorize({
    action: "content.retire",
    contentId: input.contentId,
  });
  const at = dependencies.now?.() ?? new Date();

  return dependencies.unitOfWork.transact(async (repositories) => {
    const content = await repositories.content.findById(input.contentId);
    if (!content) {
      throw new ApplicationError(
        applicationErrorCodes.notFound,
        "The content record was not found.",
      );
    }
    if (content.status === "retired") {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "Content is already retired.",
      );
    }
    if (!content.currentVersion) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "Content cannot be retired without a current version.",
      );
    }

    const updatedContent = transitionContentRecord(content, "retired", at);
    const decision = createPublicationDecision({
      id: input.decisionId,
      contentId: content.id,
      version: content.currentVersion,
      action: "retire",
      actorUserId: actor.userId,
      reason: input.reason,
      decidedAt: at,
    });
    const updated = await repositories.content.updateStatus({
      id: content.id,
      expectedStatus: content.status,
      expectedVersion: content.currentVersion,
      record: updatedContent,
    });
    if (!updated) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The content changed before retirement could be recorded.",
      );
    }
    await repositories.publications.append(decision);
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "governance.content.retire",
        resourceType: "content",
        resourceId: content.id,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => at },
    );
    return decision;
  });
}
