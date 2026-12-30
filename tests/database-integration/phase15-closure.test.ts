import { type Db, ObjectId } from "mongodb";
import { expect, it } from "vitest";
import { bootstrapOwner } from "@/server/application/composition/bootstrap-owner";
import {
  failedJobs,
  recoverJob,
} from "@/server/application/composition/job-recovery";
import { personalData } from "@/server/application/composition/personal-data";
import { changeProfileRetention } from "@/server/application/composition/profile-retention";
import { hasSponsoredAccess } from "@/server/application/composition/sponsorship";
import { auditOversightMigrations } from "@/server/modules/audit-oversight";
import {
  queueParticipation,
  recoverParticipation,
} from "@/server/modules/organizations/infrastructure/persistence/mongodb/participation-recovery";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

async function isolated(run: (db: Db) => Promise<void>) {
  const test = await createMongoTestDatabase();
  try {
    await run(test.database);
  } finally {
    await test.close();
  }
}
const at = new Date();
it("serializes initial owner creation and preserves exactly one audit event", () =>
  isolated(async (db) => {
    await auditOversightMigrations[0].up(db);
    await db
      .collection<{
        _id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
      }>("vc_identity_users")
      .insertMany(
        ["one", "two"].map((_id) => ({
          _id,
          status: "active",
          createdAt: at,
          updatedAt: at,
        })),
      );
    const result = await Promise.allSettled(
      ["one", "two"].map((id) => bootstrapOwner(db, id, "test authorization")),
    );
    expect(result.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const member = await db
      .collection("vc_staff_members")
      .findOne({ roles: "platform_owner" });
    expect(member).toBeTruthy();
    expect(await bootstrapOwner(db, member?.userId, "test authorization")).toBe(
      false,
    );
    expect(
      await db
        .collection("vc_audit_records")
        .countDocuments({ action: "staff.owner.bootstrapped" }),
    ).toBe(1);
  }));
it("rolls back the owner claim and staff member when audit cannot commit", () =>
  isolated(async (db) => {
    await auditOversightMigrations[0].up(db);
    await db
      .collection<{
        _id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
      }>("vc_identity_users")
      .insertOne({
        _id: "one",
        status: "active",
        createdAt: at,
        updatedAt: at,
      });
    await db.command({
      collMod: "vc_audit_records",
      validator: { forcedFailure: { $exists: true } },
    });
    await expect(
      bootstrapOwner(db, "one", "test authorization"),
    ).rejects.toThrow();
    expect(await db.collection("vc_staff_members").countDocuments()).toBe(0);
    expect(
      await db.collection("vc_owner_initialization").countDocuments(),
    ).toBe(0);
  }));
it("requires a matching sponsorship, live learner membership and exact organization grant", () =>
  isolated(async (db) => {
    const _id = new ObjectId(),
      organizationId = String(_id),
      userId = "learner";
    const endsAt = new Date(+at + 10000);
    const access = () =>
      hasSponsoredAccess(db, organizationId, userId, "learn", at);
    await db.collection("organizations").insertOne({ _id, status: "active" });
    await db.collection("organization_memberships").insertOne({
      organizationId,
      userId,
      roles: ["learner"],
      status: "active",
    });
    await db.collection("entitlement_grants").insertOne({
      subjectUserId: userId,
      source: { kind: "organization", organizationId },
      capabilities: ["learn"],
      startsAt: at,
      endsAt,
      revokedAt: null,
      approvalRequestId: "approved",
    });
    expect(await access()).toBe(false);
    await db
      .collection("organizations")
      .updateOne(
        { _id },
        { $set: { sponsorship: { approvalId: "other", endsAt } } },
      );
    expect(await access()).toBe(false);
    await db
      .collection("organizations")
      .updateOne({ _id }, { $set: { "sponsorship.approvalId": "approved" } });
    expect(await access()).toBe(true);
    await db
      .collection("organization_memberships")
      .updateOne({ userId }, { $set: { status: "removed" } });
    expect(await access()).toBe(false);
  }));
it("retains failed participation, rejects stale retries and requires independent verification", () =>
  isolated(async (db) => {
    await db.client.withSession((session) =>
      session.withTransaction(() =>
        queueParticipation(db, session, {
          organizationId: "org",
          userId: "learner",
          actorId: "staff",
          at,
        }),
      ),
    );
    for (let i = 0; i < 5; i++)
      await recoverParticipation(
        db,
        async () => ({ failed: 1 }),
        new Date(+at + i * 2400000),
      );
    const [failed] = await failedJobs(db);
    expect(failed.source).toBe("participation");
    const retry = (actor: string, verify = false) =>
      db.client.withSession((session) =>
        session.withTransaction(() =>
          recoverJob(db, session, { ...failed, actor, verify }),
        ),
      );
    await retry("operator");
    await expect(retry("operator")).rejects.toThrow();
    await expect(retry("reviewer", true)).rejects.toThrow();
    await recoverParticipation(
      db,
      async () => ({ failed: 0 }),
      new Date(+at + 16000000),
    );
    await expect(retry("operator", true)).rejects.toThrow();
    await retry("reviewer", true);
    expect(await pending(db)).toBe(0);
    function pending(db: Db) {
      return db
        .collection("vc_recovery_receipts")
        .countDocuments({ verifiedBy: { $exists: false } });
    }
  }));
it("exports only owned projections and protects held goals independently of profile erasure", () =>
  isolated(async (db) => {
    await db.collection("learning_goals").insertMany([
      { learnerUserId: "learner", title: "Mine" },
      { learnerUserId: "other", title: "Private" },
    ]);
    await db.collection("examination_attempts").insertOne({
      learner: "learner",
      status: "submitted",
      answerKey: "private",
      answers: ["secret"],
    });
    const data = await db.client.withSession((session) =>
      session.withTransaction(() => personalData(db, session, "learner")),
    );
    expect(data.goals).toEqual([{ title: "Mine" }]);
    expect(data.examinations).toEqual([{ status: "submitted" }]);
    await db.collection("learner_profiles").insertOne({ userId: "learner" });
    await db
      .collection<{ _id: string; status: string }>("vc_identity_users")
      .insertOne({ _id: "learner", status: "deactivated" });
    const decide = (
      category: "profile" | "goals",
      operation: "hold" | "erase",
    ) =>
      db.client.withSession((session) =>
        session.withTransaction(() =>
          changeProfileRetention(db, session, {
            userId: "learner",
            actor: "staff",
            reason: "test",
            evidence: "test",
            at,
            category,
            operation,
          }),
        ),
      );
    await decide("goals", "hold");
    await decide("profile", "erase");
    await expect(decide("goals", "erase")).rejects.toThrow(/hold/);
    expect(await db.collection("learning_goals").countDocuments()).toBe(2);
  }));
