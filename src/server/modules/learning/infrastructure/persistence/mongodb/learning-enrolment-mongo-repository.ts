import "server-only";

import {
  type Collection,
  type Db,
  type Document,
  MongoServerError,
  ObjectId,
} from "mongodb";
import {
  createLearningEnrolment,
  type LearningEnrolment,
  LearningEnrolmentConflictError,
  type LearningEnrolmentContext,
  type LearningEnrolmentStatus,
} from "../../../domain/enrolment/learning-enrolment";
import type {
  LearningEnrolmentIdentity,
  LearningRepository,
} from "../../../ports/learning-repository";

export const learningEnrolmentsCollectionName = "learning_enrolments";

type LearningEnrolmentDocument = Document & {
  _id: ObjectId;
  learnerUserId: string;
  curriculumId: string;
  curriculumVersion: number;
  learningGoalId: string | null;
  context: LearningEnrolmentContext;
  status: LearningEnrolmentStatus;
  revision: number;
  enrolledAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
  withdrawnAt: Date | null;
  withdrawnByUserId: string | null;
};

export class LearningEnrolmentMongoRepository implements LearningRepository {
  private readonly collection: Collection<LearningEnrolmentDocument>;

  constructor(database: Db) {
    this.collection = database.collection(learningEnrolmentsCollectionName);
  }

  async listActiveForLearner(
    learnerUserId: string,
  ): Promise<readonly LearningEnrolment[]> {
    const documents = await this.collection
      .find({ learnerUserId, status: "active" })
      .toArray();
    return Object.freeze(documents.map(toLearningEnrolment));
  }

  async listCompletedForLearner(
    learnerUserId: string,
  ): Promise<readonly LearningEnrolment[]> {
    const documents = await this.collection
      .find({ learnerUserId, status: "completed" })
      .sort({ completedAt: -1, _id: -1 })
      .toArray();
    return Object.freeze(documents.map(toLearningEnrolment));
  }

  async listForLearner(
    learnerUserId: string,
  ): Promise<readonly LearningEnrolment[]> {
    const documents = await this.collection
      .find({ learnerUserId })
      .sort({ enrolledAt: -1, _id: -1 })
      .toArray();
    return Object.freeze(documents.map(toLearningEnrolment));
  }

  async listInstitutionalForOrganization(input: {
    organizationId: string;
  }): Promise<readonly LearningEnrolment[]> {
    const documents = await this.collection
      .find({
        "context.kind": "institutional",
        "context.organizationId": input.organizationId,
      })
      .sort({ enrolledAt: 1, _id: 1 })
      .toArray();
    return Object.freeze(documents.map(toLearningEnrolment));
  }

  async countInstitutional(): Promise<
    Readonly<{ total: number; completed: number }>
  > {
    const [total, completed] = await Promise.all([
      this.collection.countDocuments({ "context.kind": "institutional" }),
      this.collection.countDocuments({
        "context.kind": "institutional",
        status: "completed",
      }),
    ]);
    return Object.freeze({ total, completed });
  }

  async findActiveByIdentity(
    identity: LearningEnrolmentIdentity,
  ): Promise<LearningEnrolment | null> {
    const document = await this.collection.findOne({
      ...identityQuery(identity),
      status: "active",
    });
    return document ? toLearningEnrolment(document) : null;
  }

  async findCompletedByIdentity(
    identity: LearningEnrolmentIdentity,
  ): Promise<LearningEnrolment | null> {
    const document = await this.collection.findOne({
      ...identityQuery(identity),
      status: "completed",
    });
    return document ? toLearningEnrolment(document) : null;
  }

  async createOrGetActive(
    enrolment: LearningEnrolment,
  ): Promise<Readonly<{ enrolment: LearningEnrolment; created: boolean }>> {
    try {
      await this.collection.insertOne(toDocument(enrolment));
      return Object.freeze({ enrolment, created: true });
    } catch (error) {
      if (!isActiveIdentityDuplicateKey(error)) {
        throw error;
      }

      const active = await this.findActiveByIdentity(enrolment);
      if (!active) throw new LearningEnrolmentConflictError();
      return Object.freeze({ enrolment: active, created: false });
    }
  }

  async findByIdForLearner(input: {
    enrolmentId: string;
    learnerUserId: string;
  }): Promise<LearningEnrolment | null> {
    if (!ObjectId.isValid(input.enrolmentId)) return null;
    const document = await this.collection.findOne({
      _id: new ObjectId(input.enrolmentId),
      learnerUserId: input.learnerUserId,
    });
    return document ? toLearningEnrolment(document) : null;
  }

  async updateLifecycle(input: {
    enrolment: LearningEnrolment;
    expectedRevision: number;
  }): Promise<boolean> {
    const enrolment = input.enrolment;
    if (
      !ObjectId.isValid(enrolment.id) ||
      enrolment.revision !== input.expectedRevision + 1 ||
      (enrolment.status !== "withdrawn" && enrolment.status !== "completed")
    ) {
      return false;
    }

    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(enrolment.id),
        learnerUserId: enrolment.learnerUserId,
        status: "active",
        revision: input.expectedRevision,
      },
      {
        $set: {
          status: enrolment.status,
          revision: enrolment.revision,
          updatedAt: enrolment.updatedAt,
          completedAt: enrolment.completedAt,
          withdrawnAt: enrolment.withdrawnAt,
          withdrawnByUserId: enrolment.withdrawnByUserId,
        },
      },
    );
    return result.modifiedCount === 1;
  }
}

function isActiveIdentityDuplicateKey(
  error: unknown,
): error is MongoServerError {
  if (!(error instanceof MongoServerError) || error.code !== 11000)
    return false;
  const keys = Object.keys(error.keyPattern ?? {}).sort();
  return (
    keys.join(",") ===
    [
      "context.assignmentId",
      "context.kind",
      "context.organizationId",
      "curriculumId",
      "curriculumVersion",
      "learnerUserId",
    ]
      .sort()
      .join(",")
  );
}

function identityQuery(identity: LearningEnrolmentIdentity): Document {
  const context =
    identity.context.kind === "personal"
      ? {
          "context.kind": "personal",
          "context.organizationId": null,
          "context.assignmentId": null,
        }
      : {
          "context.kind": "institutional",
          "context.organizationId": identity.context.organizationId,
          "context.assignmentId": identity.context.assignmentId,
        };
  return {
    learnerUserId: identity.learnerUserId,
    curriculumId: identity.curriculumId,
    curriculumVersion: identity.curriculumVersion,
    ...context,
  };
}

function toDocument(enrolment: LearningEnrolment): LearningEnrolmentDocument {
  if (!ObjectId.isValid(enrolment.id)) {
    throw new Error("Learning enrolment IDs must be valid MongoDB ObjectIds.");
  }
  return {
    _id: new ObjectId(enrolment.id),
    learnerUserId: enrolment.learnerUserId,
    curriculumId: enrolment.curriculumId,
    curriculumVersion: enrolment.curriculumVersion,
    learningGoalId: enrolment.learningGoalId,
    context:
      enrolment.context.kind === "personal"
        ? Object.freeze({
            kind: "personal",
            organizationId: null,
            assignmentId: null,
          })
        : enrolment.context,
    status: enrolment.status,
    revision: enrolment.revision,
    enrolledAt: enrolment.enrolledAt,
    updatedAt: enrolment.updatedAt,
    completedAt: enrolment.completedAt,
    withdrawnAt: enrolment.withdrawnAt,
    withdrawnByUserId: enrolment.withdrawnByUserId,
  };
}

function toLearningEnrolment(
  document: LearningEnrolmentDocument,
): LearningEnrolment {
  if (
    !Number.isSafeInteger(document.revision) ||
    document.revision < 0 ||
    !isPersistedStatus(document.status)
  ) {
    throw new Error("Persisted learning enrolment state is invalid.");
  }
  const base = createLearningEnrolment({
    id: document._id.toHexString(),
    learnerUserId: document.learnerUserId,
    curriculumId: document.curriculumId,
    curriculumVersion: document.curriculumVersion,
    learningGoalId: document.learningGoalId,
    context: persistedContext(document.context),
    at: document.enrolledAt,
  });
  return Object.freeze({
    ...base,
    status: document.status,
    revision: document.revision,
    updatedAt: document.updatedAt,
    completedAt: document.completedAt,
    withdrawnAt: document.withdrawnAt,
    withdrawnByUserId: document.withdrawnByUserId,
  });
}

function persistedContext(
  context: LearningEnrolmentContext,
): LearningEnrolmentContext {
  if (context.kind === "personal") return { kind: "personal" };
  if (
    context.kind !== "institutional" ||
    typeof context.organizationId !== "string" ||
    !(context.assignmentId === null || typeof context.assignmentId === "string")
  ) {
    throw new Error("Persisted learning enrolment context is invalid.");
  }
  return {
    kind: "institutional",
    organizationId: context.organizationId,
    assignmentId: context.assignmentId,
  };
}

function isPersistedStatus(value: string): value is LearningEnrolmentStatus {
  return value === "active" || value === "completed" || value === "withdrawn";
}
