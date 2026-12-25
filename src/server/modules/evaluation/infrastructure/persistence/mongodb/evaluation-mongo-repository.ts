import "server-only";
import type { ClientSession, Db } from "mongodb";
import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import {
  type AssessmentResult,
  assessmentResultSchema,
} from "../../../domain/result/assessment-result";

export const evaluationMigrations: MongoMigration[] = [
  {
    version: "2026-12-25-evaluation-001",
    description: "Index immutable learner assessment result versions",
    async up(db) {
      await db
        .collection("assessment_results")
        .createIndex(
          { learnerUserId: 1, attemptId: 1, revision: 1 },
          { unique: true, name: "unique_learner_assessment_result_revision" },
        );
      await db
        .collection("assessment_results")
        .createIndex(
          { learnerUserId: 1, attemptId: 1, revision: -1 },
          { name: "learner_assessment_result_history" },
        );
    },
  },
];

export class EvaluationMongoRepository {
  private readonly results;

  constructor(
    private readonly db: Db,
    private readonly session?: ClientSession,
  ) {
    this.results = db.collection<AssessmentResult & { _id: string }>(
      "assessment_results",
    );
  }

  async getForLearner(learnerUserId: string, attemptId: string) {
    const result = await this.results.findOne(
      { learnerUserId, attemptId },
      {
        session: this.session,
        projection: { _id: 0 },
        sort: { revision: -1 },
      },
    );
    return result ? assessmentResultSchema.parse(result) : null;
  }

  async historyForLearner(learnerUserId: string, attemptId: string) {
    const results = await this.results
      .find(
        { learnerUserId, attemptId },
        { session: this.session, projection: { _id: 0 } },
      )
      .sort({ revision: 1 })
      .toArray();
    return results.map((result) => assessmentResultSchema.parse(result));
  }

  async createIfAbsent(input: AssessmentResult): Promise<AssessmentResult> {
    if (!this.session) {
      return this.db.client.withSession((session) =>
        session.withTransaction(() =>
          new EvaluationMongoRepository(this.db, session).createIfAbsent(input),
        ),
      );
    }
    const result = assessmentResultSchema.parse(input);
    const existing = await this.getForLearner(
      result.learnerUserId,
      result.attemptId,
    );
    if (existing) return existing;

    const write = await this.results.updateOne(
      {
        learnerUserId: result.learnerUserId,
        attemptId: result.attemptId,
        revision: 1,
      },
      { $setOnInsert: { ...result, _id: result.id } },
      { session: this.session, upsert: true },
    );
    const stored = await this.getForLearner(
      result.learnerUserId,
      result.attemptId,
    );
    if (!stored) throw new Error("Evaluation result was not persisted.");
    if (write.upsertedCount === 1) {
      await this.audit(
        result,
        "assessment.result.created",
        "Pinned deterministic objective evaluation recorded.",
      );
    }
    return stored;
  }

  async appendCorrection(
    input: AssessmentResult,
    expectedPreviousId: string,
  ): Promise<AssessmentResult> {
    if (!this.session) {
      return this.db.client.withSession((session) =>
        session.withTransaction(() =>
          new EvaluationMongoRepository(this.db, session).appendCorrection(
            input,
            expectedPreviousId,
          ),
        ),
      );
    }
    const candidate = assessmentResultSchema.parse(input);
    const previous = await this.getForLearner(
      candidate.learnerUserId,
      candidate.attemptId,
    );
    if (
      !previous ||
      previous.id !== expectedPreviousId ||
      previous.status !== "released" ||
      candidate.status !== "released" ||
      candidate.examinationId !== previous.examinationId ||
      candidate.examinationVersion !== previous.examinationVersion
    ) {
      throw new Error("The finalized result changed or cannot be corrected.");
    }

    const correction = assessmentResultSchema.parse({
      ...candidate,
      revision: previous.revision + 1,
      supersedesId: previous.id,
    });
    await this.results.insertOne(
      { ...correction, _id: correction.id },
      { session: this.session },
    );
    await this.audit(
      correction,
      "assessment.result.corrected",
      "A corrected objective result was appended; prior versions are retained.",
    );
    return correction;
  }

  private audit(result: AssessmentResult, action: string, reason: string) {
    return appendAuditRecord(
      {
        actorId: "vocaclin-evaluation-engine",
        actorKind: "system",
        action,
        resourceType: "assessment-result",
        resourceId: result.id,
        outcome: "success",
        reason,
      },
      {
        repository: new AuditRecordMongoRepository(
          this.db,
          new Sha256AuditIntegrityVerifier(),
          this.session,
        ),
      },
    );
  }
}
