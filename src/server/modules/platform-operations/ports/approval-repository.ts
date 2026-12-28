import type { ApprovalRequest } from "../domain/approvals/approval-request";

export interface ApprovalRepository {
  insert(request: ApprovalRequest): Promise<void>;
  findById(id: string): Promise<ApprovalRequest | null>;
  list(): Promise<readonly ApprovalRequest[]>;
  /** Optimistic concurrency: succeeds only when the stored revision matches. */
  save(request: ApprovalRequest, expectedRevision: number): Promise<boolean>;
}
