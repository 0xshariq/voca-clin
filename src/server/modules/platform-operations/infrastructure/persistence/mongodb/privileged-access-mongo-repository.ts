import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import "server-only";

import type { ClientSession, Db, Document } from "mongodb";
import type {
  EmergencyAccessGrant,
  PrivilegedAccessGrant,
} from "../../../domain/privileged-access/privileged-access";
import type { PrivilegedAccessRepository } from "../../../ports/privileged-access-repository";

export const privilegedAccessGrantsCollection = "vc_privileged_access_grants";
export const emergencyAccessGrantsCollection = noticeSources.emergency;

type PrivilegedGrantDocument = Document &
  PrivilegedAccessGrant & { _id: string };
type EmergencyGrantDocument = Document & EmergencyAccessGrant & { _id: string };

export class PrivilegedAccessMongoRepository
  implements PrivilegedAccessRepository
{
  constructor(
    private readonly database: Db,
    private readonly session?: ClientSession,
  ) {}

  async insertGrant(grant: PrivilegedAccessGrant): Promise<void> {
    await this.database
      .collection<PrivilegedGrantDocument>(privilegedAccessGrantsCollection)
      .insertOne({ ...grant, _id: grant.id }, { session: this.session });
  }

  async findGrantById(id: string): Promise<PrivilegedAccessGrant | null> {
    const document = await this.database
      .collection<PrivilegedGrantDocument>(privilegedAccessGrantsCollection)
      .findOne({ _id: id }, { session: this.session });
    return document ? toPrivilegedGrant(document) : null;
  }

  async listGrants(): Promise<readonly PrivilegedAccessGrant[]> {
    const documents = await this.database
      .collection<PrivilegedGrantDocument>(privilegedAccessGrantsCollection)
      .find({})
      .sort({ grantedAt: -1 })
      .toArray();
    return documents.map(toPrivilegedGrant);
  }

  async saveGrant(
    grant: PrivilegedAccessGrant,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.database
      .collection<PrivilegedGrantDocument>(privilegedAccessGrantsCollection)
      .updateOne(
        { _id: grant.id, revision: expectedRevision },
        {
          $set: {
            status: grant.status,
            revokedAt: grant.revokedAt,
            revokedByUserId: grant.revokedByUserId,
            revokedReason: grant.revokedReason,
            revision: grant.revision,
          },
        },
        { session: this.session },
      );
    return result.matchedCount === 1;
  }

  async insertEmergencyGrant(grant: EmergencyAccessGrant): Promise<void> {
    await this.database
      .collection<EmergencyGrantDocument>(emergencyAccessGrantsCollection)
      .insertOne(
        { ...grant, _id: grant.id, notice: pendingNotice(grant.revision) },
        { session: this.session },
      );
  }

  async findEmergencyGrantById(
    id: string,
  ): Promise<EmergencyAccessGrant | null> {
    const document = await this.database
      .collection<EmergencyGrantDocument>(emergencyAccessGrantsCollection)
      .findOne({ _id: id }, { session: this.session });
    return document ? toEmergencyGrant(document) : null;
  }

  async listEmergencyGrants(): Promise<readonly EmergencyAccessGrant[]> {
    const documents = await this.database
      .collection<EmergencyGrantDocument>(emergencyAccessGrantsCollection)
      .find({})
      .sort({ grantedAt: -1 })
      .toArray();
    return documents.map(toEmergencyGrant);
  }

  async saveEmergencyGrant(
    grant: EmergencyAccessGrant,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.database
      .collection<EmergencyGrantDocument>(emergencyAccessGrantsCollection)
      .updateOne(
        { _id: grant.id, revision: expectedRevision },
        {
          $set: {
            status: grant.status,
            revokedAt: grant.revokedAt,
            revokedByUserId: grant.revokedByUserId,
            revokedReason: grant.revokedReason,
            retrospectiveReview: grant.retrospectiveReview,
            revision: grant.revision,
          },
        },
        { session: this.session },
      );
    return result.matchedCount === 1;
  }
}

function toPrivilegedGrant(
  document: PrivilegedGrantDocument,
): PrivilegedAccessGrant {
  return {
    id: document._id,
    target: document.target,
    category: document.category,
    recipientUserId: document.recipientUserId,
    requestedByUserId: document.requestedByUserId,
    approverUserId: document.approverUserId,
    approvalRequestId: document.approvalRequestId,
    caseId: document.caseId ?? null,
    reason: document.reason,
    grantedAt: document.grantedAt,
    expiresAt: document.expiresAt,
    status: document.status,
    revokedAt: document.revokedAt ?? null,
    revokedByUserId: document.revokedByUserId ?? null,
    revokedReason: document.revokedReason ?? null,
    revision: document.revision,
  };
}

function toEmergencyGrant(
  document: EmergencyGrantDocument,
): EmergencyAccessGrant {
  return {
    id: document._id,
    invokerUserId: document.invokerUserId,
    recipientUserId: document.recipientUserId,
    target: document.target,
    category: document.category,
    caseId: document.caseId ?? null,
    reason: document.reason,
    scope: document.scope,
    grantedAt: document.grantedAt,
    expiresAt: document.expiresAt,
    status: document.status,
    revokedAt: document.revokedAt ?? null,
    revokedByUserId: document.revokedByUserId ?? null,
    revokedReason: document.revokedReason ?? null,
    retrospectiveReview: document.retrospectiveReview,
    revision: document.revision,
  };
}
