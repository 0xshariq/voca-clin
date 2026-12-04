import { describe, expect, it } from "vitest";
import { createEntitlementGrant } from "@/server/modules/commercial/domain/entitlement-grant/create-entitlement-grant";

describe("entitlement grant invariants", () => {
  const startsAt = new Date("2026-12-01T00:00:00.000Z");
  it("preserves grant source and capabilities independently", () => {
    const grant = createEntitlementGrant({
      id: "grant-a",
      subjectUserId: "user-a",
      source: { kind: "organization", organizationId: "org-a" },
      capabilities: ["learn", "assess"],
      startsAt,
    });
    expect(grant).toMatchObject({
      subjectUserId: "user-a",
      source: { kind: "organization", organizationId: "org-a" },
      capabilities: ["learn", "assess"],
      endsAt: null,
      revokedAt: null,
    });
  });
  it("normalizes matching personal grant owners before returning", () => {
    const grant = createEntitlementGrant({
      id: "grant-a",
      subjectUserId: " user-a ",
      source: { kind: "personal", userId: " user-a " },
      capabilities: ["learn"],
      startsAt,
    });
    expect(grant.subjectUserId).toBe("user-a");
    expect(grant.source).toEqual({ kind: "personal", userId: "user-a" });
  });

  it("rejects personal grants sourced from another user and invalid intervals", () => {
    expect(() =>
      createEntitlementGrant({
        id: "grant-a",
        subjectUserId: "user-a",
        source: { kind: "personal", userId: "user-b" },
        capabilities: ["learn"],
        startsAt,
      }),
    ).toThrow();
    expect(() =>
      createEntitlementGrant({
        id: "grant-b",
        subjectUserId: "user-a",
        source: { kind: "personal", userId: "user-a" },
        capabilities: ["learn"],
        startsAt,
        endsAt: startsAt,
      }),
    ).toThrow();
  });
});
