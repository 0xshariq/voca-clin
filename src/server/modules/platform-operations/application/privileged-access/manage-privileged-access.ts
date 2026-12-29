import { randomUUID } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  createEmergencyAccessGrant,
  createPrivilegedAccessGrant,
  type EmergencyAccessGrant,
  evaluateEmergencyAccess,
  evaluatePrivilegedAccess,
  isEmergencyAccessReviewOutstanding,
  type LearnerDataCategory,
  learnerDataCategoryPolicies,
  type PrivilegedAccessGrant,
  PrivilegedAccessInvariantError,
  type ProtectedTarget,
  reviewEmergencyAccess,
  revokeEmergencyAccessGrant,
  revokePrivilegedAccessGrant,
} from "../../domain/privileged-access/privileged-access";
import type { ApprovalRepository } from "../../ports/approval-repository";
import type { PrivilegedAccessRepository } from "../../ports/privileged-access-repository";
import type { StaffPermissionCatalog } from "../../ports/staff-permission-policy";
import type { StaffRepository } from "../../ports/staff-repository";
import type { TrustSafetyCaseStatusReader } from "../../ports/trust-safety-case-status-reader";
import {
  decideApproval,
  mapApprovalError,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
} from "../approvals/manage-approvals";
import { resolveStaffCapabilities } from "../staff-governance/staff-capabilities";

export type PrivilegedAccessDependencies = Readonly<{
  repository: PrivilegedAccessRepository;
  approvals: ApprovalRepository;
  staff: StaffRepository;
  catalog: StaffPermissionCatalog;
  caseStatusReader?: TrustSafetyCaseStatusReader;
  now?: () => Date;
}>;

function invalid(message: string): never {
  throw new ApplicationError(applicationErrorCodes.validation, message);
}
function forbidden(message: string): never {
  throw new ApplicationError(applicationErrorCodes.forbidden, message);
}
function conflict(message: string): never {
  throw new ApplicationError(applicationErrorCodes.conflict, message);
}
function notFound(message: string): never {
  throw new ApplicationError(applicationErrorCodes.notFound, message);
}

export type PrivilegedAccessPayload = Readonly<{
  category: LearnerDataCategory;
  target: ProtectedTarget;
  recipientUserId: string;
  caseId: string | null;
  durationMs: number;
  reason: string;
}>;

function validatePrivilegedPayload(
  payload: PrivilegedAccessPayload,
): PrivilegedAccessPayload {
  const policy = learnerDataCategoryPolicies[payload.category];
  if (!policy) invalid("The learner-data category is not approved.");
  if (policy.unavailableInRelease1) {
    forbidden(
      "Category F data is unavailable in Release 1 regardless of staff seniority.",
    );
  }
  if (
    payload.category === "A" ||
    !payload.target?.learnerUserId?.trim() ||
    !payload.target.resourceId?.trim() ||
    (payload.target.organizationId !== null &&
      !payload.target.organizationId?.trim())
  )
    invalid("An exact protected target is required.");
  if (!payload.recipientUserId.trim()) {
    invalid(
      "A grant must identify the particular recipient permitted to exercise it.",
    );
  }
  if (!payload.reason.trim() || payload.reason.length > 1000) {
    invalid("Privileged access requires a documented reason.");
  }
  if (!Number.isFinite(payload.durationMs) || payload.durationMs <= 0) {
    invalid("Privileged access requires a positive duration.");
  }
  if (
    policy.maxGrantDurationMs !== null &&
    payload.durationMs > policy.maxGrantDurationMs
  ) {
    invalid(
      `Category ${payload.category} access cannot exceed its approved maximum duration.`,
    );
  }
  if (policy.requiresCase && !payload.caseId?.trim()) {
    invalid(
      `Category ${payload.category} access is limited to a specific case.`,
    );
  }
  return Object.freeze({
    category: payload.category,
    target: payload.target,
    recipientUserId: payload.recipientUserId.trim(),
    caseId: payload.caseId ? payload.caseId.trim() : null,
    durationMs: payload.durationMs,
    reason: payload.reason.trim(),
  });
}

export function buildPrivilegedAccessPayload(
  payload: PrivilegedAccessPayload,
): PrivilegedAccessPayload {
  return validatePrivilegedPayload(payload);
}

async function validateAccessContext(
  payload: Pick<
    PrivilegedAccessPayload,
    "target" | "caseId" | "recipientUserId"
  >,
  requesterId: string,
  dependencies: PrivilegedAccessDependencies,
  reviewerId?: string,
  emergency = false,
) {
  const capability = emergency
    ? "emergency_access.invoke"
    : "privileged_access.request";
  const actors = new Set([requesterId, payload.recipientUserId]);
  const context = payload.caseId
    ? await dependencies.caseStatusReader?.getCaseContext(
        payload.caseId,
        payload.target,
      )
    : null;
  if (payload.caseId && !context) invalid("The referenced case was not found.");
  if (context && !context.open)
    conflict("The referenced case is no longer open.");
  if (context && !context.related)
    forbidden("The case is unrelated to the protected target.");
  if (reviewerId && context?.investigator === reviewerId)
    forbidden("The assigned investigator cannot independently review access.");
  for (const id of actors) {
    const actor = await resolveStaffCapabilities(id, {
      ...dependencies,
      at: dependencies.now?.(),
    });
    if (!actor.capabilityCodes.includes(capability))
      forbidden("The requester or recipient lacks current authorization.");
    if (
      actor.staff?.roles.includes("support_specialist") &&
      context?.investigator !== id
    )
      forbidden("Support access requires an assigned case.");
  }
}

/**
 * Step 1: an authorized requester (PO/PA/TSO, or SS with a legitimate support
 * case) asks for time-bound access for a named recipient.
 */
export async function requestPrivilegedLearnerDataAccess(
  input: Readonly<{
    requestId?: string;
    requestedByUserId: string;
    target: ProtectedTarget;
    recipientUserId: string;
    category: LearnerDataCategory;
    caseId: string | null;
    durationMs: number;
    reason: string;
    conflictedUserIds?: readonly string[];
  }>,
  dependencies: PrivilegedAccessDependencies,
) {
  const requester = await resolveStaffCapabilities(input.requestedByUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: dependencies.now?.(),
  });
  if (!requester.capabilityCodes.includes("privileged_access.request")) {
    forbidden("The requester is not authorized to request privileged access.");
  }
  if (
    requester.staff?.roles.includes("support_specialist") &&
    !input.caseId?.trim()
  ) {
    forbidden("Support access requires an assigned case.");
  }
  const payload = validatePrivilegedPayload({
    category: input.category,
    target: input.target,
    recipientUserId: input.recipientUserId,
    caseId: input.caseId,
    durationMs: input.durationMs,
    reason: input.reason,
  });
  await validateAccessContext(payload, input.requestedByUserId, dependencies);
  const request = await requestApprovalForAccess(payload, input, dependencies);
  return { request, payload };
}

async function requestApprovalForAccess(
  payload: PrivilegedAccessPayload,
  input: Readonly<{
    requestId?: string;
    requestedByUserId: string;
    conflictedUserIds?: readonly string[];
  }>,
  dependencies: PrivilegedAccessDependencies,
) {
  try {
    return await requestApproval(
      {
        id: input.requestId,
        actionType: "privileged_learner_data_access",
        summary: `Privileged learner-data access (Category ${payload.category}) for ${payload.recipientUserId}`,
        reason: payload.reason,
        targetType: "learner_data",
        targetId: payload.target.learnerUserId,
        targetVersion: null,
        scope: `category:${payload.category}${payload.caseId ? `:case:${payload.caseId}` : ""}`,
        payload,
        requesterUserId: input.requestedByUserId,
        subjectUserIds: [payload.recipientUserId],
        conflictedUserIds: input.conflictedUserIds ?? [],
      },
      {
        approvals: dependencies.approvals,
        staff: dependencies.staff,
        catalog: dependencies.catalog,
        now: dependencies.now,
      },
    );
  } catch (error) {
    mapApprovalError(error);
  }
}

/** Step 2: an independent authorized approver decides the request. */
export async function decidePrivilegedLearnerDataAccess(
  input: Readonly<{
    requestId: string;
    decision: "approved" | "rejected";
    approverUserId: string;
    note?: string;
  }>,
  dependencies: PrivilegedAccessDependencies,
) {
  const approver = await resolveStaffCapabilities(input.approverUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: dependencies.now?.(),
  });
  if (!approver.capabilityCodes.includes("privileged_access.approve")) {
    forbidden(
      "The actor does not hold the specific capability required to approve privileged access.",
    );
  }
  const request = await dependencies.approvals.findById(input.requestId);
  if (!request || request.actionType !== "privileged_learner_data_access")
    notFound("The privileged access request was not found.");
  if (input.decision === "approved") {
    const payload = validatePrivilegedPayload(
      request.payload as unknown as PrivilegedAccessPayload,
    );
    await validateAccessContext(
      payload,
      request.requesterUserId,
      dependencies,
      input.approverUserId,
    );
  }
  return decideApproval(input, {
    approvals: dependencies.approvals,
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    now: dependencies.now,
  });
}

/**
 * Step 3: explicit authorized execution. Only the named recipient receives the
 * grant; approval never grants access to the approver or other staff.
 */
export async function executePrivilegedLearnerDataAccessGrant(
  input: Readonly<{
    approvalRequestId: string;
    executorUserId: string;
    payload?: PrivilegedAccessPayload;
  }>,
  dependencies: PrivilegedAccessDependencies,
): Promise<PrivilegedAccessGrant> {
  const stored = await dependencies.approvals.findById(input.approvalRequestId);
  if (!stored) notFound("The approval request was not found.");
  const payload = validatePrivilegedPayload(
    input.payload ?? (stored.payload as unknown as PrivilegedAccessPayload),
  );
  const approvalDependencies = {
    approvals: dependencies.approvals,
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    now: dependencies.now,
  };
  let approval: Awaited<ReturnType<typeof requireApprovedExecution>>;
  try {
    approval = await requireApprovedExecution(
      {
        approvalRequestId: input.approvalRequestId,
        executorUserId: input.executorUserId,
        actionType: "privileged_learner_data_access",
        targetType: "learner_data",
        targetId: payload.target.learnerUserId,
        targetVersion: null,
        scope: `category:${payload.category}${payload.caseId ? `:case:${payload.caseId}` : ""}`,
        payload,
      },
      approvalDependencies,
    );
  } catch (error) {
    mapApprovalError(error);
  }
  if (!approval.decidedByUserId) {
    conflict("The approval has no recorded approver.");
  }
  const approver = await resolveStaffCapabilities(approval.decidedByUserId, {
    ...dependencies,
    at: dependencies.now?.(),
  });
  if (!approver.capabilityCodes.includes("privileged_access.approve"))
    forbidden("The approver is no longer authorized.");
  await validateAccessContext(
    payload,
    approval.requesterUserId,
    dependencies,
    approval.decidedByUserId,
  );
  const now = dependencies.now?.() ?? new Date();
  let grant: PrivilegedAccessGrant;
  try {
    grant = createPrivilegedAccessGrant({
      id: randomUUID(),
      category: payload.category,
      target: payload.target,
      recipientUserId: payload.recipientUserId,
      requestedByUserId: approval.requesterUserId,
      approverUserId: approval.decidedByUserId,
      approvalRequestId: approval.id,
      caseId: payload.caseId,
      reason: payload.reason,
      grantedAt: now,
      expiresAt: new Date(now.getTime() + payload.durationMs),
    });
  } catch (error) {
    if (error instanceof PrivilegedAccessInvariantError) invalid(error.message);
    throw error;
  }
  await dependencies.repository.insertGrant(grant);
  await markApprovalExecutedRecord(
    approval,
    { executedByUserId: input.executorUserId },
    approvalDependencies,
  );
  return grant;
}

export async function revokePrivilegedAccessGrantById(
  input: Readonly<{
    grantId: string;
    revokedByUserId: string;
    reason: string;
  }>,
  dependencies: PrivilegedAccessDependencies,
): Promise<PrivilegedAccessGrant> {
  const actor = await resolveStaffCapabilities(input.revokedByUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: dependencies.now?.(),
  });
  if (
    !actor.capabilityCodes.includes("privileged_access.approve") &&
    !actor.capabilityCodes.includes("privileged_access.request")
  ) {
    forbidden("The actor is not authorized to revoke privileged access.");
  }
  const grant = await dependencies.repository.findGrantById(input.grantId);
  if (!grant) notFound("The privileged access grant was not found.");
  let revoked: PrivilegedAccessGrant;
  try {
    revoked = revokePrivilegedAccessGrant(grant, {
      at: dependencies.now?.() ?? new Date(),
      revokedByUserId: input.revokedByUserId,
      reason: input.reason,
    });
  } catch (error) {
    if (error instanceof PrivilegedAccessInvariantError)
      conflict(error.message);
    throw error;
  }
  const saved = await dependencies.repository.saveGrant(
    revoked,
    grant.revision,
  );
  if (!saved)
    conflict("The privileged access grant changed during revocation.");
  return revoked;
}

/**
 * Revalidates a protected data request on every call: grant status, expiry,
 * recipient, category, case status and permitted operation. Delayed background
 * processing never extends access beyond expiration.
 */
export async function authorizePrivilegedLearnerDataAccess(
  input: Readonly<{
    grantId: string;
    target: ProtectedTarget;
    actorUserId: string;
    category: LearnerDataCategory;
    operation: "view" | "modify" | "delete" | "download" | "export" | "share";
    at?: Date;
  }>,
  dependencies: PrivilegedAccessDependencies,
) {
  const grant = await dependencies.repository.findGrantById(input.grantId);
  const at = input.at ?? dependencies.now?.() ?? new Date();
  const recipient = await resolveStaffCapabilities(input.actorUserId, {
    ...dependencies,
    at,
  });
  let caseStatus: "open" | "closed" | null = null;
  if (grant?.caseId && grant.target) {
    const context = await dependencies.caseStatusReader?.getCaseContext(
      grant.caseId,
      grant.target,
    );
    if (
      !context?.related ||
      !context.open ||
      context.investigator === grant.approverUserId ||
      (recipient.staff?.roles.includes("support_specialist") &&
        context.investigator !== input.actorUserId)
    )
      return { allowed: false, reason: "case-not-open" } as const;
    caseStatus = "open";
  }
  const decision = evaluatePrivilegedAccess(grant, {
    at,
    actorUserId: input.actorUserId,
    category: input.category,
    target: input.target,
    operation: input.operation,
    caseStatus,
  });
  if (!decision.allowed) return decision;
  if (
    !recipient.capabilityCodes.includes("privileged_access.request") ||
    (recipient.staff?.roles.includes("support_specialist") && !grant?.caseId)
  )
    return { allowed: false, reason: "operation-prohibited" } as const;
  return decision;
}

export type EmergencyAccessPayload = Readonly<{
  target: ProtectedTarget;
  recipientUserId: string;
  category: LearnerDataCategory;
  caseId: string | null;
  durationMs: number;
  reason: string;
  scope: string;
}>;

export async function invokeEmergencyAccess(
  input: Readonly<
    EmergencyAccessPayload & { invokerUserId: string; grantId?: string }
  >,
  dependencies: PrivilegedAccessDependencies,
): Promise<EmergencyAccessGrant> {
  const invoker = await resolveStaffCapabilities(input.invokerUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: dependencies.now?.(),
  });
  if (!invoker.capabilityCodes.includes("emergency_access.invoke")) {
    forbidden("The actor is not authorized to invoke emergency access.");
  }
  if (input.category === "F") {
    forbidden("Category F is prohibited even during an emergency.");
  }
  await validateAccessContext(
    input,
    input.invokerUserId,
    dependencies,
    undefined,
    true,
  );
  const now = dependencies.now?.() ?? new Date();
  let grant: EmergencyAccessGrant;
  try {
    grant = createEmergencyAccessGrant({
      id: input.grantId ?? randomUUID(),
      invokerUserId: input.invokerUserId,
      target: input.target,
      recipientUserId: input.recipientUserId,
      category: input.category,
      caseId: input.caseId,
      reason: input.reason,
      scope: input.scope,
      grantedAt: now,
      expiresAt: new Date(now.getTime() + input.durationMs),
    });
  } catch (error) {
    if (error instanceof PrivilegedAccessInvariantError) invalid(error.message);
    throw error;
  }
  await dependencies.repository.insertEmergencyGrant(grant);
  return grant;
}

export async function reviewEmergencyAccessById(
  input: Readonly<{
    grantId: string;
    reviewerUserId: string;
    decision: "upheld" | "modified" | "overturned";
    notes: string;
  }>,
  dependencies: PrivilegedAccessDependencies,
): Promise<EmergencyAccessGrant> {
  const reviewer = await resolveStaffCapabilities(input.reviewerUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: dependencies.now?.(),
  });
  if (!reviewer.capabilityCodes.includes("emergency_access.review")) {
    forbidden(
      "Only an independent authorized Platform Owner or Auditor may review emergency access.",
    );
  }
  const grant = await dependencies.repository.findEmergencyGrantById(
    input.grantId,
  );
  if (!grant) notFound("The emergency access grant was not found.");
  if (grant.caseId && grant.target) {
    const context = await dependencies.caseStatusReader?.getCaseContext(
      grant.caseId,
      grant.target,
    );
    if (!context?.related || context.investigator === input.reviewerUserId)
      forbidden(
        "Independent review requires the related case and an independent reviewer.",
      );
  }
  let reviewed: EmergencyAccessGrant;
  try {
    reviewed = reviewEmergencyAccess(grant, {
      at: dependencies.now?.() ?? new Date(),
      reviewerUserId: input.reviewerUserId,
      decision: input.decision,
      notes: input.notes,
    });
  } catch (error) {
    if (error instanceof PrivilegedAccessInvariantError) {
      if (
        error.message.includes("cannot review their own") ||
        error.message.includes("independently")
      ) {
        forbidden(error.message);
      }
      if (error.message.includes("already")) conflict(error.message);
      invalid(error.message);
    }
    throw error;
  }
  const saved = await dependencies.repository.saveEmergencyGrant(
    reviewed,
    grant.revision,
  );
  if (!saved) conflict("The emergency access grant changed during review.");
  return reviewed;
}

export async function revokeEmergencyAccessById(
  input: Readonly<{
    grantId: string;
    revokedByUserId: string;
    reason: string;
  }>,
  dependencies: PrivilegedAccessDependencies,
): Promise<EmergencyAccessGrant> {
  const actor = await resolveStaffCapabilities(input.revokedByUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: dependencies.now?.(),
  });
  if (
    !actor.capabilityCodes.includes("emergency_access.invoke") &&
    !actor.capabilityCodes.includes("emergency_access.review")
  ) {
    forbidden("The actor is not authorized to revoke emergency access.");
  }
  const grant = await dependencies.repository.findEmergencyGrantById(
    input.grantId,
  );
  if (!grant) notFound("The emergency access grant was not found.");
  let revoked: EmergencyAccessGrant;
  try {
    revoked = revokeEmergencyAccessGrant(grant, {
      at: dependencies.now?.() ?? new Date(),
      revokedByUserId: input.revokedByUserId,
      reason: input.reason,
    });
  } catch (error) {
    if (error instanceof PrivilegedAccessInvariantError)
      conflict(error.message);
    throw error;
  }
  const saved = await dependencies.repository.saveEmergencyGrant(
    revoked,
    grant.revision,
  );
  if (!saved) conflict("The emergency access grant changed during revocation.");
  return revoked;
}

export async function evaluateEmergencyAccessGrant(
  input: Readonly<{
    grantId: string;
    target: ProtectedTarget;
    actorUserId: string;
    category: LearnerDataCategory;
    at?: Date;
  }>,
  dependencies: PrivilegedAccessDependencies,
) {
  const grant = await dependencies.repository.findEmergencyGrantById(
    input.grantId,
  );
  if (!grant) return { allowed: false, reason: "revoked" } as const;
  const recipient = await resolveStaffCapabilities(
    input.actorUserId,
    dependencies,
  );
  let caseStatus: "open" | "closed" | null = null;
  if (grant?.caseId && grant.target) {
    const context = await dependencies.caseStatusReader?.getCaseContext(
      grant.caseId,
      grant.target,
    );
    if (
      !context?.related ||
      !context.open ||
      context.investigator === grant.retrospectiveReview.reviewerUserId ||
      (recipient.staff?.roles.includes("support_specialist") &&
        context.investigator !== input.actorUserId)
    )
      return { allowed: false, reason: "case-not-open" } as const;
    caseStatus = "open";
  }
  const decision = evaluateEmergencyAccess(grant, {
    at: input.at ?? dependencies.now?.() ?? new Date(),
    actorUserId: input.actorUserId,
    category: input.category,
    target: input.target,
    caseStatus,
  });
  if (!decision.allowed) return decision;
  if (!recipient.capabilityCodes.includes("emergency_access.invoke"))
    return { allowed: false, reason: "operation-prohibited" } as const;
  return decision;
}

export function listOutstandingEmergencyReviews(
  grants: readonly EmergencyAccessGrant[],
): readonly EmergencyAccessGrant[] {
  return grants.filter((grant) => isEmergencyAccessReviewOutstanding(grant));
}
