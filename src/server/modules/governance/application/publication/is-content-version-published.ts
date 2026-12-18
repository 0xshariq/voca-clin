import type { ContentReference } from "../../domain/content-record/content-record";
import type { ContentRegistryRepository } from "../../ports/content-registry-repository";
import type { PublicationDecisionRepository } from "../../ports/publication-decision-repository";

export async function isContentVersionPublished(
  reference: ContentReference,
  dependencies: Readonly<{
    content: Pick<ContentRegistryRepository, "findById">;
    publications: Pick<PublicationDecisionRepository, "listForContent">;
  }>,
): Promise<boolean> {
  const record = await dependencies.content.findById(reference.contentId);
  if (
    !record ||
    record.status === "retired" ||
    reference.contentId !== record.id
  ) {
    return false;
  }
  const decisions = await dependencies.publications.listForContent(record.id);
  const versionDecisions = decisions.filter(
    (decision) =>
      decision.version.module === reference.module &&
      decision.version.contentId === reference.contentId &&
      decision.version.versionId === reference.versionId,
  );
  const isCurrentPublishedVersion =
    record.status === "published" &&
    record.currentVersion?.module === reference.module &&
    record.currentVersion.contentId === reference.contentId &&
    record.currentVersion.versionId === reference.versionId;
  if (versionDecisions.length === 0) return isCurrentPublishedVersion;

  const latestTimestamp = Math.max(
    ...versionDecisions.map((decision) => decision.decidedAt.getTime()),
  );
  const latestDecisions = versionDecisions.filter(
    (decision) => decision.decidedAt.getTime() === latestTimestamp,
  );
  if (latestDecisions.some((decision) => decision.action !== "publish")) {
    return false;
  }
  return isCurrentPublishedVersion || latestDecisions.length > 0;
}
