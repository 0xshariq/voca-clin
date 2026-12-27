import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { organizationAssignmentsCollectionName } from "./assignment-mongo-repository";
import { cohortMembershipsCollectionName } from "./cohort-membership-mongo-repository";
import { organizationCohortsCollectionName } from "./cohort-mongo-repository";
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
  {
    version: "2026-12-04-organizations-002",
    description:
      "Add tenant-scoped cohort, cohort membership, and assignment indexes",
    async up(database) {
      await database
        .collection(organizationCohortsCollectionName)
        .createIndex(
          { organizationId: 1, name: 1 },
          { unique: true, name: "unique_cohort_name_per_organization" },
        );
      await database
        .collection(cohortMembershipsCollectionName)
        .createIndex(
          { organizationId: 1, cohortId: 1, userId: 1 },
          { unique: true, name: "unique_cohort_membership" },
        );
      await database
        .collection(cohortMembershipsCollectionName)
        .createIndex(
          { organizationId: 1, userId: 1, removedAt: 1 },
          { name: "cohort_memberships_by_user" },
        );
      await database
        .collection(organizationAssignmentsCollectionName)
        .createIndex(
          { organizationId: 1, status: 1, createdAt: -1 },
          { name: "assignments_by_organization_status" },
        );
    },
  },
  {
    version: "2026-12-04-organizations-003",
    description: "Optimize tenant assignment history ordering",
    async up(database) {
      const assignments = database.collection(
        organizationAssignmentsCollectionName,
      );
      await assignments.dropIndex("assignments_by_organization_status");
      await assignments.createIndex(
        { organizationId: 1, createdAt: -1, _id: -1 },
        { name: "assignments_by_organization_created" },
      );
    },
  },
  {
    version: "2026-12-27-organizations-004",
    description:
      "Normalize assignment lifecycle records and index tenant assignment delivery lookups",
    async up(database) {
      const assignments = database.collection(
        organizationAssignmentsCollectionName,
      );
      // Phase 13 replaces the legacy active status with draft/published/cancelled.
      await assignments.updateMany(
        { status: "active" },
        { $set: { status: "published" } },
      );
      await assignments.updateMany(
        { title: { $exists: false } },
        {
          $set: {
            title: "",
            description: "",
            availableFrom: null,
            dueAt: null,
            attemptLimit: null,
            revision: 0,
            publishedAt: null,
            cancelledAt: null,
          },
        },
      );
      await assignments.updateMany(
        { revision: { $exists: false } },
        { $set: { revision: 0 } },
      );
      await assignments.createIndex(
        {
          organizationId: 1,
          status: 1,
          "resource.module": 1,
          "resource.resourceId": 1,
          "resource.versionId": 1,
        },
        { name: "assignments_by_resource" },
      );
      await assignments.createIndex(
        { organizationId: 1, cohortIds: 1, status: 1 },
        { name: "assignments_by_cohort_status" },
      );
    },
  },
];
