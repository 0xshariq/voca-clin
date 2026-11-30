import { describe, expect, it, vi } from "vitest";
import { createStaffMember } from "@/server/modules/platform-operations/domain/staff-governance/staff-member";
import { StaffAccessPolicyProvider } from "@/server/modules/platform-operations/infrastructure/authorization/staff-access-policy-provider";
import type { StaffPermissionCatalog } from "@/server/modules/platform-operations/ports/staff-permission-policy";
import type { StaffRepository } from "@/server/modules/platform-operations/ports/staff-repository";

const staff = createStaffMember({
  id: "staff_1",
  userId: "user_1",
  status: "active",
  roles: ["auditor"],
  createdAt: new Date("2026-11-29T10:00:00.000Z"),
  updatedAt: new Date("2026-11-29T10:00:00.000Z"),
});

function createProvider() {
  const repository: StaffRepository = {
    findByUserId: vi.fn().mockResolvedValue(staff),
    listGrants: vi.fn().mockResolvedValue([]),
    listRestrictions: vi.fn().mockResolvedValue([]),
  };
  const catalog: StaffPermissionCatalog = {
    getRolePermissions: vi
      .fn()
      .mockResolvedValue([
        { code: "audit.read", scope: "platform", capability: "read" },
      ]),
  };
  return new StaffAccessPolicyProvider(repository, catalog);
}

describe("StaffAccessPolicyProvider", () => {
  it("requires a verified second factor for every active staff role", async () => {
    const provider = createProvider();

    await expect(
      provider.evaluate({
        userId: staff.userId,
        permission: "audit.read",
        scope: "platform",
        capability: "read",
        secondFactorVerified: false,
      }),
    ).resolves.toEqual({ allowed: false, reason: "mfa-required" });
  });

  it("evaluates the requested capability after staff MFA is verified", async () => {
    const provider = createProvider();

    await expect(
      provider.evaluate({
        userId: staff.userId,
        permission: "audit.read",
        scope: "platform",
        capability: "read",
        secondFactorVerified: true,
      }),
    ).resolves.toEqual({ allowed: true, reason: "granted" });
  });
});
