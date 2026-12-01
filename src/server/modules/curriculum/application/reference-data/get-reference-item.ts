import type {
  ReferenceDataCategory,
  ReferenceItem,
} from "../../domain/reference-data/reference-item";
import type { ReferenceDataRepository } from "../../ports/reference-data-repository";

export function getReferenceItem(
  input: Readonly<{ id: string; category?: ReferenceDataCategory }>,
  dependencies: Readonly<{ repository: ReferenceDataRepository }>,
): Promise<ReferenceItem | null> {
  return dependencies.repository.findActiveById(input.id, input.category);
}
