import "server-only";
import type { MongoMigration } from "../../infrastructure/persistence/mongodb/migration";
import { phase14aMigrations } from "./phase-14a-migrations";

export const phase14bMigrations: MongoMigration[] = [
  ...phase14aMigrations,
  {
    version: "2026-12-28-discovery-order-002",
    description: "Exact discovery execution lookup and bounded enquiry cursors",
    async up(database) {
      await database.collection("vc_approval_requests").createIndex({
        actionType: 1,
        status: 1,
        targetType: 1,
        targetId: 1,
        targetVersion: 1,
        executionOrder: -1,
        executedAt: -1,
      });
      const tasks = database.collection("vc_operational_work_items");
      const partialFilterExpression = { enquiry: { $exists: true } };
      await tasks.createIndex(
        { createdAt: -1, _id: -1 },
        { partialFilterExpression, name: "enquiry_cursor" },
      );
      await tasks.createIndex(
        { assignedUserId: 1, createdAt: -1, _id: -1 },
        { partialFilterExpression, name: "assigned_enquiry_cursor" },
      );
    },
  },
  {
    version: "2026-12-28-enquiries-001",
    description: "Enquiry queue and temporary abuse controls",
    async up(database) {
      await database.collection("vc_operational_work_items").createIndex(
        { assignedUserId: 1, createdAt: -1 },
        {
          partialFilterExpression: { enquiry: { $exists: true } },
          name: "assigned_enquiries",
        },
      );
      await database
        .collection("enquiry_limits")
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    },
  },
  {
    version: "2026-12-28-public-discovery-001",
    description: "Bounded full-text search on authorized public titles",
    async up(database) {
      const titles = database.collection("public_discovery");
      await titles.createIndex(
        { title: "text" },
        { default_language: "english" },
      );
      await titles.createIndex({ approvalId: 1 }, { unique: true });
    },
  },
  {
    version: "2026-12-28-notifications-001",
    description: "Recipient notification history and reminder deduplication",
    async up(database) {
      const records = database.collection("notifications");
      await records.createIndex(
        { recipientUserId: 1, type: 1, sourceId: 1, deadline: 1 },
        { unique: true },
      );
      await records.createIndex({ recipientUserId: 1, createdAt: -1, _id: -1 });
    },
  },
];
