import { randomUUID } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  type ApprovalRequest,
  approvalActionPolicies,
  computeApprovalPayloadFingerprint,
  createApprovalRequest,
  decideApprovalRequest,
  markApprovalExecuted,
  type PrivilegedApprovalActionType,
  validateApprovalExecution,
} from "../../domain/approvals/approval-request";
import type { ApprovalRepository } from "../../ports/approval-repository";
import type { StaffPermissionCatalog } from "../../ports/staff-permission-policy";
import type { StaffRepository } from "../../ports/staff-repository";
import { resolveStaffCapabilities } from "../staff-governance/staff-capabilities";

export type ApprovalDependencies = Readonly<{
  approvals: ApprovalRepository;
  staff: StaffRepository;
  catalog: StaffPermissionCatalog;
  now?: () => Date;
}>;

export { computeApprovalPayloadFingerprint };

export async function requestApproval(
  input: Readonly<{
    id?: string;
    actionType: PrivilegedApprovalActionType;
    summary: string;
    reason: string;
    targetType: string;
    targetId: string;
    targetVersion?: string | null;
    scope: string;
    payload: unknown;
    requesterUserId: string;
    subjectUserIds?: readonly string[];
    conflictedUserIds?: readonly string[];
  }>,
  dependencies: ApprovalDependencies,
): Promise<ApprovalRequest> {
  const policy = approvalActionPolicies[input.actionType];
  if (!policy) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "The requested approval action is not approved.",
    );
  }
  const resolved = await resolveStaffCapabilities(input.requesterUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: dependencies.now?.(),
  });
  if (
    (input.actionType === "discovery_authorization" ||
      input.actionType === "reference_data_change" ||
      input.actionType === "competency_change" ||
      input.actionType === "content_rights_activation" ||
      input.actionType === "content_publication" ||
      input.actionType === "content_unpublication_or_retirement") &&
    (!resolved.staff?.roles.includes("content_academic_administrator") ||
      !input.targetVersion?.trim())
  ) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "This action requires a Content & Academic Admin and an exact version.",
    );
  }
  if (!resolved.capabilityCodes.includes(policy.requiredRequesterCapability)) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "The requester is not authorized to request this operation.",
    );
  }
  const request = createApprovalRequest({
    id: input.id ?? randomUUID(),
    actionType: input.actionType,
    summary: input.summary,
    reason: input.reason,
    targetType: input.targetType,
    targetId: input.targetId,
    targetVersion: input.targetVersion ?? null,
    scope: input.scope,
    payload: (input.payload ?? {}) as Record<string, unknown>,
    requesterUserId: input.requesterUserId,
    subjectUserIds: input.subjectUserIds ?? [],
    conflictedUserIds: input.conflictedUserIds ?? [],
    createdAt: dependencies.now?.() ?? new Date(),
  });
  await dependencies.approvals.insert(request);
  return request;
}

export async function decideApproval(
  input: Readonly<{
    requestId: string;
    decision: "approved" | "rejected";
    approverUserId: string;
    note?: string;
  }>,
  dependencies: ApprovalDependencies,
): Promise<ApprovalRequest> {
  const request = await dependencies.approvals.findById(input.requestId);
  if (!request) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The approval request was not found.",
    );
  }
  const resolved = await resolveStaffCapabilities(input.approverUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: dependencies.now?.(),
  });
  let decided: ApprovalRequest;
  try {
    decided = decideApprovalRequest(request, {
      decision: input.decision,
      approverUserId: input.approverUserId,
      approverCapabilities: resolved.capabilityCodes,
      at: dependencies.now?.() ?? new Date(),
      note: input.note,
    });
  } catch (error) {
    throw mapApprovalError(error);
  }
  const saved = await dependencies.approvals.save(decided, request.revision);
  if (!saved) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The approval request changed while the decision was recorded.",
    );
  }
  return decided;
}

export function mapApprovalError(error: unknown): never {
  if (error instanceof ApplicationError) throw error;
  if (error instanceof Error) {
    const message = error.message;
    if (
      message.includes("cannot approve their own") ||
      message.includes("conflicted") ||
      message.includes("does not hold the specific capability")
    ) {
      throw new ApplicationError(applicationErrorCodes.forbidden, message);
    }
    if (
      message.includes("expired") ||
      message.includes("already") ||
      message.includes("not approved") ||
      message.includes("only an approved")
    ) {
      throw new ApplicationError(applicationErrorCodes.conflict, message);
    }
    throw new ApplicationError(applicationErrorCodes.validation, message);
  }
  throw error;
}

export async function verifyApprovalExecution(
  input: Readonly<{
    approvalRequestId: string;
    executorUserId: string;
    actionType: PrivilegedApprovalActionType;
    targetType: string;
    targetId: string;
    targetVersion: string | null;
    scope: string;
    payload: unknown;
  }>,
  dependencies: ApprovalDependencies,
) {
  const request = await dependencies.approvals.findById(
    input.approvalRequestId,
  );
  if (!request) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The approval request was not found.",
    );
  }
  const [executor, requester] = await Promise.all([
    resolveStaffCapabilities(input.executorUserId, {
      staff: dependencies.staff,
      catalog: dependencies.catalog,
      at: dependencies.now?.(),
    }),
    resolveStaffCapabilities(request.requesterUserId, {
      staff: dependencies.staff,
      catalog: dependencies.catalog,
      at: dependencies.now?.(),
    }),
  ]);
  if (
    (request.actionType === "discovery_authorization" ||
      request.actionType === "reference_data_change" ||
      request.actionType === "competency_change" ||
      request.actionType === "content_rights_activation" ||
      request.actionType === "content_publication" ||
      request.actionType === "content_unpublication_or_retirement") &&
    !requester.staff?.roles.includes("content_academic_administrator")
  ) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "The content requester is no longer authorized.",
    );
  }
  if (request.decidedByUserId && request.status === "approved") {
    const approver = await resolveStaffCapabilities(request.decidedByUserId, {
      staff: dependencies.staff,
      catalog: dependencies.catalog,
      at: dependencies.now?.(),
    });
    if (
      !approver.capabilityCodes.includes(request.requiredApproverCapability)
    ) {
      throw new ApplicationError(
        applicationErrorCodes.forbidden,
        "The independent approver is no longer authorized.",
      );
    }
  }
  const validation = validateApprovalExecution({
    request,
    at: dependencies.now?.() ?? new Date(),
    executorUserId: input.executorUserId,
    executorCapabilities: executor.capabilityCodes,
    actionType: input.actionType,
    targetType: input.targetType,
    targetId: input.targetId,
    targetVersion: input.targetVersion,
    scope: input.scope,
    payload: input.payload,
    requesterCapabilities: requester.capabilityCodes,
  });
  return { request, validation };
}

export async function requireApprovedExecution(
  input: Readonly<{
    approvalRequestId: string;
    executorUserId: string;
    actionType: PrivilegedApprovalActionType;
    targetType: string;
    targetId: string;
    targetVersion: string | null;
    scope: string;
    payload: unknown;
  }>,
  dependencies: ApprovalDependencies,
): Promise<ApprovalRequest> {
  const { request, validation } = await verifyApprovalExecution(
    input,
    dependencies,
  );
  if (!validation.executable) {
    throw new ApplicationError(
      validation.reason === "requester-not-authorized" ||
        validation.reason === "executor-not-authorized"
        ? applicationErrorCodes.forbidden
        : applicationErrorCodes.conflict,
      `The approval cannot authorize this execution: ${validation.reason}.`,
    );
  }
  return request;
}

export async function markApprovalExecutedRecord(
  request: ApprovalRequest,
  input: Readonly<{ executedByUserId: string }>,
  dependencies: ApprovalDependencies,
): Promise<ApprovalRequest> {
  const executed = markApprovalExecuted(request, {
    at: dependencies.now?.() ?? new Date(),
    executedByUserId: input.executedByUserId,
  });
  const saved = await dependencies.approvals.save(executed, request.revision);
  if (!saved) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The approval execution could not be recorded atomically.",
    );
  }
  return executed;
}
