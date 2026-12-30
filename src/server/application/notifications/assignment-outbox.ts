import "server-only";
import { randomUUID } from "node:crypto";
import type { ClientSession, Db, Filter } from "mongodb";
import { organizationAssignmentsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/assignment-mongo-repository";
import { cohortMembershipsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/collections";
import type { OrganizationAssignment } from "../../modules/organizations";

export type AssignmentJob = {
  _id: string;
  organizationId: string;
  assignmentId: string;
  revision: number;
  previouslyTargeted?: string[];
  cohortChange?: { userId: string; cohortId: string };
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
  const jobs = db.collection<AssignmentJob>("assignment_outbox");
  const previousJobs = await jobs
    .find(
      {
        organizationId,
        assignmentId,
        state: { $in: ["pending", "retry", "processing"] },
      },
      { session, projection: { previouslyTargeted: 1 } },
    )
    .toArray();
  const members = previous.cohortIds.length
    ? await db
        .collection(cohortMembershipsCollectionName)
        .find(
          {
            organizationId,
            cohortId: { $in: previous.cohortIds },
            removedAt: null,
          },
          { session, projection: { userId: 1 } },
        )
        .toArray()
    : [];
  const previouslyTargeted = [
    ...new Set([
      ...previous.learnerUserIds,
      ...members.map((member) => String(member.userId)),
      ...previousJobs.flatMap((job) => job.previouslyTargeted ?? []),
    ]),
  ];
  await jobs.updateMany(
    {
      organizationId,
      assignmentId,
      revision: { $lt: revision },
      state: { $in: ["pending", "retry", "processing"] },
    },
    { $set: { state: "cancelled" }, $unset: { lease: "", leaseUntil: "" } },
    { session },
  );
  await db.collection<AssignmentJob>("assignment_outbox").updateOne(
    { _id },
    {
      $setOnInsert: {
        organizationId,
        assignmentId,
        revision,
        previouslyTargeted,
        type,
        state: "pending",
        attempts: 0,
        dueAt: assignment.updatedAt,
      },
    },
    { upsert: true, session },
  );
}

export async function enqueueCohortChange(
  db: Db,
  session: ClientSession,
  input: {
    organizationId: string;
    cohortId: string;
    userId: string;
    at: Date;
    removed: boolean;
  },
) {
  const { organizationId, cohortId, userId, at, removed } = input;
  const assignments = await db
    .collection(organizationAssignmentsCollectionName)
    .find(
      {
        organizationId,
        cohortIds: cohortId,
        status: { $in: ["published", "active"] },
      },
      { session, projection: { _id: 1, revision: 1 } },
    )
    .toArray();
  for (const assignment of assignments) {
    const assignmentId = String(assignment._id);
    const _id = JSON.stringify([
      organizationId,
      assignmentId,
      assignment.revision,
      cohortId,
      userId,
      at.getTime(),
      removed,
    ]);
    await db.collection<AssignmentJob>("assignment_outbox").updateOne(
      { _id },
      {
        $setOnInsert: {
          organizationId,
          assignmentId,
          revision: assignment.revision,
          cohortChange: { cohortId, userId },
          previouslyTargeted: removed ? [userId] : [],
          type: "assignment-updated",
          state: "pending",
          attempts: 0,
          dueAt: at,
        },
      },
      { upsert: true, session },
    );
  }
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
