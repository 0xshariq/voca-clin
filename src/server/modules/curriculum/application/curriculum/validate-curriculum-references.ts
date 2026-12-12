import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import type { Curriculum } from "../../domain/curriculum/curriculum";
import { referenceDataCategories } from "../../domain/reference-data/reference-item";
import type { PublishedContentReader } from "../../ports/published-content-reader";
import type { ReferenceDataRepository } from "../../ports/reference-data-repository";

export async function validateCurriculumReferences(
  curriculum: Curriculum,
  dependencies: Readonly<{
    referenceData: ReferenceDataRepository;
    publishedContent: PublishedContentReader;
  }>,
): Promise<void> {
  for (const [category, id] of Object.entries(curriculum.referenceIds)) {
    if (!id) continue;
    const referenceCategory = referenceDataCategories.find(
      (candidate) => candidate === category,
    );
    if (!referenceCategory) {
      throw new ApplicationError(
        applicationErrorCodes.validation,
        `Unsupported curriculum reference category ${category}.`,
      );
    }
    const reference = await dependencies.referenceData.findActiveById(
      id,
      referenceCategory,
    );
    if (!reference) {
      throw new ApplicationError(
        applicationErrorCodes.validation,
        `Curriculum reference ${category}:${id} is not active.`,
      );
    }
  }

  for (const node of curriculum.nodes) {
    for (const reference of node.content) {
      if (!(await dependencies.publishedContent.isPublished(reference))) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          `Curriculum node ${node.id} references unpublished content.`,
        );
      }
    }
  }
}
