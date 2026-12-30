import { createHash } from "node:crypto";
import type { StaffPermissionCode } from "../staff-governance/permission-catalog";

export const approvalExpiryMs = 72 * 60 * 60 * 1000;

export const privilegedApprovalActionTypes = [
  "privileged_learner_data_access",
  "credential_status_change",
  "credential_correction",
  "discovery_authorization",
  "reference_data_change",
  "competency_change",
  "appeal_restoration",
  "account_status",
  "privacy_fulfilment",
  "capacity_change",
  "attempt_replacement",
  "exam_eligibility",
  "pilot_access",
  "institution_sponsorship",
  "institution_activation",
  "reviewer_qualification_change",
  "content_rights_activation",
  "content_publication",
  "content_unpublication_or_retirement",
  "enforcement_decision",
  "staff_owner_admin_change",
  "staff_high_impact_grant_or_restriction",
  "platform_configuration_change",
  "procedure_activation",
] as const;
export type PrivilegedApprovalActionType =
  (typeof privilegedApprovalActionTypes)[number];

export const approvalRequestStatuses = [
  "pending",
  "approved",
  "rejected",
  "executed",
] as const;
export type ApprovalRequestStatus = (typeof approvalRequestStatuses)[number];
export type ApprovalRequestState = ApprovalRequestStatus | "expired";

export type ApprovalActionPolicy = Readonly<{
  actionType: PrivilegedApprovalActionType;
  label: string;
  requiredRequesterCapability: StaffPermissionCode;
  requiredApproverCapability: StaffPermissionCode;
  /** Always independently approved, regardless of the actor's roles. */
  alwaysRequiresIndependentApproval: boolean;
}>;

export const approvalActionPolicies: Readonly<
  Record<PrivilegedApprovalActionType, ApprovalActionPolicy>
> = {
  privileged_learner_data_access: {
    actionType: "privileged_learner_data_access",
    label: "Privileged learner-data access",
    requiredRequesterCapability: "privileged_access.request",
    requiredApproverCapability: "privileged_access.approve",
    alwaysRequiresIndependentApproval: true,
  },
  credential_status_change: {
    actionType: "credential_status_change",
    label: "Credential status change",
    requiredRequesterCapability: "credentials.manage",
    requiredApproverCapability: "credentials.approve",
    alwaysRequiresIndependentApproval: true,
  },
  credential_correction: {
    actionType: "credential_correction",
    label: "Credential correction",
    requiredRequesterCapability: "credentials.manage",
    requiredApproverCapability: "credentials.approve",
    alwaysRequiresIndependentApproval: true,
  },
  institution_sponsorship: {
    actionType: "institution_sponsorship",
    label: "Institution-sponsored access",
    requiredRequesterCapability: "pilot.request",
    requiredApproverCapability: "pilot.approve",
    alwaysRequiresIndependentApproval: true,
  },
  appeal_restoration: {
    actionType: "appeal_restoration",
    label: "Appeal restoration",
    requiredRequesterCapability: "trust_safety.investigate",
    requiredApproverCapability: "trust_safety.decide",
    alwaysRequiresIndependentApproval: true,
  },
  account_status: {
    actionType: "account_status",
    label: "Learner account status",
    requiredRequesterCapability: "users.manage",
    requiredApproverCapability: "users.manage",
    alwaysRequiresIndependentApproval: true,
  },
  privacy_fulfilment: {
    actionType: "privacy_fulfilment",
    label: "Privacy request fulfilment",
    requiredRequesterCapability: "privacy.process",
    requiredApproverCapability: "approvals.decide",
    alwaysRequiresIndependentApproval: true,
  },
  capacity_change: {
    actionType: "capacity_change",
    label: "Pilot and resource limits",
    requiredRequesterCapability: "settings.manage",
    requiredApproverCapability: "settings.manage",
    alwaysRequiresIndependentApproval: true,
  },
  attempt_replacement: {
    actionType: "attempt_replacement",
    label: "Replacement examination attempt",
    requiredRequesterCapability: "examinations.governance",
    requiredApproverCapability: "examinations.governance",
    alwaysRequiresIndependentApproval: true,
  },
  exam_eligibility: {
    actionType: "exam_eligibility",
    label: "Individual examination eligibility",
    requiredRequesterCapability: "pilot.request",
    requiredApproverCapability: "pilot.approve",
    alwaysRequiresIndependentApproval: true,
  },
  pilot_access: {
    actionType: "pilot_access",
    label: "Controlled pilot access",
    requiredRequesterCapability: "pilot.request",
    requiredApproverCapability: "pilot.approve",
    alwaysRequiresIndependentApproval: true,
  },
  institution_activation: {
    actionType: "institution_activation",
    label: "Institution pilot activation",
    requiredRequesterCapability: "organizations.manage",
    requiredApproverCapability: "organizations.manage",
    alwaysRequiresIndependentApproval: true,
  },
  reviewer_qualification_change: {
    actionType: "reviewer_qualification_change",
    label: "Reviewer qualification decision",
    requiredRequesterCapability: "reviewer_qualifications.manage",
    requiredApproverCapability: "reviewer_qualifications.manage",
    alwaysRequiresIndependentApproval: true,
  },
  competency_change: {
    actionType: "competency_change",
    label: "Competency or evidence mapping",
    requiredRequesterCapability: "content.governance",
    requiredApproverCapability: "content.publish.approve",
    alwaysRequiresIndependentApproval: true,
  },
  reference_data_change: {
    actionType: "reference_data_change",
    label: "Academic reference data change",
    requiredRequesterCapability: "content.governance",
    requiredApproverCapability: "content.publish.approve",
    alwaysRequiresIndependentApproval: true,
  },
  discovery_authorization: {
    actionType: "discovery_authorization",
    label: "Exact-version discovery authorization",
    requiredRequesterCapability: "content.governance",
    requiredApproverCapability: "content.publish.approve",
    alwaysRequiresIndependentApproval: true,
  },
  content_rights_activation: {
    actionType: "content_rights_activation",
    label: "Exact-version licence activation",
    requiredRequesterCapability: "content.governance",
    requiredApproverCapability: "content.publish.approve",
    alwaysRequiresIndependentApproval: true,
  },
  content_publication: {
    actionType: "content_publication",
    label: "Content, curriculum or examination publication",
    requiredRequesterCapability: "content.governance",
    requiredApproverCapability: "content.publish.approve",
    alwaysRequiresIndependentApproval: true,
  },
  content_unpublication_or_retirement: {
    actionType: "content_unpublication_or_retirement",
    label: "Unpublication or retirement",
    requiredRequesterCapability: "content.governance",
    requiredApproverCapability: "content.publish.approve",
    alwaysRequiresIndependentApproval: true,
  },
  enforcement_decision: {
    actionType: "enforcement_decision",
    label: "High-impact enforcement or restoration",
    requiredRequesterCapability: "trust_safety.investigate",
    requiredApproverCapability: "trust_safety.decide",
    alwaysRequiresIndependentApproval: true,
  },
  staff_owner_admin_change: {
    actionType: "staff_owner_admin_change",
    label: "Platform Owner or Platform Admin grant or removal",
    requiredRequesterCapability: "staff.owner_manage",
    requiredApproverCapability: "staff.owner_manage",
    alwaysRequiresIndependentApproval: true,
  },
  staff_high_impact_grant_or_restriction: {
    actionType: "staff_high_impact_grant_or_restriction",
    label: "High-impact individual grant or restriction",
    requiredRequesterCapability: "approvals.request",
    requiredApproverCapability: "approvals.decide",
    alwaysRequiresIndependentApproval: true,
  },
  platform_configuration_change: {
    actionType: "platform_configuration_change",
    label: "Platform configuration change",
    requiredRequesterCapability: "settings.manage",
    requiredApproverCapability: "settings.manage",
    alwaysRequiresIndependentApproval: true,
  },
  procedure_activation: {
    actionType: "procedure_activation",
    label: "Procedure activation",
    requiredRequesterCapability: "operations.manage",
    requiredApproverCapability: "settings.manage",
    alwaysRequiresIndependentApproval: true,
  },
};

export type ApprovalRequest = Readonly<{
  id: string;
  actionType: PrivilegedApprovalActionType;
  summary: string;
  reason: string;
  targetType: string;
  targetId: string;
  targetVersion: string | null;
  scope: string;
  /** Exact approved action data (bounded, non-secret) used at execution time. */
  payload: Readonly<Record<string, unknown>>;
  /** SHA-256 of the canonical action payload; a changed action needs new approval. */
  payloadFingerprint: string;
  requesterUserId: string;
  /** Individuals whose authority or data position would change; they cannot approve. */
  subjectUserIds: readonly string[];
  /** Investigators and other conflicted individuals who cannot approve. */
  conflictedUserIds: readonly string[];
  requiredApproverCapability: StaffPermissionCode;
  status: ApprovalRequestStatus;
  createdAt: Date;
  expiresAt: Date;
  decidedAt: Date | null;
  decidedByUserId: string | null;
  decisionNote: string | null;
  executionExpiresAt: Date | null;
  executedAt: Date | null;
  executedByUserId: string | null;
  revision: number;
}>;

export class ApprovalInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApprovalInvariantError";
  }
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((accumulator, key) => {
        accumulator[key] = canonicalize(
          (value as Record<string, unknown>)[key],
        );
        return accumulator;
      }, {});
  }
  return value;
}

export function computeApprovalPayloadFingerprint(payload: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(canonicalize(payload)))
    .digest("hex");
}

const identifierPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/;

export function createApprovalRequest(
  input: Readonly<{
    id: string;
    actionType: PrivilegedApprovalActionType;
    summary: string;
    reason: string;
    targetType: string;
    targetId: string;
    targetVersion: string | null;
    scope: string;
    payload: Readonly<Record<string, unknown>>;
    requesterUserId: string;
    subjectUserIds?: readonly string[];
    conflictedUserIds?: readonly string[];
    createdAt: Date;
  }>,
): ApprovalRequest {
  if (!identifierPattern.test(input.id) || !input.requesterUserId.trim()) {
    throw new ApprovalInvariantError(
      "An approval request requires valid identifiers.",
    );
  }
  const policy = approvalActionPolicies[input.actionType];
  if (!policy) {
    throw new ApprovalInvariantError(
      "An approval request requires an approved action type.",
    );
  }
  if (!input.summary.trim() || input.summary.length > 300) {
    throw new ApprovalInvariantError(
      "An approval request requires a bounded summary.",
    );
  }
  if (!input.reason.trim() || input.reason.length > 1000) {
    throw new ApprovalInvariantError(
      "An approval request requires a documented reason.",
    );
  }
  if (
    !identifierPattern.test(input.targetType) ||
    !identifierPattern.test(input.targetId) ||
    !input.scope.trim()
  ) {
    throw new ApprovalInvariantError(
      "An approval request must identify its exact target and scope.",
    );
  }
  if (!input.payload || typeof input.payload !== "object") {
    throw new ApprovalInvariantError(
      "An approval request requires the exact action payload.",
    );
  }
  const payloadJson = JSON.stringify(canonicalize(input.payload));
  if (payloadJson.length > 8192) {
    throw new ApprovalInvariantError(
      "The approval action payload is too large to record.",
    );
  }
  if (Number.isNaN(input.createdAt.getTime())) {
    throw new ApprovalInvariantError(
      "An approval request requires a valid creation time.",
    );
  }
  const subjects = [...new Set(input.subjectUserIds ?? [])].filter((id) =>
    id.trim(),
  );
  const conflicted = new Set([
    ...(input.conflictedUserIds ?? []),
    input.requesterUserId,
    ...subjects,
  ]);

  return Object.freeze({
    id: input.id,
    actionType: input.actionType,
    summary: input.summary.trim(),
    reason: input.reason.trim(),
    targetType: input.targetType,
    targetId: input.targetId,
    targetVersion: input.targetVersion,
    scope: input.scope.trim(),
    payload: Object.freeze(JSON.parse(payloadJson) as Record<string, unknown>),
    payloadFingerprint: computeApprovalPayloadFingerprint(input.payload),
    requesterUserId: input.requesterUserId,
    subjectUserIds: Object.freeze(subjects),
    conflictedUserIds: Object.freeze([...conflicted]),
    requiredApproverCapability: policy.requiredApproverCapability,
    status: "pending" as const,
    createdAt: new Date(input.createdAt.getTime()),
    expiresAt: new Date(input.createdAt.getTime() + approvalExpiryMs),
    decidedAt: null,
    decidedByUserId: null,
    decisionNote: null,
    executionExpiresAt: null,
    executedAt: null,
    executedByUserId: null,
    revision: 1,
  });
}

export function getApprovalRequestState(
  request: ApprovalRequest,
  at: Date,
): ApprovalRequestState {
  if (request.status === "executed") return "executed";
  if (request.status === "rejected") return "rejected";
  if (request.status === "pending") {
    return at.getTime() >= request.expiresAt.getTime() ? "expired" : "pending";
  }
  // approved
  if (
    request.executionExpiresAt === null ||
    at.getTime() >= request.executionExpiresAt.getTime()
  ) {
    return "expired";
  }
  return "approved";
}

export function decideApprovalRequest(
  request: ApprovalRequest,
  input: Readonly<{
    decision: "approved" | "rejected";
    approverUserId: string;
    approverCapabilities: readonly string[];
    at: Date;
    note?: string;
  }>,
): ApprovalRequest {
  const state = getApprovalRequestState(request, input.at);
  if (state !== "pending") {
    throw new ApprovalInvariantError(
      state === "expired"
        ? "An expired approval request cannot be approved or rejected."
        : `The approval request is already ${state}.`,
    );
  }
  if (!input.approverUserId.trim()) {
    throw new ApprovalInvariantError("An approver identity is required.");
  }
  if (input.approverUserId === request.requesterUserId) {
    throw new ApprovalInvariantError(
      "A requester cannot approve their own request.",
    );
  }
  if (request.conflictedUserIds.includes(input.approverUserId)) {
    throw new ApprovalInvariantError(
      "The approver is conflicted for this request and cannot decide it.",
    );
  }
  if (
    !input.approverCapabilities.includes(request.requiredApproverCapability)
  ) {
    throw new ApprovalInvariantError(
      "The approver does not hold the specific capability required to approve this operation.",
    );
  }
  if (input.note && input.note.length > 1000) {
    throw new ApprovalInvariantError(
      "An approval note must be at most 1000 characters.",
    );
  }

  const decidedAt = new Date(input.at.getTime());
  return Object.freeze({
    ...request,
    status: input.decision,
    decidedAt,
    decidedByUserId: input.approverUserId,
    decisionNote: input.note?.trim() || null,
    executionExpiresAt:
      input.decision === "approved"
        ? new Date(decidedAt.getTime() + approvalExpiryMs)
        : null,
    revision: request.revision + 1,
  });
}

export type ApprovalExecutionValidation = Readonly<{
  executable: boolean;
  reason:
    | "executable"
    | "not-approved"
    | "expired"
    | "already-executed"
    | "action-changed"
    | "target-mismatch"
    | "requester-not-authorized"
    | "executor-not-authorized";
}>;

/**
 * Explicit authorized execution: an approval never executes by itself. The
 * owning module calls this with the exact action it is about to perform.
 */
export function validateApprovalExecution(
  input: Readonly<{
    request: ApprovalRequest;
    at: Date;
    executorUserId: string;
    executorCapabilities: readonly string[];
    actionType: PrivilegedApprovalActionType;
    targetType: string;
    targetId: string;
    targetVersion: string | null;
    scope: string;
    payload: unknown;
    requesterCapabilities: readonly string[];
  }>,
): ApprovalExecutionValidation {
  const { request } = input;
  if (request.status === "executed") {
    return Object.freeze({ executable: false, reason: "already-executed" });
  }
  const state = getApprovalRequestState(request, input.at);
  if (state === "expired") {
    return Object.freeze({ executable: false, reason: "expired" });
  }
  if (state !== "approved") {
    return Object.freeze({ executable: false, reason: "not-approved" });
  }
  if (
    request.actionType !== input.actionType ||
    request.payloadFingerprint !==
      computeApprovalPayloadFingerprint(input.payload)
  ) {
    return Object.freeze({ executable: false, reason: "action-changed" });
  }
  if (
    request.targetType !== input.targetType ||
    request.targetId !== input.targetId ||
    request.targetVersion !== input.targetVersion ||
    request.scope !== input.scope
  ) {
    return Object.freeze({ executable: false, reason: "target-mismatch" });
  }
  const policy = approvalActionPolicies[request.actionType];
  if (
    !input.requesterCapabilities.includes(policy.requiredRequesterCapability)
  ) {
    return Object.freeze({
      executable: false,
      reason: "requester-not-authorized",
    });
  }
  if (
    !input.executorCapabilities.includes(policy.requiredRequesterCapability)
  ) {
    return Object.freeze({
      executable: false,
      reason: "executor-not-authorized",
    });
  }
  return Object.freeze({ executable: true, reason: "executable" });
}

export function markApprovalExecuted(
  request: ApprovalRequest,
  input: Readonly<{ at: Date; executedByUserId: string }>,
): ApprovalRequest {
  if (request.status !== "approved") {
    throw new ApprovalInvariantError(
      "Only an approved request can be marked as executed.",
    );
  }
  if (request.executedAt) {
    throw new ApprovalInvariantError(
      "The approval request has already been executed.",
    );
  }
  return Object.freeze({
    ...request,
    status: "executed" as const,
    executedAt: new Date(input.at.getTime()),
    executedByUserId: input.executedByUserId,
    revision: request.revision + 1,
  });
}
