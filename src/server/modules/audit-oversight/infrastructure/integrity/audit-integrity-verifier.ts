import "server-only";

import { createHash } from "node:crypto";
import {
  type AuditRecord,
  type AuditRecordDraft,
  createAuditRecord,
} from "../../domain/audit-record/audit-record";
import type {
  AuditIntegrityResult,
  AuditIntegrityVerifier,
} from "../../ports/audit-integrity-verifier";

export const initialAuditHash = "0".repeat(64);

export class Sha256AuditIntegrityVerifier implements AuditIntegrityVerifier {
  seal(
    input: AuditRecordDraft,
    sequence: number,
    previousHash: string,
  ): AuditRecord {
    const hash = calculateHash(input, sequence, previousHash);
    return createAuditRecord({ ...input, sequence, previousHash, hash });
  }

  verifyChain(records: readonly AuditRecord[]): AuditIntegrityResult {
    let previousHash = initialAuditHash;
    let expectedSequence = 1;

    for (const record of records) {
      if (
        record.sequence !== expectedSequence ||
        record.previousHash !== previousHash ||
        !isValidRecordHash(record)
      ) {
        return {
          valid: false,
          anchored: false,
          lastVerifiedSequence: expectedSequence - 1,
        };
      }
      previousHash = record.hash;
      expectedSequence += 1;
    }

    return {
      valid: true,
      anchored: false,
      lastVerifiedSequence: expectedSequence - 1,
    };
  }
}

function isValidRecordHash(record: AuditRecord): boolean {
  return (
    calculateHash(record, record.sequence, record.previousHash) ===
      record.hash ||
    calculateLegacyHash(record, record.sequence, record.previousHash) ===
      record.hash
  );
}

function calculateHash(
  input: AuditRecordDraft,
  sequence: number,
  previousHash: string,
): string {
  return calculateHashWithApprovalOrder(
    input,
    sequence,
    previousHash,
    compareCodeUnits,
  );
}

function calculateLegacyHash(
  input: AuditRecordDraft,
  sequence: number,
  previousHash: string,
): string {
  return calculateHashWithApprovalOrder(
    input,
    sequence,
    previousHash,
    (left, right) => left.localeCompare(right),
  );
}

function compareCodeUnits(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function calculateHashWithApprovalOrder(
  input: AuditRecordDraft,
  sequence: number,
  previousHash: string,
  compareApprovalIds: (left: string, right: string) => number,
): string {
  const canonicalRecord = JSON.stringify({
    id: input.id,
    actorId: input.actorId,
    actorKind: input.actorKind,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    occurredAt: input.occurredAt.toISOString(),
    outcome: input.outcome,
    reason: input.reason,
    approvals: [...input.approvals]
      .map(({ approvalId, requesterUserId, approverUserId }) => ({
        approvalId,
        requesterUserId,
        approverUserId,
      }))
      .sort((left, right) =>
        compareApprovalIds(left.approvalId, right.approvalId),
      ),
    sequence,
    previousHash,
  });

  return createHash("sha256").update(canonicalRecord).digest("hex");
}
