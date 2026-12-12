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
          contentId,
          content.currentVersion,
        )
      : Promise.resolve([]),
    content.currentVersion
      ? dependencies.repositories.reviews.findLatestForVersion({
          contentId,
          version: content.currentVersion,
        })
      : Promise.resolve(null),
    dependencies.repositories.publications.listForContent(contentId),
  ]);
  return { content, rights, review, publications } as const;
}
