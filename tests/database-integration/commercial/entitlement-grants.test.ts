import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createEntitlementGrant } from "@/server/modules/commercial/domain/entitlement-grant/create-entitlement-grant";
import { EntitlementGrantMongoRepository } from "@/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("commercial entitlement grant persistence", () => {
  it("persists and revokes factory-defined string grant IDs", async () => {
    if (!testDatabase) throw new Error("Test database is not initialized.");
    const repository = new EntitlementGrantMongoRepository(
      testDatabase.database,
    );
    const grant = createEntitlementGrant({
      id: "grant-a",
      subjectUserId: "user-a",
      source: { kind: "personal", userId: "user-a" },
      capabilities: ["learn"],
      startsAt: new Date("2026-12-01T00:00:00.000Z"),
    });

    await repository.create(grant);
    expect(
      await repository.findCurrentForUser({
        userId: "user-a",
        at: new Date("2026-12-02T00:00:00.000Z"),
      }),
    ).toMatchObject([{ id: "grant-a", subjectUserId: "user-a" }]);
    expect(
      await repository.revoke({
        grantId: "grant-a",
        subjectUserId: "user-a",
        at: new Date("2026-12-03T00:00:00.000Z"),
      }),
    ).toBe(true);
    expect(
      await repository.findCurrentForUser({
        userId: "user-a",
        at: new Date("2026-12-04T00:00:00.000Z"),
      }),
    ).toEqual([]);
  });
});
