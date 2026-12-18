import type { CurriculumRepository } from "../../ports/curriculum-repository";

export async function getPublishedCurriculumVersion(
  input: Readonly<{ id: string; version: number }>,
  dependencies: Readonly<{ repository: CurriculumRepository }>,
) {
  const curriculum = await dependencies.repository.findById(input);
  return curriculum?.status === "published" ? curriculum : null;
}
