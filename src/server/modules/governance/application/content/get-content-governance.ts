import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceRepositories } from "../../ports/governance-unit-of-work";

export async function getContentGovernance(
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
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The content record was not found.",
    );
  }

  const [rights, review, publications] = await Promise.all([
    content.currentVersion
      ? dependencies.repositories.rights.listForContentVersion(
          content.id,
          content.currentVersion,
        )
      : Promise.resolve([]),
    content.activeReviewId
      ? dependencies.repositories.reviews.findById(content.activeReviewId)
      : Promise.resolve(null),
    dependencies.repositories.publications.listForContent(content.id),
  ]);
  return { content, rights, review, publications } as const;
}
