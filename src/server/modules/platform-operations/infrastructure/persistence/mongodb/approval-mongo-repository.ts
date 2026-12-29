import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import "server-only";

import type { ClientSession, Db, Document } from "mongodb";
import type { ApprovalRequest } from "../../../domain/approvals/approval-request";
import type { ApprovalRepository } from "../../../ports/approval-repository";

export const approvalRequestsCollection = noticeSources.approval;

type ApprovalDocument = Document &
  ApprovalRequest & { _id: string; executionOrder?: number };

export class ApprovalMongoRepository implements ApprovalRepository {
  constructor(
    private readonly database: Db,
    private readonly session?: ClientSession,
  ) {}

  async insert(request: ApprovalRequest): Promise<void> {
    await this.database
      .collection<ApprovalDocument>(approvalRequestsCollection)
      .insertOne(
        {
          ...request,
          _id: request.id,
          notice: pendingNotice(request.revision),
        },
        { session: this.session },
      );
  }

  async findById(id: string): Promise<ApprovalRequest | null> {
    const document = await this.database
      .collection<ApprovalDocument>(approvalRequestsCollection)
      .findOne({ _id: id }, { session: this.session });
    return document ? toApprovalRequest(document) : null;
  }

  async latestDiscovery(
    targetType: string,
    targetId: string,
    targetVersion: string,
  ) {
    const decisions = await this.database
      .collection<ApprovalDocument>(approvalRequestsCollection)
      .find({
        actionType: "discovery_authorization",
        status: "executed",
        targetType,
        targetId,
        targetVersion,
      })
      .sort({ executionOrder: -1, executedAt: -1 })
      .limit(2)
      .toArray();
    const [latest, previous] = decisions;
    if (!latest?.executedAt) return null;
    if (
      previous &&
      latest.executionOrder === previous.executionOrder &&
      (latest.executionOrder !== undefined ||
        latest.executedAt.getTime() === previous.executedAt?.getTime())
    )
      return null;
    return toApprovalRequest(latest);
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
    const approvals = this.database.collection<ApprovalDocument>(
      approvalRequestsCollection,
    );
    const filter = { _id: request.id, revision: expectedRevision };
    const data = {
      ...serializeApprovalRequest(request),
      ...(["approved", "rejected"].includes(request.status)
        ? { notice: pendingNotice(request.revision) }
        : {}),
    };
    if (
      request.actionType !== "discovery_authorization" ||
      request.status !== "executed"
    ) {
      return (
        (
          await approvals.updateOne(
            filter,
            { $set: data },
            { session: this.session },
          )
        ).matchedCount === 1
      );
    }
    const execute = async (session: ClientSession) => {
      const key = JSON.stringify([
        request.targetType,
        request.targetId,
        request.targetVersion,
      ]);
      const sequence = await this.database
        .collection<{ _id: string; order: number }>("discovery_execution_order")
        .findOneAndUpdate(
          { _id: key },
          { $inc: { order: 1 } },
          { upsert: true, returnDocument: "after", session },
        );
      if (!sequence) throw new Error("Discovery order unavailable.");
      const result = await approvals.updateOne(
        filter,
        { $set: { ...data, executionOrder: sequence.order } },
        { session },
      );
      return result.matchedCount === 1;
    };
    if (this.session) return execute(this.session);
    const session = this.database.client.startSession();
    try {
      return await session.withTransaction(() => execute(session));
    } finally {
      await session.endSession();
    }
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
