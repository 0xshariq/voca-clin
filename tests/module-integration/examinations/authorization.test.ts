import { expect, it } from "vitest";
import { assessmentPolicy } from "@/server/application/composition/examinations";
import {
  createEntitlementGrant,
  resolveEntitlement,
} from "@/server/modules/commercial";
import {
  type Attempt,
  coverage,
  engine,
  examStore,
} from "@/server/modules/examinations";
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

it("uses the authorized instant when a grant expires during asynchronous start reads", async () => {
  const { exam, version } = fixture();
  exam.owner = version.owner = { kind: "platform", id: "platform" };
  const db = { collection: () => ({}) } as unknown as import("mongodb").Db;
  let now = 1000;
  const grant = {
    id: "a",
    startsAt: new Date(1),
    endsAt: new Date(1500),
    revokedAt: null,
  };
  const inserted: Attempt[] = [];
  const service = engine(
    {
      ...examStore(db),
      get: async () => exam,
      version: async () => version,
      replay: async () => null,
      active: async () => null,
      count: async () => 0,
      claimReplacement: async () => null,
      insert: async (a) => {
        inserted.push(a);
      },
      remember: async () => {},
    },
    "learner",
    {
      ...(await assessmentPolicy(db)),
      eligible: async (_v, _user, at) => {
        await Promise.resolve();
        now = 2000;
        return at === 1000;
      },
    },
    () => now,
  );
  await service.begin(exam.id, crypto.randomUUID());
  expect(inserted[0].started).toBe(1000);
  expect(coverage([grant], inserted[0].started, now, "grant")).toMatchObject({
    effective: 1500,
  });
});
