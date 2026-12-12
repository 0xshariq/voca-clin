import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { transitionContentRecord } from "../../domain/content-record/content-record";
import { hasRecordedContentRights } from "../../domain/ownership-rights/content-rights";
import { createPublicationDecision } from "../../domain/publication/publication-decision";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceUnitOfWork } from "../../ports/governance-unit-of-work";

export async function publishContentVersion(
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
    action: "content.publish",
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
    if (!content.currentVersion) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "Content cannot be published without a current version.",
      );
    }
    if (content.status !== "in-review" && content.status !== "unpublished") {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "Only reviewed or previously published content can be published.",
      );
    }
    const [rights, review] = await Promise.all([
      repositories.rights.listForContentVersion(
        content.id,
        content.currentVersion,
      ),
      repositories.reviews.findLatestForVersion({
        contentId: content.id,
        version: content.currentVersion,
      }),
    ]);
    if (!hasRecordedContentRights(rights, content.currentVersion)) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "Content cannot be published without recorded permission evidence.",
      );
    }
    if (review?.decision !== "approved") {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "Content cannot be published without an approved review for its current version.",
      );
    }

    const updatedContent = transitionContentRecord(content, "published", at);
    const decision = createPublicationDecision({
      id: input.decisionId,
      contentId: content.id,
      version: content.currentVersion,
      action: "publish",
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
        "The content changed before publication could be recorded.",
      );
    }
    await repositories.publications.append(decision);
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "governance.content.publish",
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
