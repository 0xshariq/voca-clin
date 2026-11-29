import { randomUUID } from "node:crypto";
import type {
  AuditOutcome,
  AuditRecord,
} from "../../domain/audit-record/audit-record";
import type { AuditRecordRepository } from "../../ports/audit-record-repository";

export type RecordAuditInput = Readonly<{
  actorId: string;
  actorKind: "user" | "system";
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: AuditOutcome;
  reason: string;
  approvals?: readonly Readonly<{
    approvalId: string;
    requesterUserId: string;
    approverUserId: string;
  }>[];
}>;

export async function appendAuditRecord(
  input: RecordAuditInput,
  dependencies: Readonly<{
    repository: AuditRecordRepository;
    now?: () => Date;
  }>,
): Promise<AuditRecord> {
  return dependencies.repository.append({
    id: randomUUID(),
    actorId: input.actorId,
    actorKind: input.actorKind,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    occurredAt: dependencies.now?.() ?? new Date(),
    outcome: input.outcome,
    reason: input.reason,
    approvals: input.approvals ?? [],
  });
}
