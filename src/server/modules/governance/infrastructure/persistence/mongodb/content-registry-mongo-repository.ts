import "server-only";

import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  ObjectId,
} from "mongodb";
import {
  type ContentRecord,
  type ContentReference,
  createContentRecord,
} from "../../../domain/content-record/content-record";
import type { ContentRegistryRepository } from "../../../ports/content-registry-repository";

export const contentRegistryCollectionName = "governance_content_registry";

type ContentRecordDocument = Document & {
  _id: ObjectId;
  contentType: string;
  reviewDomain?: ContentRecord["reviewDomain"];
  owner: ContentRecord["owner"];
  source: ContentRecord["source"];
  currentVersion: ContentRecord["currentVersion"];
  activeReviewId?: string | null;
  status: ContentRecord["status"];
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

export class ContentRegistryMongoRepository
  implements ContentRegistryRepository
{
  private readonly collection: Collection<ContentRecordDocument>;

  constructor(
    database: Db,
    private readonly session?: ClientSession,
  ) {
    this.collection = database.collection(contentRegistryCollectionName);
  }

  async create(record: ContentRecord): Promise<void> {
    await this.collection.insertOne(
      {
        _id: toObjectId(record.id),
        contentType: record.contentType,
        reviewDomain: record.reviewDomain,
        owner: record.owner,
        source: record.source,
        currentVersion: record.currentVersion,
        activeReviewId: record.activeReviewId,
        status: record.status,
        createdByUserId: record.createdByUserId,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      },
      { session: this.session },
    );
  }

  async findById(id: string): Promise<ContentRecord | null> {
    if (!ObjectId.isValid(id)) return null;
    const document = await this.collection.findOne(
      { _id: new ObjectId(id) },
      { session: this.session },
    );
    return document ? toContentRecord(document) : null;
  }

  /** Bounded governance listing used by the Platform Operations workspace. */
  async listRecent(limit = 100): Promise<readonly ContentRecord[]> {
    const documents = await this.collection
      .find({}, { session: this.session })
      .sort({ updatedAt: -1 })
      .limit(Math.max(1, Math.min(200, limit)))
      .toArray();
    return documents.map(toContentRecord);
  }

  async updateStatus(input: {
    id: string;
    expectedStatus: ContentRecord["status"];
    expectedVersion: ContentRecord["currentVersion"];
    record: ContentRecord;
  }): Promise<boolean> {
    if (!ObjectId.isValid(input.id)) return false;
    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(input.id),
        status: input.expectedStatus,
        currentVersion: input.expectedVersion,
      },
      {
        $set: {
          status: input.record.status,
          activeReviewId: input.record.activeReviewId,
          updatedAt: input.record.updatedAt,
        },
      },
      { session: this.session },
    );
    return result.modifiedCount === 1;
  }

  async updateCurrentVersion(input: {
    id: string;
    expectedStatus: ContentRecord["status"];
    expectedVersion: ContentReference | null;
    version: ContentReference;
    updatedAt: Date;
  }): Promise<boolean> {
    if (!ObjectId.isValid(input.id)) return false;
    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(input.id),
        status: input.expectedStatus,
        currentVersion: input.expectedVersion,
      },
      {
        $set: {
          currentVersion: input.version,
          status: "draft",
          activeReviewId: null,
          updatedAt: input.updatedAt,
        },
      },
      { session: this.session },
    );
    return result.modifiedCount === 1;
  }
}

function toObjectId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw new Error("Content record IDs must be valid MongoDB ObjectIds.");
  }
  return new ObjectId(id);
}

function toContentRecord(document: ContentRecordDocument): ContentRecord {
  const record = createContentRecord({
    id: document._id.toHexString(),
    contentType: document.contentType,
    reviewDomain: document.reviewDomain,
    owner: document.owner,
    source: document.source,
    currentVersion: document.currentVersion,
    createdByUserId: document.createdByUserId,
    createdAt: document.createdAt,
  });
  return Object.freeze({
    ...record,
    status: document.status,
    activeReviewId: document.activeReviewId ?? null,
    updatedAt: document.updatedAt,
  });
}
