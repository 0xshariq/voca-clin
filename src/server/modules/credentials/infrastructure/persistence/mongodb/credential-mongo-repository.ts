import "server-only";

import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  MongoServerError,
  ObjectId,
} from "mongodb";
import {
  type CourseCompletionCredential,
  type CourseCompletionSource,
  courseCompletionEvidence,
} from "../../../domain/credential";
import {
  type CredentialActorKind,
  type CredentialHistoryEvent,
  type CredentialHistoryEventType,
  createIssuedCredentialEvent,
  credentialActorKinds,
  credentialHistoryEventTypes,
} from "../../../domain/credential-history";
import {
  type CredentialStatus,
  credentialStatuses,
} from "../../../domain/credential-status";
import type {
  CredentialMutationResult,
  CredentialRepository,
} from "../../../ports/credential-repository";

export const credentialsCollectionName = "credentials";
export const credentialHistoryCollectionName = "credential_history_events";

type CredentialDocument = Document & {
  _id: ObjectId;
  learnerUserId: string;
  sourceEnrolmentId: string;
  category: "vocaclin_course_completion";
  issuingAuthority: "vocaclin";
  status: CredentialStatus;
  displayTitle: string;
  completionSource: CourseCompletionSource;
  evidence: typeof courseCompletionEvidence;
  issuedAt: Date;
  updatedAt: Date;
  revision: number;
};

type CredentialHistoryDocument = Document & {
  _id: ObjectId;
  credentialId: string;
  sequence: number;
  type: CredentialHistoryEventType;
  actorKind: CredentialActorKind;
  actorUserId: string | null;
  reason: string | null;
  fromStatus: CredentialStatus | null;
  toStatus: CredentialStatus | null;
  previousDisplayTitle: string | null;
  newDisplayTitle: string | null;
  at: Date;
};

export class CredentialMongoRepository implements CredentialRepository {
  private readonly collection: Collection<CredentialDocument>;
  private readonly history: Collection<CredentialHistoryDocument>;

  constructor(
    private readonly database: Db,
    private readonly session?: ClientSession,
  ) {
    this.collection = database.collection(credentialsCollectionName);
    this.history = database.collection(credentialHistoryCollectionName);
  }

  async findById(
    credentialId: string,
  ): Promise<CourseCompletionCredential | null> {
    if (!ObjectId.isValid(credentialId)) return null;
    const document = await this.collection.findOne(
      {
        _id: new ObjectId(credentialId),
      },
      { session: this.session },
    );
    return document ? toCredential(document) : null;
  }

  async findByIdForLearner(input: {
    credentialId: string;
    learnerUserId: string;
  }): Promise<CourseCompletionCredential | null> {
    if (!ObjectId.isValid(input.credentialId)) return null;
    const document = await this.collection.findOne({
      _id: new ObjectId(input.credentialId),
      learnerUserId: input.learnerUserId,
    });
    return document ? toCredential(document) : null;
  }

  async findBySourceEnrolment(input: {
    learnerUserId: string;
    sourceEnrolmentId: string;
  }): Promise<CourseCompletionCredential | null> {
    const document = await this.collection.findOne({
      learnerUserId: input.learnerUserId,
      sourceEnrolmentId: input.sourceEnrolmentId,
    });
    return document ? toCredential(document) : null;
  }

  async listForLearner(
    learnerUserId: string,
  ): Promise<readonly CourseCompletionCredential[]> {
    const documents = await this.collection
      .find({ learnerUserId })
      .sort({ issuedAt: -1, _id: -1 })
      .toArray();
    return Object.freeze(documents.map(toCredential));
  }

  async countIssued(): Promise<number> {
    return this.collection.countDocuments({});
  }

  /** Bounded listing used by authorized credential administration only. */
  async listRecent(
    limit = 100,
  ): Promise<readonly CourseCompletionCredential[]> {
    const documents = await this.collection
      .find({})
      .sort({ issuedAt: -1, _id: -1 })
      .limit(Math.max(1, Math.min(200, limit)))
      .toArray();
    return Object.freeze(documents.map(toCredential));
  }

  async listHistory(
    credentialId: string,
  ): Promise<readonly CredentialHistoryEvent[]> {
    const documents = await this.history
      .find({ credentialId })
      .sort({ sequence: 1 })
      .toArray();
    return Object.freeze(documents.map(toHistoryEvent));
  }

  async createOrGetIssued(input: {
    credential: CourseCompletionCredential;
    issuedEvent: CredentialHistoryEvent;
  }): Promise<
    Readonly<{ credential: CourseCompletionCredential; created: boolean }>
  > {
    const { credential, issuedEvent } = input;
    if (
      issuedEvent.credentialId !== credential.id ||
      issuedEvent.sequence !== 1 ||
      issuedEvent.type !== "issued"
    ) {
      throw new Error(
        "An issued credential requires its initial history event.",
      );
    }
    const session = this.database.client.startSession();
    try {
      await session.withTransaction(async () => {
        await this.collection.insertOne(toCredentialDocument(credential), {
          session,
        });
        await this.history.insertOne(toHistoryDocument(issuedEvent), {
          session,
        });
      });
      return Object.freeze({ credential, created: true });
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) {
        throw error;
      }
      const existing = await this.findBySourceEnrolment({
        learnerUserId: credential.learnerUserId,
        sourceEnrolmentId: credential.completionSource.enrolmentId,
      });
      if (!existing) throw error;
      await this.ensureIssuedEvent(existing);
      return Object.freeze({ credential: existing, created: false });
    } finally {
      await session.endSession();
    }
  }

  private async ensureIssuedEvent(
    credential: CourseCompletionCredential,
  ): Promise<void> {
    const existing = await this.history.findOne(
      { credentialId: credential.id, sequence: 1 },
      { projection: { _id: 1 } },
    );
    if (existing) return;
    try {
      await this.history.insertOne(
        toHistoryDocument(
          createIssuedCredentialEvent({
            id: new ObjectId().toHexString(),
            credentialId: credential.id,
            sequence: 1,
            at: credential.issuedAt,
          }),
        ),
      );
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) {
        throw error;
      }
    }
  }

  async applyStatusChange(input: {
    credential: CourseCompletionCredential;
    expectedRevision: number;
    event: CredentialHistoryEvent;
  }): Promise<CredentialMutationResult> {
    return this.applyMutation({
      ...input,
      expectedEventType: "status_changed",
    });
  }

  async applyCorrection(input: {
    credential: CourseCompletionCredential;
    expectedRevision: number;
    event: CredentialHistoryEvent;
  }): Promise<CredentialMutationResult> {
    return this.applyMutation({ ...input, expectedEventType: "corrected" });
  }

  private async applyMutation(input: {
    credential: CourseCompletionCredential;
    expectedRevision: number;
    event: CredentialHistoryEvent;
    expectedEventType: "status_changed" | "corrected";
  }): Promise<CredentialMutationResult> {
    const { credential, expectedRevision, event, expectedEventType } = input;
    if (
      !ObjectId.isValid(credential.id) ||
      credential.revision !== expectedRevision + 1 ||
      event.credentialId !== credential.id ||
      event.type !== expectedEventType ||
      event.sequence !== credential.revision + 1
    ) {
      return "conflict";
    }
    const credentialId = new ObjectId(credential.id);
    const apply = async (
      session: ClientSession,
    ): Promise<CredentialMutationResult> => {
      const updated = await this.collection.updateOne(
        {
          _id: credentialId,
          learnerUserId: credential.learnerUserId,
          revision: expectedRevision,
        },
        {
          $set: {
            status: credential.status,
            displayTitle: credential.displayTitle,
            revision: credential.revision,
            updatedAt: credential.updatedAt,
          },
        },
        { session },
      );
      if (updated.modifiedCount !== 1) return "conflict";
      await this.history.insertOne(toHistoryDocument(event), { session });
      return "applied";
    };
    if (this.session) return apply(this.session);
    const session = this.database.client.startSession();
    try {
      return await session.withTransaction(() => apply(session));
    } finally {
      await session.endSession();
    }
  }
}

function toCredentialDocument(
  credential: CourseCompletionCredential,
): CredentialDocument {
  if (!ObjectId.isValid(credential.id)) {
    throw new Error("Credential IDs must be valid MongoDB ObjectIds.");
  }
  return {
    _id: new ObjectId(credential.id),
    learnerUserId: credential.learnerUserId,
    sourceEnrolmentId: credential.completionSource.enrolmentId,
    category: credential.category,
    issuingAuthority: credential.issuingAuthority,
    status: credential.status,
    displayTitle: credential.displayTitle,
    completionSource: credential.completionSource,
    evidence: credential.evidence,
    issuedAt: credential.issuedAt,
    updatedAt: credential.updatedAt,
    revision: credential.revision,
  };
}

function toCredential(
  document: CredentialDocument,
): CourseCompletionCredential {
  if (
    !ObjectId.isValid(document._id) ||
    !document.learnerUserId.trim() ||
    document.category !== "vocaclin_course_completion" ||
    document.issuingAuthority !== "vocaclin" ||
    document.evidence !== courseCompletionEvidence ||
    !isCredentialStatus(document.status) ||
    !document.displayTitle.trim() ||
    !Number.isSafeInteger(document.revision) ||
    document.revision < 0 ||
    !(document.issuedAt instanceof Date) ||
    Number.isNaN(document.issuedAt.getTime()) ||
    !(document.updatedAt instanceof Date) ||
    Number.isNaN(document.updatedAt.getTime()) ||
    !document.completionSource ||
    !document.completionSource.enrolmentId?.trim() ||
    !document.completionSource.curriculumId?.trim() ||
    !document.completionSource.curriculumTitle?.trim() ||
    !Number.isSafeInteger(document.completionSource.curriculumVersion) ||
    document.completionSource.curriculumVersion < 1 ||
    document.sourceEnrolmentId !== document.completionSource.enrolmentId
  ) {
    throw new Error("Persisted credential state is invalid.");
  }
  return Object.freeze({
    id: document._id.toHexString(),
    learnerUserId: document.learnerUserId,
    category: "vocaclin_course_completion",
    issuingAuthority: "vocaclin",
    status: document.status,
    displayTitle: document.displayTitle,
    completionSource: Object.freeze({
      enrolmentId: document.completionSource.enrolmentId,
      curriculumId: document.completionSource.curriculumId,
      curriculumVersion: document.completionSource.curriculumVersion,
      curriculumTitle: document.completionSource.curriculumTitle,
    }),
    evidence: courseCompletionEvidence,
    issuedAt: document.issuedAt,
    updatedAt: document.updatedAt,
    revision: document.revision,
  });
}

function toHistoryDocument(
  event: CredentialHistoryEvent,
): CredentialHistoryDocument {
  if (!ObjectId.isValid(event.id)) {
    throw new Error("Credential history IDs must be valid MongoDB ObjectIds.");
  }
  return {
    _id: new ObjectId(event.id),
    credentialId: event.credentialId,
    sequence: event.sequence,
    type: event.type,
    actorKind: event.actorKind,
    actorUserId: event.actorUserId,
    reason: event.reason,
    fromStatus: event.fromStatus,
    toStatus: event.toStatus,
    previousDisplayTitle: event.previousDisplayTitle,
    newDisplayTitle: event.newDisplayTitle,
    at: event.at,
  };
}

function toHistoryEvent(
  document: CredentialHistoryDocument,
): CredentialHistoryEvent {
  if (
    !ObjectId.isValid(document._id) ||
    !document.credentialId.trim() ||
    !Number.isSafeInteger(document.sequence) ||
    document.sequence < 1 ||
    !(credentialHistoryEventTypes as readonly string[]).includes(
      document.type,
    ) ||
    !(credentialActorKinds as readonly string[]).includes(document.actorKind) ||
    !(document.at instanceof Date) ||
    Number.isNaN(document.at.getTime())
  ) {
    throw new Error("Persisted credential history state is invalid.");
  }
  return Object.freeze({
    id: document._id.toHexString(),
    credentialId: document.credentialId,
    sequence: document.sequence,
    type: document.type,
    actorKind: document.actorKind,
    actorUserId: document.actorUserId,
    reason: document.reason,
    fromStatus: document.fromStatus,
    toStatus: document.toStatus,
    previousDisplayTitle: document.previousDisplayTitle,
    newDisplayTitle: document.newDisplayTitle,
    at: document.at,
  });
}

function isCredentialStatus(value: string): value is CredentialStatus {
  return (credentialStatuses as readonly string[]).includes(value);
}
