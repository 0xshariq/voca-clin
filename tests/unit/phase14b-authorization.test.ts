import { expect, it, vi } from "vitest";
import {
  decideApprovalRequest,
  getRolePermissions,
  requestApproval,
  type StaffRole,
  StaticStaffPermissionCatalog,
} from "@/server/modules/platform-operations";

const at = new Date("2026-12-28T12:00:00Z");
const input = {
  actionType: "discovery_authorization" as const,
  summary: "Public discovery",
  reason: "Catalogue",
  targetType: "curriculum",
  targetId: "resource",
  targetVersion: "1",
  scope: "public",
  payload: { discoverable: true },
  requesterUserId: "requester",
};
function dependencies(role: StaffRole) {
  return {
    approvals: {
      insert: vi.fn(),
      findById: vi.fn(),
      list: vi.fn(),
      save: vi.fn(),
    },
    staff: {
      findByUserId: async (userId: string) => ({
        userId,
        id: "staff",
        status: "active" as const,
        roles: [role],
        createdAt: at,
        updatedAt: at,
      }),
      listGrants: async () => [],
      listRestrictions: async () => [],
    },
    catalog: new StaticStaffPermissionCatalog(),
    now: () => at,
  };
}

it("requires a CAA and an exact version, then independent review", async () => {
  const caa = dependencies("content_academic_administrator");
  await expect(
    requestApproval(input, dependencies("platform_owner")),
  ).rejects.toThrow();
  await expect(
    requestApproval({ ...input, targetVersion: null }, caa),
  ).rejects.toThrow();
  const request = await requestApproval(input, caa);
  expect(request.status).toBe("pending");
  const decision = {
    decision: "approved" as const,
    approverUserId: "requester",
    approverCapabilities: ["content.publish.approve"],
    at,
  };
  expect(() => decideApprovalRequest(request, decision)).toThrow();
  expect(
    decideApprovalRequest(request, { ...decision, approverUserId: "owner" })
      .status,
  ).toBe("approved");
});

it("limits enquiry privileges to support and platform administrators", () => {
  for (const role of [
    "platform_owner",
    "auditor",
    "operations_analyst",
    "trust_safety_officer",
    "content_academic_administrator",
  ] as const) {
    expect(
      getRolePermissions(role).some((p) => p.code.startsWith("enquiries.")),
    ).toBe(false);
  }
  expect(getRolePermissions("support_specialist").map((p) => p.code)).toContain(
    "enquiries.handle",
  );
  expect(
    getRolePermissions("support_specialist").map((p) => p.code),
  ).not.toContain("enquiries.assign");
  expect(
    getRolePermissions("platform_administrator").map((p) => p.code),
  ).toContain("enquiries.assign");
});
