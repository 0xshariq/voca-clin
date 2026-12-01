import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { initialAuditHash } from "../../integrity/audit-integrity-verifier";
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
];
