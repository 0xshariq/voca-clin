import "server-only";
import { randomUUID } from "node:crypto";
import type { ClientSession, Db, Filter } from "mongodb";
import type { OrganizationAssignment } from "../../modules/organizations";

export type AssignmentJob = {
  _id: string;
  organizationId: string;
  assignmentId: string;
  revision: number;
  type: "assignment-published" | "assignment-updated" | "assignment-withdrawn";
  state:
    | "pending"
    | "processing"
    | "completed"
    | "retry"
    | "failed"
    | "cancelled";
  attempts: number;
  dueAt: Date;
  lease?: string;
  leaseUntil?: Date;
};

export function materialChange(
  before: OrganizationAssignment,
  after: OrganizationAssignment,
) {
  return (
    before.status !== after.status ||
    before.description !== after.description ||
    before.dueAt?.getTime() !== after.dueAt?.getTime() ||
    before.availableFrom?.getTime() !== after.availableFrom?.getTime() ||
    before.attemptLimit !== after.attemptLimit ||
    JSON.stringify(before.resource) !== JSON.stringify(after.resource) ||
    JSON.stringify([...before.cohortIds].sort()) !==
      JSON.stringify([...after.cohortIds].sort()) ||
    JSON.stringify([...before.learnerUserIds].sort()) !==
      JSON.stringify([...after.learnerUserIds].sort())
  );
}

export async function enqueueAssignment(
  db: Db,
  assignment: OrganizationAssignment,
  previous: OrganizationAssignment,
  session: ClientSession,
) {
  if (assignment.status === "draft" || !materialChange(previous, assignment))
    return;
  const type =
    assignment.status === "cancelled"
      ? "assignment-withdrawn"
      : previous.status === "draft"
        ? "assignment-published"
        : "assignment-updated";
  const { organizationId, id: assignmentId, revision } = assignment;
  const _id = JSON.stringify([organizationId, assignmentId, revision]);
  await db.collection<AssignmentJob>("assignment_outbox").updateOne(
    { _id },
    {
      $setOnInsert: {
        organizationId,
        assignmentId,
        revision,
        type,
        state: "pending",
        attempts: 0,
        dueAt: assignment.updatedAt,
      },
    },
    { upsert: true, session },
  );
}

export function dueAssignmentJobs(at: Date): Filter<AssignmentJob> {
  return {
    $or: [
      { state: { $in: ["pending", "retry"] }, dueAt: { $lte: at } },
      { state: "processing", leaseUntil: { $lte: at } },
    ],
  };
}

export async function processAssignmentJob(
  db: Db,
  organizationId: string,
  assignmentId: string,
  deliver: (job: AssignmentJob) => Promise<boolean>,
) {
  const jobs = db.collection<AssignmentJob>("assignment_outbox");
  const at = new Date();
  const lease = randomUUID();
  const job = await jobs.findOneAndUpdate(
    {
      organizationId,
      assignmentId,
      ...dueAssignmentJobs(at),
    },
    {
      $set: { state: "processing", lease, leaseUntil: new Date(+at + 120000) },
      $inc: { attempts: 1 },
    },
    { sort: { revision: 1 }, returnDocument: "after" },
  );
  if (!job) return;
  const filter = { _id: job._id, lease, state: "processing" as const };
  try {
    if (job.attempts > 5) throw new Error("Retry limit");
    const sent = await deliver(job);
    await jobs.updateOne(filter, {
      $set: { state: sent ? "completed" : "cancelled" },
      $unset: { lease: "", leaseUntil: "" },
    });
  } catch {
    const delay = [30000, 120000, 600000, 1800000][job.attempts - 1] ?? 0;
    await jobs.updateOne(filter, {
      $set: {
        state: job.attempts >= 5 ? "failed" : "retry",
        dueAt: new Date(Date.now() + delay * (1 + Math.random() * 0.2)),
      },
      $unset: { lease: "", leaseUntil: "" },
    });
  }
}
