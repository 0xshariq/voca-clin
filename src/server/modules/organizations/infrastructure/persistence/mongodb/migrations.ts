import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { organizationInvitationsCollectionName } from "./invitation-mongo-repository";
import { organizationMembershipsCollectionName } from "./membership-mongo-repository";
import { organizationsCollectionName } from "./organization-mongo-repository";

export const organizationMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-03-organizations-001",
    description:
      "Add organization, membership, and single-use invitation indexes",
    async up(database) {
      await database
        .collection(organizationsCollectionName)
        .createIndex(
          { createdByUserId: 1, status: 1, createdAt: -1 },
          { name: "organizations_by_creator" },
        );
      await database
        .collection(organizationMembershipsCollectionName)
        .createIndex(
          { organizationId: 1, userId: 1 },
          { unique: true, name: "unique_organization_membership" },
        );
      await database
        .collection(organizationMembershipsCollectionName)
        .createIndex(
          { organizationId: 1, status: 1, joinedAt: 1 },
          { name: "active_members_by_organization" },
        );
      await database
        .collection(organizationInvitationsCollectionName)
        .createIndex(
          { tokenDigest: 1 },
          { unique: true, name: "unique_invitation_token_digest" },
        );
      await database
        .collection(organizationInvitationsCollectionName)
        .createIndex(
          { organizationId: 1, status: 1, expiresAt: 1 },
          { name: "invitations_by_organization_status_expiry" },
        );
    },
  },
];
