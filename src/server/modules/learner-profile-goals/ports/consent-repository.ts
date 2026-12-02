import type { ConsentRecord } from "../domain/consent/consent-record";

export interface ConsentRepository {
  append(record: Omit<ConsentRecord, "id">): Promise<ConsentRecord>;
  getHistoryForUser(userId: string): Promise<readonly ConsentRecord[]>;
  getLatestForPurpose(
    userId: string,
    purposeId: string,
    dataCategoryId: string,
  ): Promise<ConsentRecord | null>;
}
