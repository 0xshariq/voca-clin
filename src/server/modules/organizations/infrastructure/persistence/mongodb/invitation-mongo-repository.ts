import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import {
  createOrganizationInvitation,
  OrganizationCapacityError,
  type OrganizationInvitation,
} from "../../../domain/invitation/organization-invitation";
import type { OrganizationRole } from "../../../domain/membership/organization-role";
import { organizationsCollectionName } from "./organization-mongo-repository";

export const organizationInvitationsCollectionName =
  noticeSources.institutionInvitation;

type InvitationDocument = Document & {
  _id: ObjectId;
  organizationId: string;
  intendedUserId?: string;
  adultPolicy?: string;
  email: string;
  roles: OrganizationRole[];
  tokenDigest: string;
  status: OrganizationInvitation["status"];
  expiresAt: Date;
  acceptedByUserId: string | null;
  acceptedAt: Date | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

export class InvitationMongoRepository {
  private readonly collection: Collection<InvitationDocument>;

  constructor(private readonly database: Db) {
    this.collection = database.collection<InvitationDocument>(
      organizationInvitationsCollectionName,
    );
  }

  async create(input: OrganizationInvitation): Promise<OrganizationInvitation> {
    const document: InvitationDocument = {
      _id: new ObjectId(input.id),
      organizationId: input.organizationId,
      intendedUserId: input.intendedUserId,
      adultPolicy: input.adultPolicy,
      email: input.email,
      roles: [...input.roles],
      tokenDigest: input.tokenDigest,
      status: input.status,
      expiresAt: input.expiresAt,
      acceptedByUserId: input.acceptedByUserId,
      acceptedAt: input.acceptedAt,
      createdByUserId: input.createdByUserId,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    };
    await this.database.client.withSession((session) =>
      session.withTransaction(async () => {
        const guard = await this.database
          .collection(organizationsCollectionName)
          .updateOne(
            { _id: new ObjectId(input.organizationId), status: "active" },
            { $inc: { membershipRevision: 1 } },
            { session },
          );
        if (!guard.matchedCount) throw new Error("Organization unavailable");
        const pending = await this.collection.countDocuments(
          {
            organizationId: input.organizationId,
            status: "pending",
            expiresAt: { $gt: new Date() },
          },
          { session },
        );
        const policy = await this.database
          .collection(organizationsCollectionName)
          .findOne(
            { _id: new ObjectId(input.organizationId) },
            { session, projection: { maximumInvitations: 1 } },
          );
        if (pending >= (policy?.maximumInvitations ?? 25))
          throw new OrganizationCapacityError();
        await this.collection.insertOne(
          {
            ...document,
            ...(input.intendedUserId
              ? { notice: pendingNotice(input.updatedAt.getTime()) }
              : {}),
          },
          { session },
        );
      }),
    );
    return toInvitation(document);
  }

  async findByDigest(
    input: Readonly<{ tokenDigest: string }>,
  ): Promise<OrganizationInvitation | null> {
    const document = await this.collection.findOne({
      tokenDigest: input.tokenDigest,
    });
    return document ? toInvitation(document) : null;
  }

  async findById(id: string) {
    if (!ObjectId.isValid(id)) return null;
    const document = await this.collection.findOne({ _id: new ObjectId(id) });
    return document ? toInvitation(document) : null;
  }

  async findForOrganization(
    input: Readonly<{ organizationId: string; invitationId: string }>,
  ): Promise<OrganizationInvitation | null> {
    if (!ObjectId.isValid(input.invitationId)) return null;
    const document = await this.collection.findOne({
      _id: new ObjectId(input.invitationId),
      organizationId: input.organizationId,
    });
    return document ? toInvitation(document) : null;
  }

  async listOutstanding(
    input: Readonly<{ organizationId: string }>,
  ): Promise<readonly OrganizationInvitation[]> {
    const documents = await this.collection
      .find({
        organizationId: input.organizationId,
        status: { $in: ["pending", "revoked"] },
      })
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(toInvitation);
  }

  async updateResent(
    input: Readonly<{
      invitation: OrganizationInvitation;
      expectedStatus: OrganizationInvitation["status"];
    }>,
  ): Promise<boolean> {
    const invitation = input.invitation;
    if (!ObjectId.isValid(invitation.id)) return false;
    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(invitation.id),
        organizationId: invitation.organizationId,
        status: input.expectedStatus,
      },
      {
        $set: {
          tokenDigest: invitation.tokenDigest,
          status: "pending",
          ...(invitation.intendedUserId
            ? { notice: pendingNotice(invitation.updatedAt.getTime()) }
            : {}),
          expiresAt: invitation.expiresAt,
          updatedAt: invitation.updatedAt,
        },
      },
    );
    return result.modifiedCount === 1;
  }

  async revoke(
    input: Readonly<{ organizationId: string; invitationId: string; at: Date }>,
  ): Promise<boolean> {
    if (!ObjectId.isValid(input.invitationId)) return false;
    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(input.invitationId),
        organizationId: input.organizationId,
        status: "pending",
      },
      { $set: { status: "revoked", updatedAt: input.at } },
    );
    return result.modifiedCount === 1;
  }
}

function toInvitation(document: InvitationDocument): OrganizationInvitation {
  const invitation = createOrganizationInvitation({
    id: document._id.toHexString(),
    organizationId: document.organizationId,
    intendedUserId: document.intendedUserId,
    adultPolicy: document.adultPolicy,
    email: document.email,
    roles: document.roles,
    tokenDigest: document.tokenDigest,
    createdByUserId: document.createdByUserId,
    createdAt: document.createdAt,
  });
  return Object.freeze({
    ...invitation,
    status: document.status,
    expiresAt: document.expiresAt,
    acceptedByUserId: document.acceptedByUserId,
    acceptedAt: document.acceptedAt,
    updatedAt: document.updatedAt,
  });
}
