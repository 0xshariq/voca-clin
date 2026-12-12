import { hasRecordedContentRights } from "../../domain/ownership-rights/content-rights";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceRepositories } from "../../ports/governance-unit-of-work";

export async function checkPublicationEligibility(
  contentId: string,
  dependencies: Readonly<{
    accessPolicy: ContentAccessPolicy;
    repositories: GovernanceRepositories;
  }>,
) {
  await dependencies.accessPolicy.authorize({
    action: "content.read",
    contentId,
  });
  const content = await dependencies.repositories.content.findById(contentId);
  if (!content) {
    return {
      eligible: false,
      reasons: ["content-not-found"] as const,
    };
  }
  if (!content.currentVersion) {
    return {
      eligible: false,
      reasons: ["current-version-missing"] as const,
    };
  }

  const [rights, review] = await Promise.all([
    dependencies.repositories.rights.listForContentVersion(
      content.id,
      content.currentVersion,
    ),
    content.activeReviewId
      ? dependencies.repositories.reviews.findById(content.activeReviewId)
      : Promise.resolve(null),
  ]);
  const reasons: string[] = [];
  if (!hasRecordedContentRights(rights, content.currentVersion)) {
    reasons.push("permission-evidence-missing");
  }
  if (review?.decision !== "approved") {
    reasons.push("approved-review-missing");
  }
  if (content.status !== "in-review" && content.status !== "unpublished") {
    reasons.push("content-not-publishable");
  }

  return { eligible: reasons.length === 0, reasons } as const;
}
