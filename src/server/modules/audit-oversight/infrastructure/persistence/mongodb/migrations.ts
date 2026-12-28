import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { initialAuditHash } from "../../integrity/audit-integrity-verifier";
import {
  auditCheckpointsCollection,
  auditFindingsCollection,
  auditReviewFlagsCollection,
} from "./audit-integrity-mongo-repository";
import {
  auditChainHeadsCollection,
  auditRecordsCollection,
} from "./audit-record-mongo-repository";

export const auditOversightMigrations: readonly MongoMigration[] = [
  {
    version: "2026-11-29-audit-oversight-001",
    description: "Create the append-only audit chain head and sequence index",
    async up(database) {
      await database
        .collection(auditRecordsCollection)
        .createIndex(
          { sequence: 1 },
          { unique: true, name: "unique_audit_sequence" },
        );
      await database
        .collection<{ _id: string; sequence: number; hash: string }>(
          auditChainHeadsCollection,
        )
        .updateOne(
          { _id: "global" },
          { $setOnInsert: { sequence: 0, hash: initialAuditHash } },
          { upsert: true },
        );
    },
  },
  {
    version: "2026-12-28-audit-oversight-002",
    description: "Add signed audit checkpoint, finding and review flag indexes",
    async up(database) {
      await database
        .collection(auditCheckpointsCollection)
        .createIndex({ createdAt: -1 }, { name: "audit_checkpoint_recent" });
      await database
        .collection(auditCheckpointsCollection)
        .createIndex(
          { throughSequence: 1, createdAt: 1 },
          { name: "audit_checkpoint_sequence" },
        );
      await database
        .collection(auditFindingsCollection)
        .createIndex(
          { status: 1, createdAt: -1 },
          { name: "audit_finding_status_recent" },
        );
      await database
        .collection(auditReviewFlagsCollection)
        .createIndex(
          { dedupeKey: 1 },
          { unique: true, name: "unique_audit_review_flag_dedupe" },
        );
      await database
        .collection(auditReviewFlagsCollection)
        .createIndex(
          { status: 1, createdAt: -1 },
          { name: "audit_review_flag_status_recent" },
        );
    },
  },
  {
    version: "2026-12-28-audit-oversight-003",
    description: "Allow at most one audit checkpoint per covered sequence",
    async up(database) {
      await database
        .collection(auditCheckpointsCollection)
        .createIndex(
          { throughSequence: 1 },
          { unique: true, name: "unique_audit_checkpoint_sequence" },
        );
    },
  },
];
