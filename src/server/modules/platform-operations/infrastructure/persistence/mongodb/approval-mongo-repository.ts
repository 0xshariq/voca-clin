import "server-only";

import type { Db, Document } from "mongodb";
import type { ApprovalRequest } from "../../../domain/approvals/approval-request";
import type { ApprovalRepository } from "../../../ports/approval-repository";

export const approvalRequestsCollection = "vc_approval_requests";

type ApprovalDocument = Document & ApprovalRequest & { _id: string };

export class ApprovalMongoRepository implements ApprovalRepository {
  constructor(private readonly database: Db) {}

  async insert(request: ApprovalRequest): Promise<void> {
    await this.database
      .collection<ApprovalDocument>(approvalRequestsCollection)
      .insertOne({ ...request, _id: request.id });
  }

  async findById(id: string): Promise<ApprovalRequest | null> {
    const document = await this.database
      .collection<ApprovalDocument>(approvalRequestsCollection)
      .findOne({ _id: id });
    return document ? toApprovalRequest(document) : null;
  }

  async latestDiscovery(
    targetType: string,
    targetId: string,
    targetVersion: string,
  ) {
    const document = await this.database
      .collection<ApprovalDocument>(approvalRequestsCollection)
      .findOne(
        {
          actionType: "discovery_authorization",
          status: "executed",
          targetType,
          targetId,
          targetVersion,
        },
        { sort: { executedAt: -1, _id: -1 } },
      );
    return document ? toApprovalRequest(document) : null;
  }

  async list(): Promise<readonly ApprovalRequest[]> {
    const documents = await this.database
      .collection<ApprovalDocument>(approvalRequestsCollection)
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(toApprovalRequest);
  }

  async save(
    request: ApprovalRequest,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.database
      .collection<ApprovalDocument>(approvalRequestsCollection)
      .updateOne(
        { _id: request.id, revision: expectedRevision },
        { $set: serializeApprovalRequest(request) },
      );
    return result.matchedCount === 1;
  }
}

function serializeApprovalRequest(request: ApprovalRequest) {
  return {
    actionType: request.actionType,
    summary: request.summary,
    reason: request.reason,
    targetType: request.targetType,
    targetId: request.targetId,
    targetVersion: request.targetVersion,
    scope: request.scope,
    payload: request.payload,
    payloadFingerprint: request.payloadFingerprint,
    requesterUserId: request.requesterUserId,
    subjectUserIds: [...request.subjectUserIds],
    conflictedUserIds: [...request.conflictedUserIds],
    requiredApproverCapability: request.requiredApproverCapability,
    status: request.status,
    expiresAt: request.expiresAt,
    decidedAt: request.decidedAt,
    decidedByUserId: request.decidedByUserId,
    decisionNote: request.decisionNote,
    executionExpiresAt: request.executionExpiresAt,
    executedAt: request.executedAt,
    executedByUserId: request.executedByUserId,
    revision: request.revision,
  };
}

function toApprovalRequest(document: ApprovalDocument): ApprovalRequest {
  return {
    id: document._id,
    actionType: document.actionType,
    summary: document.summary,
    reason: document.reason,
    targetType: document.targetType,
    targetId: document.targetId,
    targetVersion: document.targetVersion ?? null,
    scope: document.scope,
    payload: document.payload ?? {},
    payloadFingerprint: document.payloadFingerprint,
    requesterUserId: document.requesterUserId,
    subjectUserIds: document.subjectUserIds ?? [],
    conflictedUserIds: document.conflictedUserIds ?? [],
    requiredApproverCapability: document.requiredApproverCapability,
    status: document.status,
    createdAt: document.createdAt,
    expiresAt: document.expiresAt,
    decidedAt: document.decidedAt ?? null,
    decidedByUserId: document.decidedByUserId ?? null,
    decisionNote: document.decisionNote ?? null,
    executionExpiresAt: document.executionExpiresAt ?? null,
    executedAt: document.executedAt ?? null,
    executedByUserId: document.executedByUserId ?? null,
    revision: document.revision,
  };
}
