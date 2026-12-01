export const auditOutcomes = ["success", "denied", "failure"] as const;
export type AuditOutcome = (typeof auditOutcomes)[number];

export type AuditApprovalAttribution = Readonly<{
  approvalId: string;
  requesterUserId: string;
  approverUserId: string;
}>;

export type AuditRecordDraft = Readonly<{
  id: string;
  actorId: string;
  actorKind: "user" | "system";
  action: string;
  resourceType: string;
  resourceId: string;
  occurredAt: Date;
  outcome: AuditOutcome;
  reason: string;
  approvals: readonly AuditApprovalAttribution[];
}>;

export type AuditRecord = AuditRecordDraft &
  Readonly<{
    sequence: number;
    previousHash: string;
    hash: string;
  }>;

const hashPattern = /^[a-f0-9]{64}$/;
const identifierPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function createAuditRecord(input: AuditRecord): AuditRecord {
  for (const [field, value] of Object.entries({
    id: input.id,
    actorId: input.actorId,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
  })) {
    if (!identifierPattern.test(value)) {
      throw new Error(
        `Audit ${field} must be a bounded, non-empty identifier.`,
      );
    }
  }
  if (!input.reason.trim() || input.reason.length > 500) {
    throw new Error(
      "Audit reason must be non-empty and at most 500 characters.",
    );
  }
  if (!Number.isSafeInteger(input.sequence) || input.sequence < 1) {
    throw new Error("Audit sequence must be a positive safe integer.");
  }
  if (!hashPattern.test(input.previousHash) || !hashPattern.test(input.hash)) {
    throw new Error("Audit chain hashes must be SHA-256 hex values.");
  }
  if (Number.isNaN(input.occurredAt.getTime())) {
    throw new Error("Audit occurrence time must be valid.");
  }
  for (const approval of input.approvals) {
    if (
      !identifierPattern.test(approval.approvalId) ||
      !identifierPattern.test(approval.requesterUserId) ||
      !identifierPattern.test(approval.approverUserId)
    ) {
      throw new Error(
        "Audit approval attribution must contain valid identifiers.",
      );
    }
  }

  return Object.freeze({
    ...input,
    occurredAt: new Date(input.occurredAt.getTime()),
    approvals: Object.freeze(
      input.approvals.map((approval) => Object.freeze({ ...approval })),
    ),
  });
}
