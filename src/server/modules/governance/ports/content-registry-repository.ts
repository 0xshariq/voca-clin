import type {
  ContentRecord,
  ContentRecordStatus,
  ContentReference,
} from "../domain/content-record/content-record";

export interface ContentRegistryRepository {
  create(record: ContentRecord): Promise<void>;
  findById(id: string): Promise<ContentRecord | null>;
  updateStatus(
    input: Readonly<{
      id: string;
      expectedStatus: ContentRecordStatus;
      expectedVersion: ContentReference | null;
      record: ContentRecord;
    }>,
  ): Promise<boolean>;
  updateCurrentVersion(
    input: Readonly<{
      id: string;
      expectedStatus: ContentRecordStatus;
      expectedVersion: ContentReference | null;
      version: ContentReference;
      updatedAt: Date;
    }>,
  ): Promise<boolean>;
}
