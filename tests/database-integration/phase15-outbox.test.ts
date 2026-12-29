import { expect, it, vi } from "vitest";
import { phase15Migrations } from "@/server/application/composition/phase-15-migrations";
import { recordProtectedDenial } from "@/server/application/composition/protected-denial";
import {
  enqueueAssignment,
  processAssignmentJob,
} from "@/server/application/notifications/assignment-outbox";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb";
import {
  deliverNotice,
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import {
  AuditRecordMongoRepository,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import { auditOversightMigrations } from "@/server/modules/audit-oversight/infrastructure/persistence/mongodb/migrations";
import {
  createOrganizationAssignment,
  publishOrganizationAssignment,
} from "@/server/modules/organizations";
import {
  createWorkItem,
  OperationsMongoRepository,
} from "@/server/modules/platform-operations";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

it("rolls back uncommitted jobs and leases a published revision once", async () => {
  const test = await createMongoTestDatabase();
  const session = test.database.client.startSession();
  try {
    await runMigrations(test.database, phase15Migrations);
    const at = new Date();
    const draft = createOrganizationAssignment({
      id: "a",
      organizationId: "org",
      title: "Course",
      createdByUserId: "staff",
      learnerUserIds: ["student"],
      resource: {
        module: "curriculum",
        owner: "platform",
        ownerId: null,
        resourceId: "course",
        versionId: "1",
      },
      at,
    });
    const { assignment } = publishOrganizationAssignment(draft, at);
    const enqueue = () =>
      enqueueAssignment(test.database, assignment, draft, session);
    await expect(
      session.withTransaction(async () => {
        await enqueue();
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    const deliver = vi.fn(async () => true);
    const process = () =>
      processAssignmentJob(test.database, "org", "a", deliver);
    await process();
    expect(deliver).not.toHaveBeenCalled();
    await session.withTransaction(enqueue);
    await session.withTransaction(enqueue);
    await Promise.all([process(), process()]);
    await process();
    expect(deliver).toHaveBeenCalledTimes(1);
  } finally {
    await session.endSession();
    await test.close();
  }
});

it("recovers a committed queue notice with one claimant and fences a superseded delivery", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    const repo = new OperationsMongoRepository(db);
    const item = createWorkItem({
      id: "task",
      title: "Follow up",
      queue: "support",
      priority: "P2",
      assignedUserId: "staff",
      createdByUserId: "operator",
      createdAt: new Date(),
    });
    await repo.insertWorkItem(item);
    const records = db.collection<{
      _id: string;
      notice: ReturnType<typeof pendingNotice> & { leaseUntil?: Date };
    }>(noticeSources.queue);
    const deliver = vi.fn(async () => true);
    const run = () => deliverNotice(db, "queue", item.id, deliver);
    await Promise.all([run(), run()]);
    expect(deliver).toHaveBeenCalledTimes(1);
    const filter = { _id: item.id };
    expect((await records.findOne(filter))?.notice.state).toBe("completed");
    await records.updateOne(filter, { $set: { notice: pendingNotice(2) } });
    await deliverNotice(db, "queue", item.id, async () => {
      await records.updateOne(filter, { $set: { notice: pendingNotice(3) } });
      return true;
    });
    expect((await records.findOne(filter))?.notice).toMatchObject({
      version: 3,
      state: "pending",
    });
    expect(await deliverNotice(db, "queue", item.id, async () => false)).toBe(
      "cancelled",
    );
  } finally {
    await test.close();
  }
});

it("recovers expired leases, backs off after a transient error and retains exhausted failures", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    const records = db.collection<{
      _id: string;
      notice: ReturnType<typeof pendingNotice> & { leaseUntil?: Date };
    }>(noticeSources.approval);
    const filter = { _id: "request" };
    await records.insertOne({
      ...filter,
      notice: {
        ...pendingNotice(1),
        state: "processing",
        attempts: 1,
        leaseUntil: new Date(0),
      },
    });
    const fail = vi.fn(async () => {
      throw new Error("Unavailable");
    });
    const run = () => deliverNotice(db, "approval", filter._id, fail);
    expect(await run()).toBe("retry");
    expect(await run()).toBeUndefined();
    expect(fail).toHaveBeenCalledTimes(1);
    await records.updateOne(filter, {
      $set: { "notice.attempts": 4, "notice.dueAt": new Date(0) },
    });
    expect(await run()).toBe("failed");
    expect(await run()).toBeUndefined();
    expect((await records.findOne(filter))?.notice).toMatchObject({
      state: "failed",
      attempts: 5,
    });
  } finally {
    await test.close();
  }
});

it("counts repeated denials without hiding distinct resources, grant types or actors", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    const audit = new AuditRecordMongoRepository(
      db,
      new Sha256AuditIntegrityVerifier(),
    );
    await runMigrations(db, auditOversightMigrations);
    vi.useFakeTimers({ toFake: ["Date"] });
    await recordProtectedDenial(db, "staff", "grant", false);
    await recordProtectedDenial(db, "staff", "grant", false);
    await recordProtectedDenial(db, "staff", "other", false);
    await recordProtectedDenial(db, "staff", "grant", true);
    await recordProtectedDenial(db, "other", "grant", false);
    const events = await audit.listFrom(1);
    expect(events).toHaveLength(4);
    expect(events.every((e) => e.action === "privileged_access.denied")).toBe(
      true,
    );
    expect(
      await db.collection("vc_denial_windows").countDocuments({ attempts: 2 }),
    ).toBe(1);
  } finally {
    vi.useRealTimers();
    await test.close();
  }
});
