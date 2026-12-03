import { describe, expect, it, vi } from "vitest";
import { registerOrganization } from "@/server/modules/organizations/application/organizations/register-organization";

describe("organization registration", () => {
  it("creates a tenant with exactly one initial owner membership atomically through its port", async () => {
    const register = vi.fn().mockResolvedValue(undefined);
    const organization = await registerOrganization(
      {
        organizationId: "507f1f77bcf86cd799439011",
        membershipId: "507f1f77bcf86cd799439012",
        name: "Example College",
        ownerUserId: "internal-user-1",
        at: new Date("2026-12-03T00:00:00Z"),
      },
      { repository: { register } },
    );
    expect(organization.verifiedAt).toBeNull();
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({
        organization: expect.objectContaining({
          id: organization.id,
          status: "active",
        }),
        ownerMembership: expect.objectContaining({
          organizationId: organization.id,
          userId: "internal-user-1",
          roles: ["owner"],
        }),
      }),
    );
  });
});
