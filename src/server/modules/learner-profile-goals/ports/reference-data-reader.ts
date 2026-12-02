import type {
  ReferenceDataCategory,
  ReferenceItem,
} from "@/server/modules/curriculum";

export interface ReferenceDataReader {
  listActiveByCategory(
    category: ReferenceDataCategory,
  ): Promise<readonly ReferenceItem[]>;
  findActiveById(
    id: string,
    category?: ReferenceDataCategory,
  ): Promise<ReferenceItem | null>;
}
