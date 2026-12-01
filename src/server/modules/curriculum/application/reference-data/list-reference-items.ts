import type { ReferenceDataCategory } from "../../domain/reference-data/reference-item";
import type { ReferenceDataRepository } from "../../ports/reference-data-repository";

export function listReferenceItems(
  category: ReferenceDataCategory,
  dependencies: Readonly<{ repository: ReferenceDataRepository }>,
) {
  return dependencies.repository.listActiveByCategory(category);
}
