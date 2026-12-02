import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import {
  type ConsentRecord,
  createConsentRecord,
} from "../../../domain/consent/consent-record";
import type { ConsentRepository } from "../../../ports/consent-repository";
import { withConsentWritePermit } from "./consent-write-gate";

export const consentRecordsCollectionName = "learner_consent_records";
export const consentSequenceCountersCollectionName =
  "learner_consent_sequence_counters";

type ConsentDocument = Document &
  Omit<ConsentRecord, "id"> & { _id: ObjectId; sequence: number };
type ConsentSequenceCounter = { _id: string; sequence: number };

export function consentSequenceCounterId(input: {
  userId: string;
  purposeId: string;
  dataCategoryId: string;
}): string {
  return JSON.stringify([input.userId, input.purposeId, input.dataCategoryId]);
}

export class ConsentMongoRepository implements ConsentRepository {
  private readonly database: Db;
  private readonly collection: Collection<ConsentDocument>;
  private readonly sequenceCounters: Collection<ConsentSequenceCounter>;

  constructor(database: Db) {
    this.database = database;
    this.collection = database.collection<ConsentDocument>(
      consentRecordsCollectionName,
    );
    this.sequenceCounters = database.collection<ConsentSequenceCounter>(
      consentSequenceCountersCollectionName,
    );
  }

  async append(record: Omit<ConsentRecord, "id">): Promise<ConsentRecord> {
    const document = createConsentRecord({
      ...record,
      id: new ObjectId().toHexString(),
    });

    return withConsentWritePermit(this.database, async () => {
      const counter = await this.sequenceCounters.findOneAndUpdate(
        {
          _id: consentSequenceCounterId({
            userId: document.userId,
            purposeId: document.purposeId,
            dataCategoryId: document.dataCategoryId,
          }),
        },
        { $inc: { sequence: 1 } },
        { upsert: true, returnDocument: "after" },
      );
      if (!counter) {
        throw new Error("The consent decision order could not be allocated.");
      }

      await this.collection.insertOne({
        _id: new ObjectId(document.id),
        userId: document.userId,
        purposeId: document.purposeId,
        dataCategoryId: document.dataCategoryId,
        decision: document.decision,
        noticeVersion: document.noticeVersion,
        recordedAt: document.recordedAt,
        sequence: counter.sequence,
      });
      return document;
    });
  }

  async getHistoryForUser(userId: string): Promise<readonly ConsentRecord[]> {
    const documents = await this.collection
      .find({ userId })
      .sort({
        recordedAt: -1,
        purposeId: 1,
        dataCategoryId: 1,
        sequence: -1,
      })
      .toArray();
    return documents.map(toConsentRecord);
  }

  async getLatestForPurpose(
    userId: string,
    purposeId: string,
    dataCategoryId: string,
  ): Promise<ConsentRecord | null> {
    const document = await this.collection.findOne(
      { userId, purposeId, dataCategoryId },
      { sort: { sequence: -1 } },
    );
    return document ? toConsentRecord(document) : null;
  }
}

function toConsentRecord(document: ConsentDocument): ConsentRecord {
  return createConsentRecord({
    id: document._id.toHexString(),
    userId: document.userId,
    purposeId: document.purposeId,
    dataCategoryId: document.dataCategoryId,
    decision: document.decision,
    noticeVersion: document.noticeVersion,
    recordedAt: document.recordedAt,
  });
}
