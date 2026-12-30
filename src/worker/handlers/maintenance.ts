import { randomUUID } from "node:crypto";
import { type Db, ObjectId } from "mongodb";
import { getAuditOversightRuntime } from "@/server/application/composition/audit-oversight";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { getProgressCompetenciesRuntime } from "@/server/application/composition/progress-competencies";
import {
  retentionAuthorized,
  retentionPolicy,
} from "@/server/application/composition/retention-policy";
import { recoverNotices } from "@/server/application/notifications/events";
import {
  evaluateAssignmentReminders,
  evaluateGrantReminders,
} from "@/server/application/notifications/run-reminders";
import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import {
  generateAuditCheckpoint,
  verifyAuditIntegrity,
} from "@/server/modules/audit-oversight";
import { recoverParticipation } from "@/server/modules/organizations/infrastructure/persistence/mongodb/participation-recovery";
import { createWorkItem } from "@/server/modules/platform-operations";
import { ingestLearningEvidenceBatch } from "@/server/modules/progress-competencies";
import { backfill } from "./evidence-backfill";
import { examinationDeadlines } from "./examination-deadlines";
import { escalate, monitor } from "./monitoring";
export const maintenanceJobs = [
  "closures",
  "evidence",
  "backfill",
  "monitor",
  "checkpoint",
  "integrity",
  "housekeeping",
  "participation",
  "deadlines",
  "learning",
  "credentials",
  "assignments",
  "grants",
  "notices",
  "reviews",
  "retention",
] as const;
type Job = (typeof maintenanceJobs)[number];
export type State = {
  _id: Job;
  state: "ready" | "running" | "failed" | "dead";
  dueAt: Date;
  leaseUntil?: Date;
  token?: string;
  failures: number;
  cursor?: string;
  failedSince?: Date;
  completedAt?: Date;
};
const day = 86400000;
const limit = 50;

async function reviewTasks(db: Db, at: Date) {
  const quarter = Math.floor(at.getUTCMonth() / 3) + 1;
  const tasks = [
    {
      id: `access-review:${at.getUTCFullYear()}:${quarter}`,
      title: "Quarterly staff access review",
    },
  ];
  const holds = await db
    .collection<{ _id: string; reviewAt: Date }>("vc_profile_holds")
    .find({ reviewAt: { $lte: at }, releasedAt: { $exists: false } })
    .limit(limit)
    .toArray();
  for (const hold of holds)
    tasks.push({
      id: `hold-review:${hold._id}:${+hold.reviewAt}`,
      title: "Review an active profile hold",
    });
  const emergencies = await db
    .collection<{ _id: string }>(noticeSources.emergency)
    .find({
      "retrospectiveReview.status": "pending",
      "retrospectiveReview.dueAt": { $lte: at },
    })
    .limit(limit)
    .toArray();
  for (const grant of emergencies)
    tasks.push({
      id: `emergency-review:${grant._id}`,
      title: "Overdue emergency access review",
    });
  const runtime = await getPlatformOperationsRuntime();
  for (const { id, title } of tasks)
    await runtime.withAuditTransaction(async (session, audit) => {
      const item = createWorkItem({
        id,
        title,
        sourceEventKey: id,
        createdByUserId: "system:maintenance",
        createdAt: at,
        queue: "governance",
        priority: "P1",
      });
      const write = await db
        .collection<{ _id: string }>(noticeSources.queue)
        .updateOne(
          { _id: id },
          { $setOnInsert: { ...item, notice: pendingNotice(item.revision) } },
          { upsert: true, session },
        );
      if (write.upsertedCount)
        await audit({
          actorKind: "system",
          actorId: "system:maintenance",
          action: "operations.work-item.created",
          resourceType: "work_item",
          resourceId: id,
          outcome: "success",
          reason: title,
        });
    });
}

async function processBatch(db: Db, job: Job, at: Date, cursor?: string) {
  const after =
    cursor && job !== "grants" ? { _id: { $gt: new ObjectId(cursor) } } : {};
  switch (job) {
    case "closures": {
      const runtime = await getPlatformOperationsRuntime();
      const records = db.collection<{ _id: string; state: string }>(
        "vc_closure_reconciliation",
      );
      const pending = await records
        .find({ state: "pending" })
        .sort({ createdAt: 1 })
        .limit(10)
        .toArray();
      for (const row of pending) {
        const userId = row._id;
        const user = await runtime.identity.unitOfWork.findUser(userId);
        if (user?.status !== "deactivated")
          throw new Error("Account closure changed");
        const revoked =
          await runtime.staffDeps.sessionRevoker?.revokeAllForStaff(userId);
        if (revoked !== "revoked")
          throw new Error("Provider reconciliation needs review");
        await runtime.withAuditTransaction(async (session, audit) => {
          const result = await records.updateOne(
            { _id: userId, state: "pending" },
            { $set: { state: "completed", completedAt: at } },
            { session },
          );
          if (result.matchedCount)
            await audit({
              actorId: "system:maintenance",
              actorKind: "system",
              action: "identity.closure.reconciled",
              resourceType: "learner",
              resourceId: userId,
              outcome: "success",
              reason: "Provider sessions revoked",
            });
        });
      }
      break;
    }
    case "backfill":
      await backfill(db);
      break;
    case "monitor":
      await monitor(db, at);
      break;
    case "checkpoint":
      await generateAuditCheckpoint(
        (await getAuditOversightRuntime()).integrityDeps,
      );
      break;
    case "integrity": {
      const report = await verifyAuditIntegrity(
        (await getAuditOversightRuntime()).integrityDeps,
      );
      if (!report.valid) throw new Error("Audit integrity failure.");
      break;
    }
    case "housekeeping": {
      const { cleanupInvitationTokens } = await import("./retention");
      await cleanupInvitationTokens(db, at);
      const runtime = await getPlatformOperationsRuntime();
      for (const name of [
        "vc_approval_requests",
        "vc_privileged_access_grants",
        "vc_emergency_access_grants",
      ]) {
        const approvals = name === "vc_approval_requests";
        const records = db.collection(name);
        const filter = {
          status: approvals ? "pending" : "active",
          expiresAt: { $lte: at },
          expiryRecordedAt: { $exists: false },
        };
        const rows = await records
          .find(filter, { projection: { _id: 1 } })
          .sort({ expiresAt: 1 })
          .limit(limit)
          .toArray();
        if (!rows.length) continue;
        await runtime.withAuditTransaction(async (session, audit) => {
          const result = await records.updateMany(
            { ...filter, _id: { $in: rows.map((r) => r._id) } },
            {
              $set: {
                expiryRecordedAt: at,
                ...(approvals ? {} : { status: "expired" }),
              },
            },
            { session },
          );
          await audit({
            actorId: "system:maintenance",
            actorKind: "system",
            action: "operations.expiry.recorded",
            resourceType: "housekeeping",
            resourceId: name,
            outcome: "success",
            reason: "Expired records: " + result.modifiedCount,
          });
        });
      }
      break;
    }
    case "participation": {
      const runtime = await getOrganizationsRuntime();
      await recoverParticipation(
        db,
        (job) =>
          runtime.reconcileLearnerParticipation({
            organizationId: job.organizationId,
            learnerUserId: job.userId,
            actorUserId: job.actorId,
            reason: "Reconcile membership and assignment access",
            at: new Date(),
          }),
        at,
      );
      break;
    }
    case "deadlines": {
      const result = await examinationDeadlines();
      if (result.failed.length) throw new Error("Deadline recovery failed.");
      break;
    }
    case "notices":
      for (const source of [...Object.keys(noticeSources), "assignment"] as (
        | keyof typeof noticeSources
        | "assignment"
      )[])
        await recoverNotices(source);
      break;
    case "reviews":
      await reviewTasks(db, at);
      break;
    case "retention": {
      const records = db.collection("notifications");
      const held = await db.collection("vc_profile_holds").distinct("userId", {
        category: "notifications",
        releasedAt: { $exists: false },
      });
      const filter = {
        recipientUserId: { $nin: held },
        createdAt: {
          $lte: new Date(+at - retentionPolicy().notifications * day),
        },
      };
      const expired = await records
        .find(filter, { projection: { _id: 1, recipientUserId: 1 } })
        .limit(limit)
        .toArray();
      if (!expired.length) break;
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        for (const row of expired) {
          if (!row.recipientUserId) continue;
          const key = JSON.stringify([row.recipientUserId, "notifications"]);
          await db
            .collection<{ _id: string }>("vc_profile_retention")
            .updateOne(
              { _id: key },
              { $inc: { revision: 1 } },
              { session, upsert: true },
            );
          if (
            await db
              .collection<{ _id: string }>("vc_profile_holds")
              .findOne(
                { _id: key, releasedAt: { $exists: false } },
                { session },
              )
          )
            throw new Error("Retention hold changed");
        }
        const removed = await records.deleteMany(
          {
            ...filter,
            _id: { $in: expired.map((r) => r._id) },
          },
          { session },
        );
        await audit({
          actorId: "system:maintenance",
          actorKind: "system",
          resourceId: "notifications",
          resourceType: "retention",
          action: "operations.retention.cleanup",
          outcome: "success",
          reason: `Removed ${removed.deletedCount} expired notifications.`,
        });
      });
      break;
    }
    case "assignments": {
      const rows = await db
        .collection("organization_assignments")
        .find(
          {
            ...after,
            status: "published",
            dueAt: { $gt: at, $lte: new Date(+at + day) },
          },
          { projection: { organizationId: 1 } },
        )
        .sort({ _id: 1 })
        .limit(limit)
        .toArray();
      for (const row of rows)
        await evaluateAssignmentReminders(
          row.organizationId,
          row._id.toHexString(),
        );
      return rows.length === limit ? rows.at(-1)?._id.toString() : undefined;
    }
    case "grants": {
      const rows = await db
        .collection<{ _id: string }>("vc_privileged_access_grants")
        .find({
          status: "active",
          ...(cursor ? { _id: { $gt: cursor } } : {}),
          expiresAt: { $gt: at, $lte: new Date(+at + 3600000) },
        })
        .sort({ _id: 1 })
        .limit(limit)
        .toArray();
      for (const row of rows) await evaluateGrantReminders(row._id);
      return rows.length === limit ? rows.at(-1)?._id.toString() : undefined;
    }
    case "evidence": {
      const runtime = await getProgressCompetenciesRuntime();
      const rows = await db
        .collection("activity_attempts")
        .find(
          { ...after, status: "completed" },
          { projection: { learnerUserId: 1 } },
        )
        .sort({ _id: 1 })
        .limit(limit)
        .toArray();
      for (const learnerUserId of new Set(
        rows.map((r) => String(r.learnerUserId)),
      )) {
        if (
          !(await db
            .collection<{ _id: string }>("vc_identity_users")
            .findOne({ _id: learnerUserId, status: "active" }))
        )
          continue;
        const result = await ingestLearningEvidenceBatch(
          { learnerUserId, limit },
          runtime,
        );
        if (result.failed) throw new Error("Evidence recovery failed");
      }
      return rows.length === limit ? rows.at(-1)?._id.toHexString() : undefined;
    }
    case "learning":
    case "credentials": {
      const rows = await db
        .collection("learning_enrolments")
        .find(
          { ...after, status: job === "learning" ? "active" : "completed" },
          { projection: { learnerUserId: 1 } },
        )
        .sort({ _id: 1 })
        .limit(limit)
        .toArray();
      for (const row of rows) {
        const learnerUserId = row.learnerUserId;
        const enrolmentId = row._id.toHexString();
        if (
          !(await db
            .collection<{ _id: string }>("vc_identity_users")
            .findOne({ _id: learnerUserId, status: "active" }))
        )
          continue;
        if (job === "learning")
          await (await getLearningDeliveryRuntime()).recoverCompletion({
            learnerUserId,
            learningEnrolmentId: enrolmentId,
          });
        else if (
          !(await db
            .collection("credentials")
            .findOne({ learnerUserId, sourceEnrolmentId: enrolmentId }))
        )
          await (await getCredentialsRuntime()).issueForEnrolment({
            learnerUserId,
            enrolmentId,
          });
      }
      return rows.length === limit ? rows.at(-1)?._id.toString() : undefined;
    }
  }
  return undefined;
}

export async function runMaintenance(db: Db, job: Job, at = new Date()) {
  const jobs = db.collection<State>("vc_local_jobs");
  if (job === "retention" && !retentionAuthorized(db))
    throw new Error("Retention requires an approved environment.");
  await jobs.updateOne(
    { _id: job },
    { $setOnInsert: { state: "ready", dueAt: at, failures: 0 } },
    { upsert: true },
  );
  const token = randomUUID();
  const claim = await jobs.findOneAndUpdate(
    {
      _id: job,
      state: { $ne: "dead" },
      dueAt: { $lte: at },
      $or: [{ leaseUntil: { $exists: false } }, { leaseUntil: { $lte: at } }],
    },
    { $set: { token, state: "running", leaseUntil: new Date(+at + 120000) } },
    { returnDocument: "after" },
  );
  if (!claim) return false;
  try {
    const cursor = await processBatch(db, job, at, claim.cursor);
    await jobs.updateOne(
      { _id: job, token },
      {
        $set: {
          state: "ready",
          completedAt: new Date(),
          failures: 0,
          dueAt: at,
          ...(cursor ? { cursor } : {}),
        },
        $unset: {
          failedSince: "",
          token: "",
          leaseUntil: "",
          ...(cursor ? {} : { cursor: "" }),
        },
      },
    );
    return true;
  } catch (error) {
    const failures = claim.failures + 1;
    await jobs.updateOne(
      { _id: job, token },
      {
        $set: {
          state: failures >= 5 ? "dead" : "failed",
          failures,
          failedSince: claim.failedSince ?? at,
          dueAt: new Date(
            +at +
              ([30000, 120000, 600000, 1800000][failures - 1] ?? 0) *
                (1 + Math.random() * 0.2),
          ),
        },
        $unset: { token: "", leaseUntil: "" },
      },
    );
    if (failures >= 5)
      await escalate(
        "job:" + job,
        "Maintenance recovery required for " + job,
        at,
      );
    throw error;
  }
}
