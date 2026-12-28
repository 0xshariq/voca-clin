import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { approvalRequestsCollection } from "./approval-mongo-repository";
import {
  changeRequestsCollection,
  incidentsCollection,
  platformSettingsCollection,
  proceduresCollection,
  releasesCollection,
  workItemsCollection,
} from "./operations-mongo-repository";
import {
  emergencyAccessGrantsCollection,
  privilegedAccessGrantsCollection,
} from "./privileged-access-mongo-repository";
import {
  staffAccessReviewsCollection,
  staffGrantsCollection,
  staffInvitationsCollection,
  staffMembersCollection,
  staffRestrictionsCollection,
} from "./staff-mongo-repository";

export const platformOperationsMigrations: readonly MongoMigration[] = [
  {
    version: "2026-11-29-platform-operations-001",
    description: "Add unique staff membership and permission lookup indexes",
    async up(database) {
      await database
        .collection(staffMembersCollection)
        .createIndex(
          { userId: 1 },
          { unique: true, name: "unique_staff_internal_user" },
        );
      await database
        .collection(staffGrantsCollection)
        .createIndex(
          { userId: 1, code: 1, scope: 1 },
          { name: "staff_grant_lookup" },
        );
      await database
        .collection(staffRestrictionsCollection)
        .createIndex(
          { userId: 1, code: 1, scope: 1 },
          { name: "staff_restriction_lookup" },
        );
    },
  },
  {
    version: "2026-12-28-platform-operations-002",
    description:
      "Add Phase 14A staff governance, approval, privileged access and operations indexes",
    async up(database) {
      await database
        .collection(staffInvitationsCollection)
        .createIndex(
          { tokenHash: 1 },
          { unique: true, name: "unique_staff_invitation_token" },
        );
      await database
        .collection(staffInvitationsCollection)
        .createIndex(
          { intendedEmail: 1, status: 1 },
          { name: "staff_invitation_email_status" },
        );
      await database
        .collection(staffAccessReviewsCollection)
        .createIndex({ openedAt: -1 }, { name: "staff_access_review_recent" });
      await database
        .collection(staffGrantsCollection)
        .createIndex(
          { userId: 1, revokedAt: 1, expiresAt: 1 },
          { name: "staff_grant_active_lookup" },
        );
      await database
        .collection(staffRestrictionsCollection)
        .createIndex(
          { userId: 1, liftedAt: 1 },
          { name: "staff_restriction_active_lookup" },
        );

      await database
        .collection(approvalRequestsCollection)
        .createIndex(
          { status: 1, createdAt: -1 },
          { name: "approval_request_status_recent" },
        );
      await database
        .collection(approvalRequestsCollection)
        .createIndex(
          { targetType: 1, targetId: 1 },
          { name: "approval_request_target" },
        );

      await database
        .collection(privilegedAccessGrantsCollection)
        .createIndex(
          { recipientUserId: 1, status: 1 },
          { name: "privileged_access_recipient_status" },
        );
      await database
        .collection(privilegedAccessGrantsCollection)
        .createIndex({ expiresAt: 1 }, { name: "privileged_access_expiry" });
      await database
        .collection(emergencyAccessGrantsCollection)
        .createIndex({ grantedAt: -1 }, { name: "emergency_access_recent" });
      await database
        .collection(emergencyAccessGrantsCollection)
        .createIndex(
          { "retrospectiveReview.status": 1, "retrospectiveReview.dueAt": 1 },
          { name: "emergency_access_review_due" },
        );

      await database.collection(workItemsCollection).createIndex(
        { sourceEventKey: 1 },
        {
          unique: true,
          name: "unique_work_item_source_event",
          partialFilterExpression: { sourceEventKey: { $type: "string" } },
        },
      );
      await database
        .collection(workItemsCollection)
        .createIndex(
          { queue: 1, status: 1, priority: 1 },
          { name: "work_item_queue_status" },
        );
      await database
        .collection(incidentsCollection)
        .createIndex(
          { status: 1, severity: 1 },
          { name: "platform_incident_status_severity" },
        );
      await database
        .collection(changeRequestsCollection)
        .createIndex({ status: 1 }, { name: "change_request_status" });
      await database
        .collection(releasesCollection)
        .createIndex({ version: 1 }, { name: "release_version_lookup" });
      await database
        .collection(proceduresCollection)
        .createIndex(
          { status: 1, createdAt: -1 },
          { name: "procedure_status_recent" },
        );
      await database
        .collection(platformSettingsCollection)
        .createIndex(
          { key: 1, appliedAt: -1 },
          { name: "platform_setting_history" },
        );
    },
  },
];
