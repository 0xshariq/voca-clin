import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase7Migrations } from "@/server/application/composition/phase-7-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import {
  createCurriculum,
  reviseCurriculumStructure,
  transitionCurriculum,
} from "@/server/modules/curriculum/domain/curriculum/curriculum";
import { CurriculumMongoRepository } from "@/server/modules/curriculum/infrastructure/persistence/mongodb/curriculum-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

function getDatabase() {
  if (!testDatabase) throw new Error("Test database is not initialized.");
  return testDatabase.database;
}

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(testDatabase.database, phase7Migrations);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("Phase 7 curriculum repository", () => {
  it("retains published history and lists only the latest published version", async () => {
    const repository = new CurriculumMongoRepository(getDatabase());
    const at = new Date("2026-12-08T12:00:00.000Z");
    const firstDraft = createCurriculum({
      id: new ObjectId().toHexString(),
      name: "Healthcare language",
      referenceIds: { language: "en" },
      createdByUserId: "staff-1",
      createdAt: at,
    });
    await repository.createVersion(firstDraft);
    const firstPublished = transitionCurriculum(
      firstDraft,
      "published",
      new Date("2026-12-08T13:00:00.000Z"),
    );
    expect(
      await repository.updateStatus({
        id: firstDraft.id,
        version: firstDraft.version,
        expectedStatus: "draft",
        curriculum: firstPublished,
      }),
    ).toBe(true);

    const secondDraft = reviseCurriculumStructure(firstPublished, {
      referenceIds: { language: "fr" },
      nodes: [],
      at: new Date("2026-12-09T12:00:00.000Z"),
    });
    await repository.createVersion(secondDraft);
    expect(await repository.listPublished({ language: "en" })).toMatchObject([
      { version: 1, status: "published" },
    ]);
    expect(await repository.listPublished({ language: "fr" })).toEqual([]);

    const secondPublished = transitionCurriculum(
      secondDraft,
      "published",
      new Date("2026-12-09T13:00:00.000Z"),
    );
    expect(
      await repository.updateStatus({
        id: secondDraft.id,
        version: secondDraft.version,
        expectedStatus: "draft",
        curriculum: secondPublished,
      }),
    ).toBe(true);
    expect(await repository.listPublished({ language: "fr" })).toMatchObject([
      { version: 2, status: "published" },
    ]);
    expect(
      await repository.findById({ id: firstDraft.id, version: 1 }),
    ).toMatchObject({ status: "published", version: 1 });
    expect(await repository.listPublished({ language: "en" })).toEqual([]);
    expect(await repository.listPublished({ language: "fr" })).toMatchObject([
      { version: 2, status: "published" },
    ]);

    expect(
      await repository.updateStatus({
        id: firstDraft.id,
        version: 1,
        expectedStatus: "draft",
        curriculum: firstDraft,
      }),
    ).toBe(false);
    expect(
      await repository.findById({ id: firstDraft.id, version: 1 }),
    ).toMatchObject({ status: "published", version: 1 });

    expect(
      await repository.unpublishPublishedVersion({
        id: secondDraft.id,
        version: 2,
        updatedAt: new Date("2026-12-10T12:00:00.000Z"),
      }),
    ).toBe(true);
    expect(
      await repository.findById({ id: secondDraft.id, version: 2 }),
    ).toMatchObject({ status: "unpublished", version: 2 });
    expect(await repository.listPublished()).toMatchObject([
      { version: 1, status: "published" },
    ]);
  });
});
