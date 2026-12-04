import { describe, expect, it } from "vitest";
import {
  createOrganizationMembership,
  membershipHasPermission,
} from "@/server/modules/organizations/domain/membership/membership";
import {
  organizationRoles,
  roleHasOrganizationPermission,
} from "@/server/modules/organizations/domain/membership/organization-role";

describe("organization roles", () => {
  it("exposes the six approved tenant roles independently of staff roles", () => {
    expect(organizationRoles).toEqual([
      "owner",
      "admin",
      "coordinator",
      "teacher",
      "evaluator",
      "learner",
    ]);
  });

  it("limits permissions to the selected active tenant membership", () => {
    const membership = createOrganizationMembership({
      id: "membership-1",
      organizationId: "org-a",
      userId: "user-1",
      roles: ["coordinator"],
      joinedAt: new Date("2026-12-03T00:00:00Z"),
    });
    expect(membershipHasPermission(membership, "org-a", "members:invite")).toBe(
      true,
    );
    expect(membershipHasPermission(membership, "org-b", "members:invite")).toBe(
      false,
    );
    expect(
      roleHasOrganizationPermission("evaluator", "assignments:manage"),
    ).toBe(false);
    expect(roleHasOrganizationPermission("learner", "members:manage")).toBe(
      false,
    );
    expect(roleHasOrganizationPermission("owner", "organization:close")).toBe(
      true,
    );
    expect(roleHasOrganizationPermission("admin", "organization:close")).toBe(
      false,
    );
    expect(roleHasOrganizationPermission("teacher", "cohorts:read")).toBe(true);
    expect(roleHasOrganizationPermission("teacher", "assignments:read")).toBe(
      true,
    );
    expect(roleHasOrganizationPermission("teacher", "cohorts:manage")).toBe(
      false,
    );
    expect(roleHasOrganizationPermission("teacher", "members:read")).toBe(
      false,
    );
  });
});
