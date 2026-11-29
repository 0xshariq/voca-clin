import { describe, expect, it } from "vitest";
import { createInternalUser } from "@/server/modules/identity-access/domain/user/user";
import { canTransitionUserStatus } from "@/server/modules/identity-access/domain/user/user-status";

describe("internal user", () => {
  it("requires valid, ordered timestamps", () => {
    const createdAt = new Date("2026-11-29T10:00:00.000Z");
    expect(() =>
      createInternalUser({
        id: "user_1",
        status: "active",
        createdAt,
        updatedAt: new Date("2026-11-29T09:59:59.000Z"),
      }),
    ).toThrow("timestamps must be valid and ordered");
  });

  it("does not allow a deactivated account to be reactivated", () => {
    expect(canTransitionUserStatus("active", "suspended")).toBe(true);
    expect(canTransitionUserStatus("suspended", "deactivated")).toBe(true);
    expect(canTransitionUserStatus("deactivated", "active")).toBe(false);
  });
});
