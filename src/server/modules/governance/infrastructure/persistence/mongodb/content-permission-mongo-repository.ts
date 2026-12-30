import "server-only";

import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  ObjectId,
} from "mongodb";
import {
  type ContentRights,
  createContentRights,
  revokeContentRights,
} from "../../../domain/ownership-rights/content-rights";
import type { ContentRightsRepository } from "../../../ports/content-rights-repository";

export const contentPermissionsCollectionName =
  "governance_content_permissions";

type ContentRightsDocument = Document & {
  _id: ObjectId;
  qualification?: ContentRights["qualification"];
  contentId: string;
  version: ContentRights["version"];
  permittedUse: string;
  permissionEvidenceReference: string;
  licence?: ContentRights["licence"];
  recordedByUserId: string;
  status: ContentRights["status"];
  recordedAt: Date;
  expiresAt?: Date | null;
  revokedAt: Date | null;
};

export class ContentPermissionMongoRepository
  implements ContentRightsRepository
{
  private readonly collection: Collection<ContentRightsDocument>;

  constructor(
    database: Db,
    private readonly session?: ClientSession,
  ) {
    this.collection = database.collection(contentPermissionsCollectionName);
  }

  async create(rights: ContentRights): Promise<void> {
    await this.collection.insertOne(
      {
        _id: toObjectId(rights.id),
        contentId: rights.contentId,
        version: rights.version,
        permittedUse: rights.permittedUse,
        permissionEvidenceReference: rights.permissionEvidenceReference,
        licence: rights.licence,
        qualification: rights.qualification,
        recordedByUserId: rights.recordedByUserId,
        status: rights.status,
        recordedAt: rights.recordedAt,
        expiresAt: rights.expiresAt,
        revokedAt: rights.revokedAt,
      },
      { session: this.session },
    );
  }

  async findById(id: string): Promise<ContentRights | null> {
    if (!ObjectId.isValid(id)) return null;
    const document = await this.collection.findOne(
      { _id: new ObjectId(id) },
      { session: this.session },
    );
    return document ? toContentRights(document) : null;
  }

  async listForContentVersion(
    contentId: string,
    version: ContentRights["version"],
  ): Promise<readonly ContentRights[]> {
    const documents = await this.collection
      .find(
        {
          contentId,
          "version.module": version.module,
          "version.contentId": version.contentId,
          "version.versionId": version.versionId,
        },
        { session: this.session },
      )
      .sort({ recordedAt: -1, _id: -1 })
      .toArray();
    return documents.map(toContentRights);
  }

  async revoke(
    rights: ContentRights,
    expectedStatus: "recorded",
  ): Promise<boolean> {
    if (!ObjectId.isValid(rights.id) || !rights.revokedAt) return false;
    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(rights.id),
        status: expectedStatus,
      },
      {
        $set: {
          status: rights.status,
          revokedAt: rights.revokedAt,
        },
      },
      { session: this.session },
    );
    return result.modifiedCount === 1;
  }
}

function toObjectId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw new Error("Content rights IDs must be valid MongoDB ObjectIds.");
  }
  return new ObjectId(id);
}

function toContentRights(document: ContentRightsDocument): ContentRights {
  const rights = {
    ...createContentRights({
      id: document._id.toHexString(),
      contentId: document.contentId,
      version: document.version,
      permittedUse: document.permittedUse,
      permissionEvidenceReference: document.permissionEvidenceReference,
      licence: document.licence,
      recordedByUserId: document.recordedByUserId,
      recordedAt: document.recordedAt,
      expiresAt: document.expiresAt,
    }),
    qualification: document.qualification,
  };
  return document.status === "revoked"
    ? revokeContentRights(rights, document.revokedAt ?? new Date(Number.NaN))
    : rights;
}
