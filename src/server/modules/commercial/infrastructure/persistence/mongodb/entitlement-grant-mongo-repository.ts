import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import type {
  EntitlementGrant,
  GrantSource,
} from "../../../domain/entitlement-grant/entitlement-grant";

export const entitlementGrantsCollectionName = "entitlement_grants";

type EntitlementGrantDocument = Document & {
  _id: ObjectId | string;
  subjectUserId: string;
  approvalRequestId?: string;
  source: GrantSource;
  capabilities: string[];
  startsAt: Date;
  endsAt: Date | null;
  revokedAt: Date | null;
};

export class EntitlementGrantMongoRepository {
  private readonly collection: Collection<EntitlementGrantDocument>;

  constructor(database: Db) {
    this.collection = database.collection<EntitlementGrantDocument>(
      entitlementGrantsCollectionName,
    );
  }

  async create(grant: EntitlementGrant): Promise<void> {
    await this.collection.insertOne({
      _id: grant.id,
      subjectUserId: grant.subjectUserId,
      source: grant.source,
      capabilities: [...grant.capabilities],
      startsAt: grant.startsAt,
      endsAt: grant.endsAt,
      revokedAt: grant.revokedAt,
    });
  }

  async findCurrentForUser(
    input: Readonly<{ userId: string; at: Date; approvalRequestId?: string }>,
  ): Promise<readonly EntitlementGrant[]> {
    const documents = await this.collection
      .find({
        subjectUserId: input.userId,
        ...(input.approvalRequestId
          ? { approvalRequestId: input.approvalRequestId }
          : {}),
        startsAt: { $lte: input.at },
        revokedAt: null,
        $or: [{ endsAt: null }, { endsAt: { $gt: input.at } }],
      })
      .toArray();
    return documents.map((document) => ({
      id:
        typeof document._id === "string"
          ? document._id
          : document._id.toHexString(),
      subjectUserId: document.subjectUserId,
      source: document.source,
      capabilities: Object.freeze([...document.capabilities]),
      startsAt: document.startsAt,
      endsAt: document.endsAt,
      revokedAt: document.revokedAt,
    }));
  }

  async grantHistory(
    userId: string,
    capability: string,
  ): Promise<EntitlementGrant[]> {
    const records = await this.collection
      .find({
        subjectUserId: userId,
        capabilities: capability,
        "source.kind": "personal",
        "source.userId": userId,
      })
      .toArray();
    return records.map(({ _id, ...record }) => ({
      ...record,
      id: String(_id),
    }));
  }
  async revoke(
    input: Readonly<{ grantId: string; subjectUserId: string; at: Date }>,
  ): Promise<boolean> {
    if (!input.grantId.trim()) return false;
    const ids: (string | ObjectId)[] = [input.grantId];
    if (ObjectId.isValid(input.grantId)) ids.push(new ObjectId(input.grantId));
    const result = await this.collection.updateOne(
      {
        _id: { $in: ids },
        subjectUserId: input.subjectUserId,
        revokedAt: null,
      },
      { $set: { revokedAt: input.at } },
    );
    return result.modifiedCount === 1;
  }
}
