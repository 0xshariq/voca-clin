import type {
  ReferenceDataCategory,
  ReferenceItem,
} from "../domain/reference-data/reference-item";

export interface ReferenceDataRepository {
  listActiveByCategory(
    category: ReferenceDataCategory,
  ): Promise<readonly ReferenceItem[]>;
  findActiveById(
    id: string,
    category?: ReferenceDataCategory,
  ): Promise<ReferenceItem | null>;
}

export interface ApprovedReferenceDataWriter {
  insertApproved(items: readonly ReferenceItem[]): Promise<void>;
}
