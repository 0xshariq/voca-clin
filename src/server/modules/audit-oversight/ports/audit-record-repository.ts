import type {
  AuditRecord,
  AuditRecordDraft,
} from "../domain/audit-record/audit-record";

export interface AuditRecordRepository {
  append(record: AuditRecordDraft): Promise<AuditRecord>;
  listFrom(sequence: number): Promise<readonly AuditRecord[]>;
}
