import { expect, it, vi } from "vitest";
import { phase15Migrations } from "@/server/application/composition/phase-15-migrations";
import { changeProfileRetention } from "@/server/application/composition/profile-retention";
import {
  getDatabase,
  runMigrations,
} from "@/server/infrastructure/persistence/mongodb";
import { runMaintenance } from "@/worker/handlers/maintenance";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

vi.mock("@/server/infrastructure/persistence/mongodb", async (original) => ({
  ...(await original<object>()),
  getDatabase: vi.fn(),
}));

it("protects held profiles and only erases a closed account after release", async () => {
  const test = await createMongoTestDatabase();
  const db = test.database;
  const at = new Date();
  const input = {
    actor: "staff",
    userId: "learner",
    reason: "Documented exception",
    evidence: "legal-ref",
    at,
  };
  const update = (operation: "hold" | "release" | "erase") =>
    db.client.withSession((session) =>
      session.withTransaction(() =>
        changeProfileRetention(db, session, { ...input, operation }),
      ),
    );
  try {
    await db
      .collection("learner_profiles")
      .insertMany([{ userId: "learner" }, { userId: "other" }]);
    const users = db.collection<{ _id: string; status: string }>(
      "vc_identity_users",
    );
    await users.insertOne({ _id: "learner", status: "active" });
    await expect(update("erase")).rejects.toThrow(/closure/);
    await update("hold");
    await users.updateOne(
      { _id: "learner" },
      { $set: { status: "deactivated" } },
    );
    await expect(update("erase")).rejects.toThrow(/hold/);
    await update("release");
    await update("erase");
    await expect(update("erase")).rejects.toThrow();
    expect(
      await db
        .collection("learner_profiles")
        .countDocuments({ userId: "other" }),
    ).toBe(1);
    expect(
      await db
        .collection("learner_profiles")
        .countDocuments({ userId: "learner" }),
    ).toBe(0);
  } finally {
    await test.close();
  }
});
it("reclaims stale leases, deduplicates tasks and limits retention to old notices", async () => {
  const test = await createMongoTestDatabase();
  const db = test.database;
  vi.mocked(getDatabase).mockResolvedValue(db);
  const now = new Date();
  try {
    await runMigrations(db, phase15Migrations);
    await db.collection("vc_local_jobs").insertOne({
      state: "running",
      dueAt: now,
      leaseUntil: new Date(+now + 1),
      failures: 0,
      _id: "reviews",
    } as never);
    expect(await runMaintenance(db, "reviews", now)).toBe(false);
    expect(await runMaintenance(db, "reviews", new Date(+now + 2))).toBe(true);
    await runMaintenance(db, "reviews", new Date(+now + 3));
    expect(
      await db.collection("vc_operational_work_items").countDocuments(),
    ).toBe(1);
    await db.collection("notifications").insertMany([
      { createdAt: now, recipientUserId: "learner" },
      { createdAt: new Date(+now - 91 * 86400000), recipientUserId: "other" },
    ]);
    await runMaintenance(db, "retention", now);
    expect(await db.collection("notifications").countDocuments()).toBe(1);
  } finally {
    await test.close();
  }
}, 90000);
