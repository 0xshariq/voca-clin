import "server-only";

import {
  type Collection,
  type Db,
  type Document,
  MongoServerError,
  ObjectId,
} from "mongodb";
import {
  type ProgressEvidence,
  progressEvidenceSchema,
} from "../../../domain/evidence/progress-evidence";
import type {
  EvidenceCheckpoint,
  EvidenceProcessingState,
  ProgressEvidenceRepository,
} from "../../../ports/progress-evidence-repository";

export const progressEvidenceCollectionName = "progress_evidence";
export const evidenceProcessingCollectionName = "progress_evidence_processing";
export const evidenceCheckpointCollectionName = "progress_evidence_checkpoints";

type EvidenceDocument = Document & {
  _id: ObjectId;
} & ProgressEvidence;

type ProcessingDocument = Document & {
  _id: ObjectId;
} & EvidenceProcessingState;

type CheckpointDocument = Document & {
  _id: ObjectId;
  learnerUserId: string;
  cursor: string | null;
  revision: number;
  leaseToken: string | null;
  leaseExpiresAt: Date | null;
  updatedAt: Date;
};

export class ProgressEvidenceMongoRepository
  implements ProgressEvidenceRepository
{
  private readonly evidence: Collection<EvidenceDocument>;
  private readonly processing: Collection<ProcessingDocument>;
  private readonly checkpoints: Collection<CheckpointDocument>;

  constructor(private readonly database: Db) {
    this.evidence = database.collection(progressEvidenceCollectionName);
    this.processing = database.collection(evidenceProcessingCollectionName);
    this.checkpoints = database.collection(evidenceCheckpointCollectionName);
  }

  async createOrGet(
    evidence: ProgressEvidence,
    lease: { token: string; generation: number },
  ): Promise<boolean> {
    return this.database.client.withSession((session) =>
      session.withTransaction(async () => {
        // Serialize publication with lease replacement on the same checkpoint document.
        const guard = await this.checkpoints.updateOne(
          {
            learnerUserId: evidence.learnerUserId,
            leaseToken: lease.token,
            revision: lease.generation,
            $expr: { $gt: ["$leaseExpiresAt", "$$NOW"] },
          },
          { $inc: { publicationRevision: 1 } },
          { session },
        );
        if (!guard.matchedCount)
          throw new Error(
            "The evidence processing lease is no longer current.",
          );
        const result = await this.evidence.updateOne(
          {
            learnerUserId: evidence.learnerUserId,
            sourceAttemptId: evidence.sourceAttemptId,
            competencyId: evidence.competencyId,
            itemId: evidence.itemId,
            classification: evidence.classification,
          },
          { $setOnInsert: { _id: new ObjectId(), ...evidence } },
          { session, upsert: true },
        );
        return result.upsertedCount === 1;
      }),
    );
  }

  async findByIdForLearner(input: {
    evidenceId: string;
    learnerUserId: string;
  }): Promise<ProgressEvidence | null> {
    const document = await this.evidence.findOne({
      id: input.evidenceId,
      learnerUserId: input.learnerUserId,
    });
    return document ? toEvidence(document) : null;
  }

  async listForLearner(input: {
    learnerUserId: string;
    before?: Readonly<{ occurredAt: Date; id: string }>;
    limit: number;
  }): Promise<readonly ProgressEvidence[]> {
    if (
      !input.learnerUserId.trim() ||
      !Number.isSafeInteger(input.limit) ||
      input.limit < 1 ||
      input.limit > 500
    ) {
      throw new Error("The progress evidence page request is invalid.");
    }
    const filter = {
      learnerUserId: input.learnerUserId,
      ...(input.before
        ? {
            $or: [
              { occurredAt: { $lt: input.before.occurredAt } },
              {
                occurredAt: input.before.occurredAt,
                id: { $lt: input.before.id },
              },
            ],
          }
        : {}),
    };
    const documents = await this.evidence
      .find(filter)
      .sort({ occurredAt: -1, id: -1 })
      .limit(input.limit)
      .toArray();
    return documents.map(toEvidence);
  }

  async upsertProcessingState(
    state: EvidenceProcessingState,
    generation: number,
  ): Promise<void> {
    await this.processing.updateOne(
      {
        learnerUserId: state.learnerUserId,
        sourceAttemptId: state.sourceAttemptId,
      },
      // Match the unique source even for stale writers so they cannot trigger an insert.
      [
        {
          $replaceWith: {
            $cond: [
              { $lte: [{ $ifNull: ["$generation", 0] }, generation] },
              {
                $mergeObjects: [
                  "$$ROOT",
                  { $literal: { ...state, generation } },
                ],
              },
              "$$ROOT",
            ],
          },
        },
      ],
      { upsert: true },
    );
  }

  async listProcessingStates(input: {
    learnerUserId: string;
    state?: EvidenceProcessingState["state"];
    limit: number;
  }): Promise<readonly EvidenceProcessingState[]> {
    if (
      !input.learnerUserId.trim() ||
      !Number.isSafeInteger(input.limit) ||
      input.limit < 1 ||
      input.limit > 500
    ) {
      throw new Error("The evidence processing page request is invalid.");
    }
    const documents = await this.processing
      .find({
        learnerUserId: input.learnerUserId,
        ...(input.state ? { state: input.state } : {}),
      })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(input.limit)
      .toArray();
    return documents.map(toProcessingState);
  }

  async acquireCheckpointLease(input: {
    learnerUserId: string;
    token: string;
    at: Date;
    expiresAt: Date;
  }): Promise<EvidenceCheckpoint | null> {
    try {
      const document = await this.checkpoints.findOneAndUpdate(
        {
          learnerUserId: input.learnerUserId,
          $or: [
            { leaseExpiresAt: null },
            { leaseExpiresAt: { $lte: input.at } },
          ],
        },
        {
          $set: {
            leaseToken: input.token,
            leaseExpiresAt: input.expiresAt,
            updatedAt: input.at,
          },
          $setOnInsert: {
            _id: new ObjectId(),
            cursor: null,
          },
          // Expired leases can be replaced without advancing the cursor.
          $inc: { revision: 1 },
        },
        { upsert: true, returnDocument: "after" },
      );
      return document ? toCheckpoint(document) : null;
    } catch (error) {
      if (isDuplicateKeyError(error)) return null;
      throw error;
    }
  }

  async advanceCheckpoint(input: {
    learnerUserId: string;
    token: string;
    expectedRevision: number;
    cursor: string | null;
    at: Date;
  }): Promise<boolean> {
    const result = await this.checkpoints.updateOne(
      {
        learnerUserId: input.learnerUserId,
        leaseToken: input.token,
        revision: input.expectedRevision,
      },
      {
        $set: { cursor: input.cursor, updatedAt: input.at },
        $inc: { revision: 1 },
      },
    );
    return result.modifiedCount === 1;
  }

  async resetCheckpoint(input: {
    learnerUserId: string;
    at: Date;
  }): Promise<boolean> {
    const result = await this.checkpoints.updateOne(
      {
        learnerUserId: input.learnerUserId,
        $or: [{ leaseExpiresAt: null }, { leaseExpiresAt: { $lte: input.at } }],
      },
      {
        $set: {
          cursor: null,
          leaseToken: null,
          leaseExpiresAt: null,
          updatedAt: input.at,
        },
        $inc: { revision: 1 },
      },
    );
    return result.modifiedCount === 1;
  }

  async releaseCheckpointLease(input: {
    learnerUserId: string;
    token: string;
    at: Date;
  }): Promise<void> {
    await this.checkpoints.updateOne(
      {
        learnerUserId: input.learnerUserId,
        leaseToken: input.token,
      },
      {
        $set: {
          leaseToken: null,
          leaseExpiresAt: null,
          updatedAt: input.at,
        },
      },
    );
  }
}

function toEvidence(document: EvidenceDocument): ProgressEvidence {
  return progressEvidenceSchema.parse({
    id: document.id,
    learnerUserId: document.learnerUserId,
    sourceModule: document.sourceModule,
    sourceType: document.sourceType,
    sourceAttemptId: document.sourceAttemptId,
    sourceActivityId: document.sourceActivityId,
    sourceActivityVersion: document.sourceActivityVersion,
    sourcePublishedVersionId: document.sourcePublishedVersionId,
    activityType: document.activityType,
    enrollmentId: document.enrollmentId,
    assignmentId: document.assignmentId,
    competencyId: document.competencyId,
    competencyVersion: document.competencyVersion,
    mappingId: document.mappingId,
    mappingRevision: document.mappingRevision,
    skill: document.skill,
    itemId: document.itemId,
    classification: document.classification,
    outcome: document.outcome,
    occurredAt: document.occurredAt,
    recordedAt: document.recordedAt,
  });
}

function toProcessingState(
  document: ProcessingDocument,
): EvidenceProcessingState {
  return {
    learnerUserId: document.learnerUserId,
    sourceAttemptId: document.sourceAttemptId,
    state: document.state,
    reason: document.reason,
    updatedAt: document.updatedAt,
  };
}

function toCheckpoint(document: CheckpointDocument): EvidenceCheckpoint {
  return {
    learnerUserId: document.learnerUserId,
    cursor: document.cursor,
    revision: document.revision,
    leaseToken: document.leaseToken,
    leaseExpiresAt: document.leaseExpiresAt,
    updatedAt: document.updatedAt,
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    (error instanceof MongoServerError && error.code === 11000) ||
    (typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000)
  );
}
