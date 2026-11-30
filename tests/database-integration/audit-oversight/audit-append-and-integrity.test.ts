import type { Db, Document } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import type { AuditRecordDraft } from "@/server/modules/audit-oversight/domain/audit-record/audit-record";
import { Sha256AuditIntegrityVerifier } from "@/server/modules/audit-oversight/infrastructure/integrity/audit-integrity-verifier";
import {
  AuditRecordMongoRepository,
  auditRecordsCollection,
} from "@/server/modules/audit-oversight/infrastructure/persistence/mongodb/audit-record-mongo-repository";
import { auditOversightMigrations } from "@/server/modules/audit-oversight/infrastructure/persistence/mongodb/migrations";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let database: Db;
let closeTestDatabase: (() => Promise<void>) | undefined;

beforeEach(async () => {
  const testDatabase = await createMongoTestDatabase();
  database = testDatabase.database;
  closeTestDatabase = testDatabase.close;
  await runMigrations(database, auditOversightMigrations);
});

afterEach(async () => {
  await closeTestDatabase?.();
  closeTestDatabase = undefined;
});

function createDraft(id: string): AuditRecordDraft {
  return {
    id,
    actorId: "user_1",
    actorKind: "user",
    action: "staff.role.assignment",
    resourceType: "staff_member",
    resourceId: "staff_2",
    occurredAt: new Date("2026-11-30T12:00:00.000Z"),
    outcome: "success",
    reason: "Approved staff role assignment",
    approvals: [],
  };
}

describe("MongoDB audit append and integrity", () => {
  it("persists mutable storage copies and verifies the stored chain", async () => {
    const verifier = new Sha256AuditIntegrityVerifier();
    const repository = new AuditRecordMongoRepository(database, verifier);

    const first = await repository.append(createDraft("audit_record_1"));
    const second = await repository.append(createDraft("audit_record_2"));
    const storedRecords = await repository.listFrom(1);

    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(second)).toBe(true);
    expect(second.previousHash).toBe(first.hash);
    const records = database.collection<
      Omit<Document, "_id"> & { _id: string; reason: string }
    >(auditRecordsCollection);
    expect(await records.findOne({ _id: first.id })).not.toBeNull();
    expect(verifier.verifyChain(storedRecords)).toEqual({
      valid: true,
      anchored: false,
      lastVerifiedSequence: 2,
    });

    await records.updateOne(
      { _id: second.id },
      { $set: { reason: "tampered" } },
    );
    expect(verifier.verifyChain(await repository.listFrom(1)).valid).toBe(
      false,
    );
  });
});
