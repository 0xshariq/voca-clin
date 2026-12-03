import { describe, expect, it } from "vitest";
import {
  type EntitlementGrant,
  resolveEntitlement,
} from "@/server/modules/commercial/domain/entitlement-grant/entitlement-grant";

const at = new Date("2026-12-03T00:00:00Z");
const grants: EntitlementGrant[] = [
  {
    id: "personal-1",
    subjectUserId: "user-1",
    source: { kind: "personal", userId: "user-1" },
    capabilities: ["learn"],
    startsAt: new Date("2026-01-01"),
    endsAt: null,
    revokedAt: null,
  },
  {
    id: "org-1",
    subjectUserId: "user-1",
    source: { kind: "organization", organizationId: "org-1" },
    capabilities: ["assess"],
    startsAt: new Date("2026-01-01"),
    endsAt: null,
    revokedAt: null,
  },
  {
    id: "other-user",
    subjectUserId: "user-2",
    source: { kind: "personal", userId: "user-2" },
    capabilities: ["learn"],
    startsAt: new Date("2026-01-01"),
    endsAt: null,
    revokedAt: null,
  },
];

describe("independent entitlement resolution", () => {
  it("allows either grant without merging source or ownership", () => {
    const personal = resolveEntitlement({
      userId: "user-1",
      capability: "learn",
      at,
      grants,
    });
    const organization = resolveEntitlement({
      userId: "user-1",
      capability: "assess",
      at,
      grants,
    });
    expect(personal.allowed).toBe(true);
    expect(personal.grants.map((grant) => grant.source.kind)).toEqual([
      "personal",
    ]);
    expect(organization.allowed).toBe(true);
    expect(organization.grants.map((grant) => grant.source.kind)).toEqual([
      "organization",
    ]);
  });

  it("rejects expired, revoked, and other-user grants", () => {
    expect(
      resolveEntitlement({
        userId: "user-1",
        capability: "learn",
        at,
        grants: [{ ...grants[0], endsAt: at }],
      }).allowed,
    ).toBe(false);
    expect(
      resolveEntitlement({
        userId: "user-1",
        capability: "learn",
        at,
        grants: [{ ...grants[0], revokedAt: at }],
      }).allowed,
    ).toBe(false);
    expect(
      resolveEntitlement({
        userId: "user-1",
        capability: "learn",
        at,
        grants: [grants[2]],
      }).allowed,
    ).toBe(false);
  });
});
