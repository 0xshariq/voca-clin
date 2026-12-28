import "server-only";

import type { Db, Document } from "mongodb";
import type { AuditCheckpoint } from "../../../domain/audit-checkpoint";
import type {
  AuditFinding,
  AuditReviewFlag,
} from "../../../domain/audit-finding";
import {
  type AuditCheckpointRepository,
  AuditCheckpointSequenceConflictError,
} from "../../../ports/audit-checkpoint-repository";
import type { AuditFindingRepository } from "../../../ports/audit-finding-repository";

export const auditCheckpointsCollection = "vc_audit_checkpoints";
export const auditFindingsCollection = "vc_audit_findings";
export const auditReviewFlagsCollection = "vc_audit_review_flags";

type Stored<T> = Document & T & { _id: string };

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export class AuditCheckpointMongoRepository
  implements AuditCheckpointRepository
{
  constructor(private readonly database: Db) {}

  async insert(checkpoint: AuditCheckpoint): Promise<void> {
    try {
      await this.database
        .collection<Stored<AuditCheckpoint>>(auditCheckpointsCollection)
        .insertOne({ ...checkpoint, _id: checkpoint.id });
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new AuditCheckpointSequenceConflictError(
          checkpoint.throughSequence,
        );
      }
      throw error;
    }
  }

  async findById(id: string): Promise<AuditCheckpoint | null> {
    const document = await this.database
      .collection<Stored<AuditCheckpoint>>(auditCheckpointsCollection)
      .findOne({ _id: id });
    return document ? toCheckpoint(document) : null;
  }

  async findLatest(): Promise<AuditCheckpoint | null> {
    const documents = await this.database
      .collection<Stored<AuditCheckpoint>>(auditCheckpointsCollection)
      .find({})
      .sort({ throughSequence: -1, createdAt: -1 })
      .limit(1)
      .toArray();
    return documents[0] ? toCheckpoint(documents[0]) : null;
  }

  async list(): Promise<readonly AuditCheckpoint[]> {
    const documents = await this.database
      .collection<Stored<AuditCheckpoint>>(auditCheckpointsCollection)
      .find({})
      .sort({ throughSequence: 1, createdAt: 1 })
      .toArray();
    return documents.map(toCheckpoint);
  }
}

export class AuditFindingMongoRepository implements AuditFindingRepository {
  constructor(private readonly database: Db) {}

  async insertFinding(finding: AuditFinding): Promise<boolean> {
    try {
      await this.database
        .collection<Stored<AuditFinding>>(auditFindingsCollection)
        .insertOne({ ...finding, _id: finding.id });
      return true;
    } catch (error) {
      if (isDuplicateKey(error)) return false;
      throw error;
    }
  }

  async findFindingById(id: string): Promise<AuditFinding | null> {
    const document = await this.database
      .collection<Stored<AuditFinding>>(auditFindingsCollection)
      .findOne({ _id: id });
    return document ? toFinding(document) : null;
  }

  async listFindings(): Promise<readonly AuditFinding[]> {
    const documents = await this.database
      .collection<Stored<AuditFinding>>(auditFindingsCollection)
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(toFinding);
  }

  async saveFinding(
    finding: AuditFinding,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.database
      .collection<Stored<AuditFinding>>(auditFindingsCollection)
      .updateOne(
        { _id: finding.id, revision: expectedRevision },
        {
          $set: {
            status: finding.status,
            correctiveActions: finding.correctiveActions,
            revision: finding.revision,
          },
        },
      );
    return result.matchedCount === 1;
  }

  async insertReviewFlag(flag: AuditReviewFlag): Promise<boolean> {
    try {
      await this.database
        .collection<Stored<AuditReviewFlag>>(auditReviewFlagsCollection)
        .insertOne({ ...flag, _id: flag.id });
      return true;
    } catch (error) {
      if (isDuplicateKey(error)) return false;
      throw error;
    }
  }

  async listReviewFlags(): Promise<readonly AuditReviewFlag[]> {
    const documents = await this.database
      .collection<Stored<AuditReviewFlag>>(auditReviewFlagsCollection)
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(toReviewFlag);
  }
}

function toCheckpoint(document: Stored<AuditCheckpoint>): AuditCheckpoint {
  return {
    id: document._id,
    keyId: document.keyId,
    throughSequence: document.throughSequence,
    chainHash: document.chainHash,
    previousCheckpointId: document.previousCheckpointId ?? null,
    createdAt: document.createdAt,
    signature: document.signature,
  };
}

function toFinding(document: Stored<AuditFinding>): AuditFinding {
  return {
    id: document._id,
    title: document.title,
    description: document.description,
    severity: document.severity,
    source: document.source,
    relatedCheckpointId: document.relatedCheckpointId ?? null,
    createdByUserId: document.createdByUserId,
    createdAt: document.createdAt,
    status: document.status,
    correctiveActions: document.correctiveActions ?? [],
    revision: document.revision,
  };
}

function toReviewFlag(document: Stored<AuditReviewFlag>): AuditReviewFlag {
  return {
    id: document._id,
    trigger: document.trigger,
    summary: document.summary,
    dedupeKey: document.dedupeKey,
    relatedAuditRecordIds: document.relatedAuditRecordIds ?? [],
    actorUserId: document.actorUserId ?? null,
    createdAt: document.createdAt,
    status: document.status,
  };
}
