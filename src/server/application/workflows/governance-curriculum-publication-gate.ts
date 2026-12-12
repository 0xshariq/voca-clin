import type {
  Curriculum,
  CurriculumPublicationEligibility,
  CurriculumPublicationGate,
  PublishedContentReader,
} from "@/server/modules/curriculum";
import type { GovernanceRepositories } from "@/server/modules/governance";
import { hasRecordedContentRights } from "@/server/modules/governance";

export class GovernanceCurriculumPublicationGate
  implements CurriculumPublicationGate
{
  constructor(
    private readonly governance: Pick<
      GovernanceRepositories,
      "content" | "rights" | "reviews"
    >,
    private readonly publishedContent: PublishedContentReader,
  ) {}

  async check(
    curriculum: Curriculum,
  ): Promise<CurriculumPublicationEligibility> {
    const version = {
      module: "curriculum",
      contentId: curriculum.id,
      versionId: String(curriculum.version),
    };
    const [record, rights, referencedContent] = await Promise.all([
      this.governance.content.findById(curriculum.id),
      this.governance.rights.listForContentVersion(curriculum.id, version),
      Promise.all(
        curriculum.nodes.flatMap((node) =>
          node.content.map((reference) =>
            this.publishedContent.isPublished(reference),
          ),
        ),
      ),
    ]);

    const review = record?.activeReviewId
      ? await this.governance.reviews.findById(record.activeReviewId)
      : null;
    return {
      rightsEvidenceRecorded: hasRecordedContentRights(rights, version),
      reviewApproved:
        record?.status === "in-review" &&
        record.currentVersion?.module === version.module &&
        record.currentVersion.contentId === version.contentId &&
        record.currentVersion.versionId === version.versionId &&
        review?.decision === "approved",
      referencedContentPublished: referencedContent.every(Boolean),
    };
  }
}
