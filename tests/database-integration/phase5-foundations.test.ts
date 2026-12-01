import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import { createReferenceItem } from "@/server/modules/curriculum/domain/reference-data/reference-item";
import { curriculumMigrations } from "@/server/modules/curriculum/infrastructure/persistence/mongodb/migrations";
import { ReferenceDataMongoRepository } from "@/server/modules/curriculum/infrastructure/persistence/mongodb/reference-data-mongo-repository";
import {
  ConsentMongoRepository,
  consentRecordsCollectionName,
} from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/consent-mongo-repository";
import { learnerProfileGoalsMigrations } from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/migrations";
import { ProfileMongoRepository } from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/profile-mongo-repository";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

function getTestDatabase() {
  if (!testDatabase) {
    throw new Error("The isolated test database has not been initialized.");
  }
  return testDatabase.database;
}

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(testDatabase.database, [
    ...curriculumMigrations,
    ...learnerProfileGoalsMigrations,
  ]);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("Phase 5 foundation repositories", () => {
  it("keeps one profile per user and does not cross-update owners", async () => {
    const profiles = new ProfileMongoRepository(getTestDatabase());
    const at = new Date("2026-12-01T12:00:00.000Z");
    const first = await profiles.getOrCreate({
      userId: "internal-user-a",
      initialDisplayName: "Avery",
      at,
    });
    await profiles.getOrCreate({
      userId: "internal-user-a",
      initialDisplayName: "Ignored provider name",
      at: new Date("2026-12-02T12:00:00.000Z"),
    });
    const second = await profiles.getOrCreate({
      userId: "internal-user-b",
      initialDisplayName: "Morgan",
      at,
    });
    const updated = await profiles.updateDisplayName({
      userId: "internal-user-a",
      displayName: "Avery Lee",
      at: new Date("2026-12-03T12:00:00.000Z"),
    });

    expect(first.displayName).toBe("Avery");
    expect(updated.displayName).toBe("Avery Lee");
    expect(
      (
        await profiles.getOrCreate({
          userId: "internal-user-b",
          initialDisplayName: "ignored",
          at,
        })
      ).displayName,
    ).toBe("Morgan");
    expect(second.userId).not.toBe(updated.userId);
  });

  it("recovers when concurrent requests create the same owner profile", async () => {
    const profiles = new ProfileMongoRepository(getTestDatabase());
    const at = new Date("2026-12-01T12:00:00.000Z");
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        profiles.getOrCreate({
          userId: "internal-user-race",
          initialDisplayName: `Provider name ${index}`,
          at,
        }),
      ),
    );

    expect(new Set(results.map((profile) => profile.userId)).size).toBe(1);
    expect(new Set(results.map((profile) => profile.displayName)).size).toBe(1);
  });

  it("starts catalogs empty and stores only values explicitly supplied as approved", async () => {
    const references = new ReferenceDataMongoRepository(getTestDatabase());
    await expect(
      references.listActiveByCategory("profession"),
    ).resolves.toEqual([]);

    const approvedItem = createReferenceItem({
      id: "test-approved-profession",
      category: "profession",
      label: "Approved test profession",
      status: "active",
      sortOrder: 0,
    });
    await references.insertApproved([approvedItem]);
    await references.insertApproved([
      { ...approvedItem, label: "Ignored replacement label" },
    ]);

    await expect(
      references.listActiveByCategory("profession"),
    ).resolves.toMatchObject([
      { id: "test-approved-profession", label: "Approved test profession" },
    ]);
  });

  it("backfills accepted decision order before replacing timestamp tie ordering", async () => {
    const legacyDatabase = await createMongoTestDatabase();
    try {
      const recordedAt = new Date("2026-12-01T12:00:00.000Z");
      await legacyDatabase.database
        .collection(consentRecordsCollectionName)
        .insertMany([
          {
            _id: new ObjectId("000000000000000000000002"),
            userId: "legacy-user",
            purposeId: "purpose-test",
            dataCategoryId: "category-test",
            decision: "granted",
            noticeVersion: "test-v1",
            recordedAt,
          },
          {
            _id: new ObjectId("000000000000000000000001"),
            userId: "legacy-user",
            purposeId: "purpose-test",
            dataCategoryId: "category-test",
            decision: "withdrawn",
            noticeVersion: "test-v1",
            recordedAt,
          },
        ]);

      await runMigrations(legacyDatabase.database, [
        learnerProfileGoalsMigrations[0],
      ]);
      await runMigrations(
        legacyDatabase.database,
        learnerProfileGoalsMigrations,
      );

      await expect(
        new ConsentMongoRepository(legacyDatabase.database).getLatestForPurpose(
          "legacy-user",
          "purpose-test",
          "category-test",
        ),
      ).resolves.toMatchObject({ decision: "withdrawn" });
    } finally {
      await legacyDatabase.close();
    }
  });

  it("appends consent decisions and returns the latest purpose-specific decision", async () => {
    const consents = new ConsentMongoRepository(getTestDatabase());
    const grant = await consents.append({
      userId: "internal-user-a",
      purposeId: "purpose-test",
      dataCategoryId: "category-test",
      decision: "granted",
      noticeVersion: "test-v1",
      recordedAt: new Date("2026-12-01T12:00:00.000Z"),
    });
    const withdrawal = await consents.append({
      userId: "internal-user-a",
      purposeId: "purpose-test",
      dataCategoryId: "category-test",
      decision: "withdrawn",
      noticeVersion: "test-v1",
      recordedAt: new Date("2026-12-01T11:00:00.000Z"),
    });

    await expect(
      consents.getLatestForPurpose(
        "internal-user-a",
        "purpose-test",
        "category-test",
      ),
    ).resolves.toMatchObject({ id: withdrawal.id, decision: "withdrawn" });
    await expect(
      consents.getHistoryForUser("internal-user-a"),
    ).resolves.toHaveLength(2);
    await expect(
      consents.getHistoryForUser("internal-user-b"),
    ).resolves.toEqual([]);
    expect(grant.id).not.toBe(withdrawal.id);
  });
});
