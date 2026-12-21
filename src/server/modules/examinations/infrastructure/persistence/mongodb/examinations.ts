import { type ClientSession, type Db, ObjectId } from "mongodb";
import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb";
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
];
export function examStore(db: Db, session?: ClientSession) {
  const exams = db.collection<Examination & { _id: string }>("examinations");
  const versions = db.collection<Version & { _id: string }>(
    "examination_versions",
  );
  const attempts = db.collection<Attempt & { _id: string }>(
    "examination_attempts",
  );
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
    due: (at: number, limit = 50) =>
      attempts
        .find(
          { status: "active", deadline: { $ne: null, $lte: at } },
          { session, projection: { _id: 0, id: 1, learner: 1, examId: 1 } },
        )
        .sort({ deadline: 1 })
        .limit(Math.max(1, Math.min(100, limit)))
        .toArray(),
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
    async write(exam: Examination, version?: Version) {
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
    count: (learner: string, examId: string, context: string) =>
      attempts.countDocuments({ learner, examId, context }, { session }),
    async insert(a: Attempt) {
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
