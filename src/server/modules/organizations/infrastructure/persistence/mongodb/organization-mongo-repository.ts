import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import {
  createOrganization,
  type Organization,
} from "../../../domain/organization/organization";

export const organizationsCollectionName = "organizations";

type OrganizationDocument = Document & {
  _id: ObjectId;
  name: string;
  legalName: string | null;
  status: Organization["status"];
  verifiedAt: null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

export async function applyOrganizationSuspension(
  db: Db,
  session: import("mongodb").ClientSession,
  id: string,
  suspend: boolean,
  at: Date,
) {
  const result = await db.collection(organizationsCollectionName).updateOne(
    { _id: new ObjectId(id), status: suspend ? "active" : "suspended" },
    {
      $set: { status: suspend ? "suspended" : "active", updatedAt: at },
      $inc: { membershipRevision: 1 },
    },
    { session },
  );
  if (!result.modifiedCount) throw new Error("Institution state changed.");
}

export class OrganizationMongoRepository {
  private readonly collection: Collection<OrganizationDocument>;

  constructor(database: Db) {
    this.collection = database.collection<OrganizationDocument>(
      organizationsCollectionName,
    );
  }

  async create(input: Organization): Promise<Organization> {
    const document: OrganizationDocument = {
      _id: new ObjectId(input.id),
      name: input.name,
      legalName: input.legalName,
      status: input.status,
      verifiedAt: null,
      createdByUserId: input.createdByUserId,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    };
    await this.collection.insertOne(document);
    return toOrganization(document);
  }

  async findByIdForTenant(
    input: Readonly<{ organizationId: string }>,
  ): Promise<Organization | null> {
    if (!ObjectId.isValid(input.organizationId)) return null;
    const document = await this.collection.findOne({
      _id: new ObjectId(input.organizationId),
    });
    return document ? toOrganization(document) : null;
  }

  async listCreatedBy(
    input: Readonly<{ userId: string }>,
  ): Promise<readonly Organization[]> {
    const documents = await this.collection
      .find({ createdByUserId: input.userId, status: { $ne: "closed" } })
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(toOrganization);
  }

  /** Bounded platform administration listing used by Platform Operations. */
  async listAll(limit = 100): Promise<readonly Organization[]> {
    const documents = await this.collection
      .find({})
      .sort({ createdAt: -1 })
      .limit(Math.max(1, Math.min(200, limit)))
      .toArray();
    return documents.map(toOrganization);
  }
}

function toOrganization(document: OrganizationDocument): Organization {
  return createOrganization({
    id: document._id.toHexString(),
    name: document.name,
    legalName: document.legalName,
    status: document.status,
    createdByUserId: document.createdByUserId,
    createdAt: document.createdAt,
  });
}
