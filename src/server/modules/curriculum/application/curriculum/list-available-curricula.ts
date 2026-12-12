import type { CurriculumReferenceIds } from "../../domain/curriculum/curriculum";
import type { CurriculumAccessPolicy } from "../../ports/curriculum-access-policy";
import type { CurriculumRepository } from "../../ports/curriculum-repository";

export async function listAvailableCurricula(
  input: Readonly<{ referenceIds?: CurriculumReferenceIds }> = {},
  dependencies: Readonly<{
    accessPolicy: CurriculumAccessPolicy;
    repository: CurriculumRepository;
  }>,
) {
  await dependencies.accessPolicy.authorize({ action: "curriculum.read" });
  return dependencies.repository.listPublished(input.referenceIds);
}
