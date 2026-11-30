import type { Db } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import { ensureInternalUser } from "@/server/modules/identity-access/application/identity/ensure-internal-user";
import { IdentitySubjectDeletedError } from "@/server/modules/identity-access/domain/errors/identity-error";
import { authIdentitiesCollection } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/auth-identity-mongo-repository";
import { IdentityMongoUnitOfWork } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/identity-mongo-unit-of-work";
import { identityAccessMigrations } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/migrations";
import { identityUsersCollection } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let database: Db;
let closeTestDatabase: (() => Promise<void>) | undefined;

beforeEach(async () => {
  const testDatabase = await createMongoTestDatabase();
  database = testDatabase.database;
  closeTestDatabase = testDatabase.close;
  await runMigrations(database, identityAccessMigrations);
});

afterEach(async () => {
  await closeTestDatabase?.();
  closeTestDatabase = undefined;
});

describe("MongoDB provider subject deletion state", () => {
  it("prevents delayed provisioning after an unknown subject was deleted", async () => {
    const unitOfWork = new IdentityMongoUnitOfWork(database);
    const subjectId = "clerk_deleted_before_created";

    await unitOfWork.deactivateByIdentity("clerk", subjectId, new Date());

    await expect(
      ensureInternalUser({ provider: "clerk", subjectId }, { unitOfWork }),
    ).rejects.toBeInstanceOf(IdentitySubjectDeletedError);
    expect(
      await database.collection(identityUsersCollection).countDocuments(),
    ).toBe(0);
    expect(
      await database.collection(authIdentitiesCollection).countDocuments(),
    ).toBe(0);
  });

  it("deactivates an existing identity and retains its deletion marker", async () => {
    const unitOfWork = new IdentityMongoUnitOfWork(database);
    const subjectId = "clerk_created_before_deleted";
    const created = await ensureInternalUser(
      { provider: "clerk", subjectId },
      { unitOfWork },
    );

    await unitOfWork.deactivateByIdentity("clerk", subjectId, new Date());

    expect(await unitOfWork.isIdentityDeleted("clerk", subjectId)).toBe(true);
    await expect(
      ensureInternalUser({ provider: "clerk", subjectId }, { unitOfWork }),
    ).rejects.toBeInstanceOf(IdentitySubjectDeletedError);
    expect(await unitOfWork.findUser(created.userId)).toMatchObject({
      status: "deactivated",
    });
  });
});
