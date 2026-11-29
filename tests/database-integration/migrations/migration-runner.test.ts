import type { Db } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  type MongoMigration,
  mongoMigrationCollectionName,
} from "@/server/infrastructure/persistence/mongodb/migration";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

type MigrationTestRecord = {
  _id?: string;
  email: string;
  appliedSteps: string[];
};

type RecoveryProbe = {
  _id: string;
  state: string;
};

let database: Db;
let closeTestDatabase: (() => Promise<void>) | undefined;

beforeEach(async () => {
  const testDatabase = await createMongoTestDatabase();
  database = testDatabase.database;
  closeTestDatabase = testDatabase.close;
});

afterEach(async () => {
  await closeTestDatabase?.();
  closeTestDatabase = undefined;
});

describe("MongoDB migration runner", () => {
  it("applies migrations in version order, records them, and enforces owned constraints", async () => {
    const createRecords: MongoMigration = {
      version: "001-create-records",
      description: "Create the migration test collection and its constraints",
      async up(database) {
        await database.createCollection("migration_records", {
          validator: {
            $jsonSchema: {
              bsonType: "object",
              required: ["email", "appliedSteps"],
              properties: {
                email: { bsonType: "string" },
                appliedSteps: {
                  bsonType: "array",
                  items: { bsonType: "string" },
                },
              },
            },
          },
        });
        const records =
          database.collection<MigrationTestRecord>("migration_records");
        await records.createIndex(
          { email: 1 },
          { unique: true, name: "unique_migration_test_email" },
        );
        await records.insertOne({
          email: "migration-order@voca-clin.test",
          appliedSteps: ["001"],
        });
      },
    };
    const addSecondStep: MongoMigration = {
      version: "002-add-second-step",
      description: "Record a second ordered migration step",
      async up(database) {
        await database
          .collection<MigrationTestRecord>("migration_records")
          .updateOne(
            { email: "migration-order@voca-clin.test" },
            { $push: { appliedSteps: "002" } },
          );
      },
    };

    const firstRun = await runMigrations(database, [
      addSecondStep,
      createRecords,
    ]);
    const secondRun = await runMigrations(database, [
      createRecords,
      addSecondStep,
    ]);

    expect(firstRun.applied).toEqual([
      "001-create-records",
      "002-add-second-step",
    ]);
    expect(secondRun).toEqual({ applied: [], skipped: firstRun.applied });
    expect(
      await database
        .collection("migration_records")
        .findOne({ email: "migration-order@voca-clin.test" }),
    ).toMatchObject({ appliedSteps: ["001", "002"] });
    expect(
      await database.collection(mongoMigrationCollectionName).countDocuments(),
    ).toBe(2);

    const records =
      database.collection<MigrationTestRecord>("migration_records");
    await expect(
      records.insertOne({
        email: "migration-order@voca-clin.test",
        appliedSteps: ["duplicate"],
      }),
    ).rejects.toMatchObject({ code: 11000 });
    await expect(
      records.insertOne({
        email: "invalid@voca-clin.test",
      } as unknown as MigrationTestRecord),
    ).rejects.toMatchObject({
      code: 121,
    });
  });

  it("does not record a failed migration and safely retries idempotent work", async () => {
    let shouldFail = true;
    const recoverableMigration: MongoMigration = {
      version: "003-recoverable-write",
      description: "Demonstrate retry after an interrupted migration",
      async up(database) {
        await database
          .collection<RecoveryProbe>("recovery_probe")
          .updateOne(
            { _id: "single-record" },
            { $setOnInsert: { state: "ready" } },
            { upsert: true },
          );

        if (shouldFail) {
          throw new Error("Simulated migration interruption.");
        }
      },
    };

    await expect(
      runMigrations(database, [recoverableMigration]),
    ).rejects.toThrow("Simulated migration interruption.");
    expect(
      await database
        .collection(mongoMigrationCollectionName)
        .findOne({ version: recoverableMigration.version }),
    ).toBeNull();

    shouldFail = false;
    const recoveredRun = await runMigrations(database, [recoverableMigration]);
    const repeatRun = await runMigrations(database, [recoverableMigration]);

    expect(recoveredRun.applied).toEqual([recoverableMigration.version]);
    expect(repeatRun.skipped).toEqual([recoverableMigration.version]);
    expect(await database.collection("recovery_probe").countDocuments()).toBe(
      1,
    );
  });

  it("serializes concurrent runs across distinct handles for the same database", async () => {
    let executions = 0;
    const migration: MongoMigration = {
      version: "004-concurrent-run",
      description: "Verify in-process migration serialization",
      async up(database) {
        executions += 1;
        await new Promise((resolve) => setTimeout(resolve, 25));
        await database
          .collection<{ _id: string }>("concurrency_probe")
          .insertOne({ _id: "once" });
      },
    };
    const secondHandle = database.client.db(database.databaseName);

    const results = await Promise.all([
      runMigrations(database, [migration]),
      runMigrations(secondHandle, [migration]),
    ]);

    expect(executions).toBe(1);
    expect(
      results.reduce((total, result) => total + result.applied.length, 0),
    ).toBe(1);
    expect(
      await database.collection("concurrency_probe").countDocuments(),
    ).toBe(1);
  });
});
