import { type ClientSession, type Db, ObjectId } from "mongodb";
import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb";
import { requireCapacity } from "@/server/infrastructure/persistence/mongodb/resource-capacity";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import type { Owner } from "@/server/modules/question-bank";
import type { Attempt } from "../../../domain/attempt";
import {
  type Examination,
  requireExam,
  type Version,
} from "../../../domain/examination";
export const examinationMigrations: MongoMigration[] = [
  {
    version: "2026-12-21-examination-001",
    description: "Index versioned assessment access, recovery and deadlines",
    async up(db) {
      for (const name of [
        "question_banks",
        "question_heads",
        "question_versions",
        "examinations",
        "examination_versions",
      ])
        await db
          .collection(name)
          .createIndex({ "owner.kind": 1, "owner.id": 1, id: 1 });
      await db
        .collection("examination_eligibility")
        .createIndex({ learner: 1, examId: 1, version: 1, startsAt: 1 });
      await db
        .collection("examination_start_requests")
        .createIndex({ learner: 1, examId: 1, request: 1 }, { unique: true });
      const attempts = db.collection("examination_attempts");
      await attempts.createIndex(
        { learner: 1, examId: 1, context: 1 },
        { unique: true, partialFilterExpression: { status: "active" } },
      );
      await attempts.createIndex(
        { learner: 1, examId: 1, request: 1 },
        { unique: true },
      );
      await attempts.createIndex({ status: 1, deadline: 1 });
      await attempts.createIndex({ learner: 1, started: -1 });
    },
  },
  {
    version: "2026-12-21-examination-002",
    description:
      "Index examination deadline retries and expire inactive rate buckets",
    async up(db) {
      await db
        .collection("examination_rate_limits")
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      await db
        .collection("examination_attempts")
        .createIndex({ status: 1, "deadlineRetry.at": 1, deadline: 1, _id: 1 });
    },
  },
  {
    version: "2026-12-27-examination-003",
    description:
      "Index institutional examination participation and assignment attempts",
    async up(db) {
      await db
        .collection("examination_eligibility")
        .createIndex(
          { learner: 1, examId: 1, version: 1, provenance: 1 },
          { unique: true, name: "unique_examination_eligibility_provenance" },
        );
      await db
        .collection("examination_eligibility")
        .createIndex(
          { organizationId: 1, assignmentId: 1, revokedAt: 1 },
          { name: "institution_participation_by_assignment" },
        );
      await db
        .collection("examination_attempts")
        .createIndex(
          { assignmentId: 1, learner: 1 },
          { name: "attempts_by_assignment" },
        );
    },
  },
];
type DeadlineRetry = { failures: number; failedAt: number; at: number | null };
type Candidate = Pick<Attempt, "id" | "learner" | "examId" | "revision"> & {
  deadline: number;
  deadlineRetry?: DeadlineRetry;
};
export type Replacement = {
  _id: string;
  learner: string;
  examId: string;
  version: string;
  context: string;
  assignmentId: string | null;
  approvalId: string;
  evidence: string;
  replacementId: string | null;
};

export async function invalidateAttempt(
  db: Db,
  session: ClientSession,
  id: string,
  actor: string,
  source: string,
  at: Date,
) {
  const attempts = db.collection<Attempt>("examination_attempts");
  const previous = await attempts.findOne({ id }, { session });
  if (!previous || previous.status === "frozen")
    throw new Error("Attempt unavailable.");
  const result = await attempts.updateOne(
    { id, revision: previous.revision },
    {
      $set: {
        status: "frozen",
        updated: +at,
        loss: {
          kind: "revocation",
          actor,
          source,
          effective: +at,
          reason: "Attempt invalidated by an approved enforcement decision.",
        },
      },
      $inc: { revision: 1 },
    },
    { session },
  );
  if (!result.modifiedCount) throw new Error("Attempt changed.");
  return previous.learner;
}

export function examStore(db: Db, session?: ClientSession) {
  const exams = db.collection<Examination & { _id: string }>("examinations");
  const versions = db.collection<Version & { _id: string }>(
    "examination_versions",
  );
  const attempts = db.collection<
    Attempt & { _id: string; deadlineRetry?: DeadlineRetry }
  >("examination_attempts");
  const requests = db.collection<{
    learner: string;
    examId: string;
    request: string;
    attemptId: string;
  }>("examination_start_requests");
  const options = { session, projection: { _id: 0 } };
  async function audit(a: Attempt) {
    const system = a.status === "expired" || a.status === "frozen";
    await appendAuditRecord(
      {
        actorId:
          a.loss?.actor ?? (system ? "examination-lifecycle" : a.learner),
        actorKind: system && !a.loss?.actor ? "system" : "user",
        action: `examination.attempt.${a.status}`,
        resourceType: "examination-attempt",
        resourceId: a.id,
        outcome: "success",
        reason:
          a.loss?.kind ??
          (a.status === "active" ? "Attempt started" : "Attempt finalized"),
      },
      {
        repository: new AuditRecordMongoRepository(
          db,
          new Sha256AuditIntegrityVerifier(),
          session,
        ),
      },
    );
  }
  return {
    newPlatformId: () => new ObjectId().toHexString(),
    async remember(
      learner: string,
      examId: string,
      request: string,
      attemptId: string,
    ) {
      await requests.insertOne(
        { learner, examId, request, attemptId },
        { session },
      );
    },
    async due(at: number, limit = 50) {
      const size = Math.max(1, Math.min(100, limit));
      const options = {
        session,
        projection: {
          _id: 0,
          id: 1,
          learner: 1,
          examId: 1,
          revision: 1,
          deadline: 1,
          deadlineRetry: 1,
        },
      };
      const filters = {
        status: "active" as const,
        deadline: { $ne: null, $lte: at },
      };
      // Merge two bounded queues by the time each item became runnable.
      const fresh = await attempts
        .find<Candidate>(
          {
            ...filters,
            deadlineRetry: { $exists: false },
            "deadlineRetry.at": null,
          },
          options,
        )
        .sort({ deadline: 1, _id: 1 })
        .limit(size)
        .toArray();
      const retries = await attempts
        .find<Candidate>(
          { ...filters, "deadlineRetry.at": { $ne: null, $lte: at } },
          options,
        )
        .sort({ "deadlineRetry.at": 1, deadline: 1, _id: 1 })
        .limit(size)
        .toArray();
      return [...fresh, ...retries]
        .sort(
          (a, b) =>
            (a.deadlineRetry?.at ?? a.deadline) -
            (b.deadlineRetry?.at ?? b.deadline),
        )
        .slice(0, size);
    },
    async retryParkedDeadline(id: string, at: number) {
      const result = await attempts.updateOne(
        {
          _id: id,
          status: "active",
          deadline: { $ne: null, $lte: at },
          "deadlineRetry.at": null,
          "deadlineRetry.failures": { $gte: 5 },
        },
        { $set: { "deadlineRetry.at": at, "deadlineRetry.failures": 0 } },
        { session },
      );
      return result.modifiedCount === 1;
    },
    async deferDeadline(item: Candidate, failedAt: number) {
      const failures = (item.deadlineRetry?.failures ?? 0) + 1;
      const at = failures >= 5 ? null : failedAt + 5000 * 2 ** (failures - 1);
      const result = await attempts.updateOne(
        {
          _id: item.id,
          status: "active",
          revision: item.revision,
          "deadlineRetry.failures": item.deadlineRetry?.failures ?? {
            $exists: false,
          },
        },
        { $set: { deadlineRetry: { failures, failedAt, at } } },
      );
      return result.modifiedCount === 1 && at === null;
    },
    pending: (learner: string, examId?: string) =>
      attempts
        .find(
          { learner, status: "active", ...(examId ? { examId } : {}) },
          options,
        )
        .toArray(),
    get: (id: string) => exams.findOne({ _id: id }, options),
    list: (owner: Owner) =>
      exams
        .find({ "owner.kind": owner.kind, "owner.id": owner.id }, options)
        .toArray(),
    platforms: () =>
      exams
        .find(
          { "owner.kind": "platform", active: { $ne: null }, retired: false },
          options,
        )
        .toArray(),
    version: (id: string, version: string) =>
      versions.findOne({ id, _id: version }, options),
    async write(exam: Examination, version?: Version): Promise<void> {
      if (!session)
        return db.client.withSession((s) =>
          s.withTransaction(() => examStore(db, s).write(exam, version)),
        );
      if (exam.revision === 1 && session)
        await requireCapacity(
          db,
          session,
          exam.owner,
          "examinations",
          exams.collectionName,
          {
            "owner.kind": exam.owner.kind,
            "owner.id": exam.owner.id,
            retired: false,
          },
        );
      if (version)
        await versions.insertOne(
          { ...version, _id: version.version },
          { session },
        );
      if (exam.revision === 1)
        await exams.insertOne({ ...exam, _id: exam.id }, { session });
      else
        requireExam(
          (
            await exams.replaceOne(
              { _id: exam.id, revision: exam.revision - 1 },
              exam,
              { session },
            )
          ).matchedCount,
          "Draft changed. Reload before editing.",
        );
    },
    attempt: (learner: string, examId: string, id: string) =>
      attempts.findOne({ _id: id, learner, examId }, options),
    history: (learner: string) =>
      attempts
        .find(
          { learner },
          {
            session,
            projection: {
              _id: 0,
              id: 1,
              examId: 1,
              version: 1,
              title: 1,
              status: 1,
              started: 1,
              submitted: 1,
            },
          },
        )
        .sort({ started: -1 })
        .toArray(),
    active: (learner: string, examId: string, context: string) =>
      attempts.findOne({ learner, examId, context, status: "active" }, options),
    async replay(learner: string, examId: string, request: string) {
      const receipt = await requests.findOne(
        { learner, examId, request },
        options,
      );
      return receipt
        ? attempts.findOne({ _id: receipt.attemptId, learner, examId }, options)
        : null;
    },
    async count(
      learner: string,
      examId: string,
      context: string,
      version?: string,
      assignmentId?: string | null,
    ) {
      const count = await attempts.countDocuments(
        { learner, examId, context },
        { session },
      );
      if (!version) return count;
      const credits = await db
        .collection<Replacement>("examination_replacements")
        .countDocuments(
          {
            learner,
            examId,
            context,
            version,
            assignmentId: assignmentId ?? null,
          },
          { session },
        );
      return Math.max(0, count - credits);
    },
    async claimReplacement(attempt: Attempt) {
      const { learner, examId, context, version, assignmentId } = attempt;
      const replacement = await db
        .collection<Replacement>("examination_replacements")
        .findOneAndUpdate(
          {
            learner,
            examId,
            context,
            version,
            assignmentId: assignmentId ?? null,
            replacementId: null,
          },
          { $set: { replacementId: attempt.id } },
          { session, sort: { _id: 1 }, returnDocument: "after" },
        );
      return replacement?._id ?? null;
    },
    async insert(a: Attempt): Promise<void> {
      if (!session)
        return db.client.withSession((s) =>
          s.withTransaction(() => examStore(db, s).insert(a)),
        );
      if (session && a.context === `personal:${a.learner}`)
        await requireCapacity(
          db,
          session,
          { kind: "personal", id: a.learner },
          "attempts",
          attempts.collectionName,
          { learner: a.learner, context: a.context, status: "active" },
        );
      // Serialize even the first two starts on the same logical examination.
      requireExam(
        (
          await exams.updateOne(
            { _id: a.examId, active: a.version, retired: false },
            { $inc: { startSequence: 1 } },
            { session },
          )
        ).matchedCount,
      );
      await attempts.insertOne({ ...a, _id: a.id }, { session });
      await audit(a);
    },
    async replace(a: Attempt) {
      requireExam(
        (
          await attempts.replaceOne(
            { _id: a.id, revision: a.revision - 1, status: "active" },
            a,
            { session },
          )
        ).matchedCount,
        "Attempt changed. Reload your saved answers.",
      );
      if (a.status !== "active") await audit(a);
    },
  };
}
