import { describe, expect, it } from "vitest";
import { createInternalUser } from "@/server/modules/identity-access/domain/user/user";
import {
  canTransitionUserStatus,
  getStatusUpdateTimestamp,
} from "@/server/modules/identity-access/domain/user/user-status";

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

  it("clamps status timestamps to the stored user timestamps", () => {
    const createdAt = new Date("2026-11-29T10:00:00.000Z");
    const currentUpdatedAt = new Date("2026-11-30T10:00:00.000Z");

    expect(
      getStatusUpdateTimestamp(
        new Date("2026-11-29T09:00:00.000Z"),
        createdAt,
        currentUpdatedAt,
      ),
    ).toEqual(currentUpdatedAt);
    expect(
      getStatusUpdateTimestamp(
        new Date("2026-12-01T10:00:00.000Z"),
        createdAt,
        currentUpdatedAt,
      ),
    ).toEqual(new Date("2026-12-01T10:00:00.000Z"));
  });

  it("does not allow a deactivated account to be reactivated", () => {
    expect(canTransitionUserStatus("active", "suspended")).toBe(true);
    expect(canTransitionUserStatus("suspended", "deactivated")).toBe(true);
    expect(canTransitionUserStatus("deactivated", "active")).toBe(false);
  });
});
