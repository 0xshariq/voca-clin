import type { CurriculumRepository } from "../../ports/curriculum-repository";

export async function listPublishedCurricula(
  dependencies: Readonly<{
    repository: CurriculumRepository;
  }>,
) {
  return dependencies.repository.listPublished();
}
