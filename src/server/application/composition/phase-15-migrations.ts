import "server-only";
import type { MongoMigration } from "../../infrastructure/persistence/mongodb/migration";
import { phase14bMigrations } from "./phase-14b-migrations";

export const phase15Migrations: MongoMigration[] = [
  ...phase14bMigrations,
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
