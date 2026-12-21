import { expect, it } from "vitest";
import { assessmentPolicy } from "@/server/application/composition/examinations";
import {
  createEntitlementGrant,
  resolveEntitlement,
} from "@/server/modules/commercial";
import { fixture } from "../../fixtures/examination";

it.each([
  ["learn", false],
  ["examinations", true],
  ["learn examinations", true],
])("separates capabilities for %s", (names, allowed) => {
  const grant = createEntitlementGrant({
    id: "grant",
    subjectUserId: "user",
    capabilities: names.split(" "),
    source: { kind: "personal", userId: "user" },
    startsAt: new Date(1),
  });
  for (const capability of ["learn", "examinations"]) {
    const check = (grants: (typeof grant)[]) =>
      resolveEntitlement({
        userId: "user",
        capability,
        at: new Date(20),
        grants,
      }).allowed;
    expect(check([grant])).toBe(
      capability === "learn" ? names.includes("learn") : allowed,
    );
    expect(check([])).toBe(false);
    expect(check([{ ...grant, endsAt: new Date(20) }])).toBe(false);
    expect(check([{ ...grant, revokedAt: new Date(10) }])).toBe(false);
  }
});
it("does not authorize tenant delivery through a personal capability", async () => {
  const { version } = fixture();
  const db = { collection: () => ({}) } as unknown as import("mongodb").Db;
  const policy = await assessmentPolicy(db);
  expect(
    await policy.eligible(
      { ...version, owner: { kind: "institution", id: "other" } },
      "learner",
    ),
  ).toBe(false);
});
