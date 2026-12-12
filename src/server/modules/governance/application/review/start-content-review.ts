import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { transitionContentRecord } from "../../domain/content-record/content-record";
import { startContentReview as createPendingContentReview } from "../../domain/review/content-review";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceUnitOfWork } from "../../ports/governance-unit-of-work";

export async function startContentReview(
  input: Readonly<{
    id: string;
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
    action: "content.review.submit",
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
    if (content.status !== "draft" || !content.currentVersion) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "Only a draft with a current version can be submitted for review.",
      );
    }

    const review = createPendingContentReview({
      id: input.id,
      contentId: content.id,
      version: content.currentVersion,
      startedByUserId: actor.userId,
      startedAt: at,
    });
    const updatedContent = transitionContentRecord(content, "in-review", at);
    const updated = await repositories.content.updateStatus({
      id: content.id,
      expectedStatus: content.status,
      expectedVersion: content.currentVersion,
      record: updatedContent,
    });
    if (!updated) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The content changed before review could start.",
      );
    }
    await repositories.reviews.create(review);
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "governance.content.review.submit",
        resourceType: "content",
        resourceId: content.id,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => at },
    );
    return review;
  });
}
