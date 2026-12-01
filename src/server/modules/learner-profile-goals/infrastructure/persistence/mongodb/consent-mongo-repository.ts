import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import {
  type ConsentRecord,
  createConsentRecord,
} from "../../../domain/consent/consent-record";
import type { ConsentRepository } from "../../../ports/consent-repository";

export const consentRecordsCollectionName = "learner_consent_records";

type ConsentDocument = Document & Omit<ConsentRecord, "id"> & { _id: ObjectId };

export class ConsentMongoRepository implements ConsentRepository {
  private readonly collection: Collection<ConsentDocument>;

  constructor(database: Db) {
    this.collection = database.collection<ConsentDocument>(
      consentRecordsCollectionName,
    );
  }

  async append(record: Omit<ConsentRecord, "id">): Promise<ConsentRecord> {
    const document = createConsentRecord({
      ...record,
      id: new ObjectId().toHexString(),
    });
    await this.collection.insertOne({
      _id: new ObjectId(document.id),
      userId: document.userId,
      purposeId: document.purposeId,
      dataCategoryId: document.dataCategoryId,
      decision: document.decision,
      noticeVersion: document.noticeVersion,
      recordedAt: document.recordedAt,
    });
    return document;
  }

  async getHistoryForUser(userId: string): Promise<readonly ConsentRecord[]> {
    const documents = await this.collection
      .find({ userId })
      .sort({ recordedAt: -1, _id: -1 })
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
      { sort: { recordedAt: -1, _id: -1 } },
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
