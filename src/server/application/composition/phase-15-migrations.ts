import "server-only";
import type { MongoMigration } from "../../infrastructure/persistence/mongodb/migration";
import { noticeSources } from "../../infrastructure/persistence/mongodb/notice-delivery";
import { phase14bMigrations } from "./phase-14b-migrations";

export const phase15Migrations: MongoMigration[] = [
  ...phase14bMigrations,
  {
    version: "2026-12-30-recovery-001",
    description:
      "Recovery inspection, approved evidence backfills and operational signals",
    async up(db) {
      await db
        .collection("vc_closure_reconciliation")
        .createIndex({ state: 1, createdAt: 1 });
      await db
        .collection("vc_recovery_receipts")
        .createIndex({ verifiedBy: 1, at: 1 });
      await db
        .collection("vc_evidence_backfills")
        .createIndex({ state: 1, approvedAt: 1 });
      await db.collection("activity_attempts").createIndex({
        activityId: 1,
        publishedVersionId: 1,
        status: 1,
        _id: 1,
      });
      await db
        .collection("vc_service_samples")
        .createIndex({ at: 1 }, { expireAfterSeconds: 86400 });
      await db
        .collection("vc_profile_holds")
        .createIndex({ userId: 1, category: 1 });
      await db
        .collection("vc_retention_events")
        .createIndex({ userId: 1, category: 1, at: 1 });
      for (const name of [
        "governance_content_reviews",
        "governance_content_permissions",
        "governance_review_snapshots",
        "governance_approval_review_snapshots",
        "governance_external_review_evidence",
      ])
        await db
          .collection(name)
          .createIndex({ "qualification.qualificationId": 1 });
    },
  },
  {
    version: "2026-12-30-participation-001",
    description: "Institution reconciliation leases",
    async up(db) {
      await db
        .collection("vc_participation_jobs")
        .createIndex({ state: 1, dueAt: 1, leaseUntil: 1 });
    },
  },
  {
    version: "2026-12-30-retention-001",
    description: "Bounded profile hold reviews and local worker recovery",
    async up(db) {
      await db.collection("vc_profile_holds").createIndex({ reviewAt: 1 });
      await db.collection("vc_local_jobs").createIndex({ state: 1, dueAt: 1 });
    },
  },
  {
    version: "2026-12-29-notification-integrations-001",
    description:
      "Index application recovery and transactional email rate windows",
    async up(database) {
      const apps = database.collection(noticeSources.institutionApplication);
      await apps.createIndex(
        { "notice.state": 1, "notice.dueAt": 1 },
        { partialFilterExpression: { "notice.state": { $exists: true } } },
      );
      await apps.createIndex(
        { "notice.state": 1, "notice.leaseUntil": 1 },
        { partialFilterExpression: { "notice.state": { $exists: true } } },
      );
      const log = database.collection("vc_transactional_email_attempts");
      await log.createIndex({ createdAt: 1 }, { expireAfterSeconds: 86400 });
      await log.createIndex({ recipientHash: 1, createdAt: 1 });
    },
  },
  {
    version: "2026-12-28-denial-windows-001",
    description:
      "Expire equivalent denial counters after their rate limit window",
    async up(database) {
      await database
        .collection("vc_denial_windows")
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    },
  },
  {
    version: "2026-12-28-notice-delivery-001",
    description: "Source-bound notice recovery and expired lease lookup",
    async up(database) {
      for (const name of new Set(Object.values(noticeSources))) {
        if (name === noticeSources.institutionApplication) continue;
        const records = database.collection(name);
        await records.createIndex(
          { "notice.state": 1, "notice.dueAt": 1 },
          { partialFilterExpression: { "notice.state": { $exists: true } } },
        );
        await records.createIndex(
          { "notice.state": 1, "notice.leaseUntil": 1 },
          {
            partialFilterExpression: { "notice.leaseUntil": { $exists: true } },
          },
        );
      }
    },
  },
  {
    version: "2026-12-28-assignment-outbox-001",
    description: "Assignment delivery leases and recovery",
    async up(database) {
      const jobs = database.collection("assignment_outbox");
      await jobs.createIndex({
        organizationId: 1,
        assignmentId: 1,
        revision: 1,
      });
      await jobs.createIndex({ state: 1, dueAt: 1 });
      await jobs.createIndex({ state: 1, leaseUntil: 1 });
    },
  },
];
