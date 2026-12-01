import "server-only";

import type { Db, Document } from "mongodb";
import {
  type AuditRecord,
  type AuditRecordDraft,
  createAuditRecord,
} from "../../../domain/audit-record/audit-record";
import type { AuditIntegrityVerifier } from "../../../ports/audit-integrity-verifier";
import type { AuditRecordRepository } from "../../../ports/audit-record-repository";

export const auditRecordsCollection = "vc_audit_records";
export const auditChainHeadsCollection = "vc_audit_chain_heads";

type AuditDocument = Omit<Document, "_id"> & AuditRecord & { _id: string };
type AuditChainHead = { _id: string; sequence: number; hash: string };

export class AuditRecordMongoRepository implements AuditRecordRepository {
  constructor(
    private readonly database: Db,
    private readonly verifier: AuditIntegrityVerifier,
  ) {}

  async append(draft: AuditRecordDraft): Promise<AuditRecord> {
    const session = this.database.client.startSession();
    let record!: AuditRecord;

    try {
      await session.withTransaction(
        async () => {
          const heads = this.database.collection<AuditChainHead>(
            auditChainHeadsCollection,
          );
          const head = await heads.findOne({ _id: "global" }, { session });
          if (!head) {
            throw new Error("Audit chain migration has not been applied.");
          }

          record = this.verifier.seal(draft, head.sequence + 1, head.hash);
          await this.database
            .collection<AuditDocument>(auditRecordsCollection)
            .insertOne({ ...record, _id: record.id }, { session });
          const updated = await heads.updateOne(
            { _id: "global", sequence: head.sequence, hash: head.hash },
            { $set: { sequence: record.sequence, hash: record.hash } },
            { session },
          );
          if (updated.matchedCount !== 1) {
            throw new Error("Audit chain head changed during append.");
          }
        },
        {
          readConcern: { level: "snapshot" },
          writeConcern: { w: "majority" },
          readPreference: "primary",
        },
      );
      return record;
    } finally {
      await session.endSession();
    }
  }

  async listFrom(sequence: number): Promise<readonly AuditRecord[]> {
    const documents = await this.database
      .collection<AuditDocument>(auditRecordsCollection)
      .find({ sequence: { $gte: sequence } })
      .sort({ sequence: 1 })
      .toArray();

    return documents.map((document) => createAuditRecord(document));
  }
}
