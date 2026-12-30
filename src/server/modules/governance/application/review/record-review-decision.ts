import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { transitionContentRecord } from "../../domain/content-record/content-record";
import { decideContentReview } from "../../domain/review/content-review";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceUnitOfWork } from "../../ports/governance-unit-of-work";

export async function recordReviewDecision(
  input: Readonly<{
    reviewId: string;
    decision: "approved" | "rejected";
    reason: string;
  }>,
  dependencies: Readonly<{
    accessPolicy: ContentAccessPolicy;
    unitOfWork: GovernanceUnitOfWork;
    now?: () => Date;
  }>,
) {
  const at = dependencies.now?.() ?? new Date();

  return dependencies.unitOfWork.transact(async (repositories) => {
    const review = await repositories.reviews.findById(input.reviewId);
    if (!review) {
      throw new ApplicationError(
        applicationErrorCodes.notFound,
        "The content review was not found.",
      );
    }
    const actor = await dependencies.accessPolicy.authorize({
      action: "content.review.decide",
      contentId: review.contentId,
    });
    const content = await repositories.content.findById(review.contentId);
    if (
      !content ||
      content.status !== "in-review" ||
      content.activeReviewId !== review.id ||
      content.currentVersion?.module !== review.version.module ||
      content.currentVersion.contentId !== review.version.contentId ||
      content.currentVersion.versionId !== review.version.versionId
    ) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The content is no longer in review for this version.",
      );
    }
    const decision = decideContentReview(review, {
      decision: input.decision,
      reviewerUserId: actor.userId,
      reason: input.reason,
      decidedAt: at,
    });
    if (
      !repositories.reviewerAuthority ||
      content.createdByUserId === actor.userId
    )
      throw new ApplicationError(
        applicationErrorCodes.forbidden,
        "An independent qualified reviewer is required.",
      );
    const requiredDomain = content.reviewDomain;
    if (!requiredDomain)
      throw new ApplicationError(
        applicationErrorCodes.forbidden,
        "The academic review domain is missing.",
      );
    const qualification = await repositories.reviewerAuthority.verify(
      actor.userId,
      requiredDomain,
      at,
    );
    const updated = await repositories.reviews.update(
      { ...decision, qualification },
      "pending",
    );
    if (!updated) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The content review was already decided.",
      );
    }
    if (decision.decision === "rejected") {
      const draft = transitionContentRecord(content, "draft", at);
      const statusUpdated = await repositories.content.updateStatus({
        id: content.id,
        expectedStatus: "in-review",
        expectedVersion: content.currentVersion,
        record: draft,
      });
      if (!statusUpdated) {
        throw new ApplicationError(
          applicationErrorCodes.conflict,
          "The content changed before the review decision was recorded.",
        );
      }
    }
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: `governance.content.review.${decision.decision}`,
        resourceType: "content",
        resourceId: review.contentId,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => at },
    );
    return { ...decision, qualification };
  });
}
