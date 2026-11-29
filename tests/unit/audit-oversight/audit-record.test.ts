import { describe, expect, it } from "vitest";
import type { AuditRecordDraft } from "@/server/modules/audit-oversight/domain/audit-record/audit-record";
import {
  initialAuditHash,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight/infrastructure/integrity/audit-integrity-verifier";

const draft: AuditRecordDraft = {
  id: "audit_1",
  actorId: "user_1",
  actorKind: "user",
  action: "staff.role.assignment",
  resourceType: "staff_member",
  resourceId: "staff_2",
  occurredAt: new Date("2026-11-29T12:00:00.000Z"),
  outcome: "success",
  reason: "Approved staff role assignment",
  approvals: [
    {
      approvalId: "approval_1",
      requesterUserId: "user_1",
      approverUserId: "user_2",
    },
  ],
};

describe("audit hash chain", () => {
  it("seals sequential records and reports the chain as unanchored", () => {
    const verifier = new Sha256AuditIntegrityVerifier();
    const first = verifier.seal(draft, 1, initialAuditHash);
    const second = verifier.seal({ ...draft, id: "audit_2" }, 2, first.hash);

    expect(verifier.verifyChain([first, second])).toEqual({
      valid: true,
      anchored: false,
      lastVerifiedSequence: 2,
    });
  });

  it("detects modified records and gaps", () => {
    const verifier = new Sha256AuditIntegrityVerifier();
    const first = verifier.seal(draft, 1, initialAuditHash);
    const second = verifier.seal({ ...draft, id: "audit_2" }, 2, first.hash);

    expect(
      verifier.verifyChain([{ ...first, reason: "changed" }, second]).valid,
    ).toBe(false);
    expect(verifier.verifyChain([second]).valid).toBe(false);
  });
});
