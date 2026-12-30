import { expect, it } from "vitest";
import {
  changeQualification,
  createReviewerQualification,
  qualificationStatus,
  verifiedSnapshot,
} from "@/server/modules/governance";
import { getEffectivePermissions } from "@/server/modules/platform-operations/domain/staff-governance/effective-permissions";
import { getRolePermissionCodes } from "@/server/modules/platform-operations/domain/staff-governance/permission-catalog";

const at = new Date("2026-12-29T00:00:00Z");
const expiresAt = new Date("2026-12-30T00:00:00Z");
const pending = createReviewerQualification(
  {
    id: "q",
    staffId: "staff",
    category: "academic",
    domains: ["general-english"],
    expertise: "language",
    qualifications: "test",
    evidence: ["evidence"],
    notes: "Pending",
    expiresAt,
  },
  "manager",
  at,
);
const decision = {
  actorId: "manager",
  actorStaffId: "manager-id",
  subjectUserId: "subject",
  notes: "Evidence reviewed",
  at,
  approvedBy: "approver",
  status: "verified" as const,
};
it("requires independent authority and refuses a missing, expired or unrelated qualification", () => {
  expect(() =>
    changeQualification(pending, { ...decision, actorStaffId: "staff" }),
  ).toThrow();
  expect(() =>
    changeQualification(pending, { ...decision, approvedBy: "subject" }),
  ).toThrow();
  expect(() =>
    changeQualification(pending, { ...decision, approvedBy: "manager" }),
  ).toThrow();
  expect(() =>
    changeQualification(pending, { ...decision, approvedBy: undefined }),
  ).toThrow();
  expect(() =>
    verifiedSnapshot(pending, "staff", "general-english", at),
  ).toThrow();
  const verified = changeQualification(pending, decision);
  expect(
    verifiedSnapshot(verified, "staff", "general-english", at).approvedBy,
  ).toBe("approver");
  expect(() =>
    verifiedSnapshot(verified, "other", "general-english", at),
  ).toThrow();
  expect(() => verifiedSnapshot(verified, "staff", "medicine", at)).toThrow();
  expect(() =>
    verifiedSnapshot(verified, "staff", "content-rights", at),
  ).toThrow();
  expect(qualificationStatus(verified, expiresAt)).toBe("expired");
  expect(() =>
    verifiedSnapshot(verified, "staff", "general-english", expiresAt),
  ).toThrow();
  const suspended = changeQualification(verified, {
    ...decision,
    status: "suspended",
  });
  expect(() =>
    verifiedSnapshot(suspended, "staff", "general-english", at),
  ).toThrow();
  expect(() =>
    changeQualification(suspended, {
      ...decision,
      status: "revoked",
      approvedBy: undefined,
    }),
  ).toThrow();
  expect(
    changeQualification(suspended, { ...decision, status: "revoked" }).status,
  ).toBe("revoked");
});
it("requires an explicit expiring grant and an eligible role", () => {
  const code = "reviewer_qualifications.manage";
  const grant = {
    code,
    scope: "platform",
    capability: "write" as const,
    expiresAt,
  };
  for (const role of [
    "platform_owner",
    "platform_administrator",
    "content_academic_administrator",
    "support_specialist",
    "auditor",
  ] as const) {
    expect(getRolePermissionCodes(role)).not.toContain(code);
    const evaluate = (when: Date) =>
      getEffectivePermissions({
        roles: [role],
        rolePermissions: new Map(),
        grants: [grant],
        restrictions: [],
        at: when,
      });
    expect(evaluate(at).length).toBe(
      role === "platform_owner" || role === "platform_administrator" ? 1 : 0,
    );
    expect(evaluate(expiresAt)).toHaveLength(0);
  }
});

it("requires an exact verified predecessor for expansion and an expired one for renewal", async () => {
  const { validateSuccessor } = await import(
    "@/server/modules/governance/domain/review/reviewer-qualification"
  );
  const previous = changeQualification(pending, decision);
  const expanded = createReviewerQualification(
    {
      ...pendingInput(),
      id: "q2",
      domains: ["general-english", "healthcare-english"],
      predecessor: {
        id: previous.id,
        revision: previous.revision,
        operation: "expand",
      },
    },
    "manager",
    at,
  );
  expect(() => validateSuccessor(previous, expanded, at)).not.toThrow();
  expect(() =>
    validateSuccessor({ ...previous, revision: 3 }, expanded, at),
  ).toThrow();
  expect(() => validateSuccessor(previous, expanded, expiresAt)).toThrow();
  const renewed = createReviewerQualification(
    {
      ...pendingInput(),
      id: "q3",
      expiresAt: null,
      predecessor: {
        id: previous.id,
        revision: previous.revision,
        operation: "renew",
      },
    },
    "manager",
    expiresAt,
  );
  expect(() => validateSuccessor(previous, renewed, expiresAt)).not.toThrow();
  expect(() =>
    validateSuccessor({ ...previous, supersededBy: "q4" }, renewed, expiresAt),
  ).toThrow();
  function pendingInput() {
    return {
      staffId: pending.staffId,
      category: pending.category,
      domains: pending.domains,
      expertise: pending.expertise,
      qualifications: pending.qualifications,
      evidence: pending.evidence,
      notes: pending.notes,
      expiresAt: pending.expiresAt,
    };
  }
});
