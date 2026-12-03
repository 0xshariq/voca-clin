import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import type {
  EntitlementGrant,
  GrantSource,
} from "../../../domain/entitlement-grant/entitlement-grant";

export const entitlementGrantsCollectionName = "entitlement_grants";

type EntitlementGrantDocument = Document & {
  _id: ObjectId;
  subjectUserId: string;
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
      _id: new ObjectId(grant.id),
      subjectUserId: grant.subjectUserId,
      source: grant.source,
      capabilities: [...grant.capabilities],
      startsAt: grant.startsAt,
      endsAt: grant.endsAt,
      revokedAt: grant.revokedAt,
    });
  }

  async findCurrentForUser(
    input: Readonly<{ userId: string; at: Date }>,
  ): Promise<readonly EntitlementGrant[]> {
    const documents = await this.collection
      .find({
        subjectUserId: input.userId,
        startsAt: { $lte: input.at },
        revokedAt: null,
        $or: [{ endsAt: null }, { endsAt: { $gt: input.at } }],
      })
      .toArray();
    return documents.map((document) => ({
      id: document._id.toHexString(),
      subjectUserId: document.subjectUserId,
      source: document.source,
      capabilities: Object.freeze([...document.capabilities]),
      startsAt: document.startsAt,
      endsAt: document.endsAt,
      revokedAt: document.revokedAt,
    }));
  }

  async revoke(
    input: Readonly<{ grantId: string; subjectUserId: string; at: Date }>,
  ): Promise<boolean> {
    if (!ObjectId.isValid(input.grantId)) return false;
    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(input.grantId),
        subjectUserId: input.subjectUserId,
        revokedAt: null,
      },
      { $set: { revokedAt: input.at } },
    );
    return result.modifiedCount === 1;
  }
}
