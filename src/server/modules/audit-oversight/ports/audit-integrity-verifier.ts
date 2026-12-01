import type {
  AuditRecord,
  AuditRecordDraft,
} from "../domain/audit-record/audit-record";

export type AuditIntegrityResult = Readonly<{
  valid: boolean;
  anchored: false;
  lastVerifiedSequence: number;
}>;

export interface AuditIntegrityVerifier {
  seal(
    input: AuditRecordDraft,
    sequence: number,
    previousHash: string,
  ): AuditRecord;
  verifyChain(records: readonly AuditRecord[]): AuditIntegrityResult;
}
