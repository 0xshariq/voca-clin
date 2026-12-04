import "server-only";

import { type Db, ObjectId } from "mongodb";
import type { OrganizationRegistrationRepository } from "../../../ports/organization-registration-repository";
import { organizationMembershipsCollectionName } from "./membership-mongo-repository";
import { organizationsCollectionName } from "./organization-mongo-repository";

export class OrganizationRegistrationMongoRepository
  implements OrganizationRegistrationRepository
{
  constructor(private readonly database: Db) {}

  async register(
    input: Parameters<OrganizationRegistrationRepository["register"]>[0],
  ): Promise<void> {
    const session = this.database.client.startSession();
    try {
      await session.withTransaction(async () => {
        await this.database.collection(organizationsCollectionName).insertOne(
          {
            _id: new ObjectId(input.organization.id),
            name: input.organization.name,
            legalName: input.organization.legalName,
            status: input.organization.status,
            verifiedAt: null,
            createdByUserId: input.organization.createdByUserId,
            createdAt: input.organization.createdAt,
            updatedAt: input.organization.updatedAt,
          },
          { session },
        );
        await this.database
          .collection(organizationMembershipsCollectionName)
          .insertOne(
            {
              _id: new ObjectId(input.ownerMembership.id),
              organizationId: input.ownerMembership.organizationId,
              userId: input.ownerMembership.userId,
              roles: [...input.ownerMembership.roles],
              status: input.ownerMembership.status,
              joinedAt: input.ownerMembership.joinedAt,
              removedAt: input.ownerMembership.removedAt,
              createdAt: input.ownerMembership.createdAt,
              updatedAt: input.ownerMembership.updatedAt,
            },
            { session },
          );
      });
    } finally {
      await session.endSession();
    }
  }
}
