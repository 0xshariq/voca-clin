import { randomUUID } from "node:crypto";
import { type Db, ObjectId } from "mongodb";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { recoverNotices } from "@/server/application/notifications/events";
import {
  evaluateAssignmentReminders,
  evaluateGrantReminders,
} from "@/server/application/notifications/run-reminders";
import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import { createWorkItem } from "@/server/modules/platform-operations";
import { examinationDeadlines } from "./examination-deadlines";

export const maintenanceJobs = [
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
type State = {
  _id: Job;
  state: "ready" | "running" | "failed" | "dead";
  dueAt: Date;
  leaseUntil?: Date;
  token?: string;
  failures: number;
  cursor?: string;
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
      const filter = { createdAt: { $lte: new Date(+at - 90 * day) } };
      const expired = await records
        .find(filter, { projection: { _id: 1 } })
        .limit(limit)
        .toArray();
      if (!expired.length) break;
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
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
  if (job === "retention" && !/^vc_test_[a-f0-9]{26}$/.test(db.databaseName))
    throw new Error("Local retention requires a disposable database.");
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
    { $set: { token, state: "running", leaseUntil: new Date(+at + 300000) } },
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
          failures: 0,
          dueAt: at,
          ...(cursor ? { cursor } : {}),
        },
        $unset: {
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
          dueAt: new Date(+at + 1000 * 2 ** failures),
        },
        $unset: { token: "", leaseUntil: "" },
      },
    );
    throw error;
  }
}
