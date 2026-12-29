import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { submitContentForReview } from "../../domain/content-record/content-record";
import { startContentReview as createPendingContentReview } from "../../domain/review/content-review";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceUnitOfWork } from "../../ports/governance-unit-of-work";

export async function startContentReview(
  input: Readonly<{
    id: string;
    contentId: string;
    reason: string;
    assignedReviewerId?: string;
    expectedVersion?: { module: string; contentId: string; versionId: string };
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

    if (
      input.expectedVersion &&
      (input.expectedVersion.module !== content.currentVersion.module ||
        input.expectedVersion.contentId !== content.currentVersion.contentId ||
        input.expectedVersion.versionId !== content.currentVersion.versionId)
    ) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The draft version changed. Reload it before submitting.",
      );
    }
    if (content.currentVersion.module === "examinations") {
      if (
        !input.assignedReviewerId ||
        !content.reviewDomain ||
        !repositories.reviewerAuthority ||
        input.assignedReviewerId === actor.userId ||
        input.assignedReviewerId === content.createdByUserId
      )
        throw new ApplicationError(
          applicationErrorCodes.forbidden,
          "An independent examination reviewer is required.",
        );
      await repositories.reviewerAuthority.verify(
        input.assignedReviewerId,
        content.reviewDomain,
        at,
      );
    }
    const review = createPendingContentReview({
      id: input.id,
      contentId: content.id,
      version: content.currentVersion,
      startedByUserId: actor.userId,
      assignedReviewerId: input.assignedReviewerId,
      startedAt: at,
    });
    const updatedContent = submitContentForReview(content, review.id, at);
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
