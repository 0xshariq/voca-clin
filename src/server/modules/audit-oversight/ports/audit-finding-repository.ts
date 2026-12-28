import type { AuditFinding, AuditReviewFlag } from "../domain/audit-finding";

export interface AuditFindingRepository {
  /** Returns false when a finding with the same identifier already exists. */
  insertFinding(finding: AuditFinding): Promise<boolean>;
  findFindingById(id: string): Promise<AuditFinding | null>;
  listFindings(): Promise<readonly AuditFinding[]>;
  saveFinding(
    finding: AuditFinding,
    expectedRevision: number,
  ): Promise<boolean>;

  /** Returns false when the dedupe key already exists. */
  insertReviewFlag(flag: AuditReviewFlag): Promise<boolean>;
  listReviewFlags(): Promise<readonly AuditReviewFlag[]>;
}
