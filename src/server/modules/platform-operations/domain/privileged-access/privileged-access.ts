export const learnerDataCategories = ["A", "B", "C", "D", "E", "F"] as const;
export type LearnerDataCategory = (typeof learnerDataCategories)[number];

export type LearnerDataCategoryPolicy = Readonly<{
  category: LearnerDataCategory;
  classification: string;
  release1Boundary: string;
  maxGrantDurationMs: number | null;
  permittedOperations: readonly "view"[];
  requiresCase: boolean;
  unavailableInRelease1: boolean;
}>;

const hour = 60 * 60 * 1000;

export const learnerDataCategoryPolicies: Readonly<
  Record<LearnerDataCategory, LearnerDataCategoryPolicy>
> = {
  A: {
    category: "A",
    classification: "Aggregated and appropriately de-identified data",
    release1Boundary: "Available through authorized reporting",
    maxGrantDurationMs: null,
    permittedOperations: ["view"],
    requiresCase: false,
    unavailableInRelease1: false,
  },
  B: {
    category: "B",
    classification: "Account and profile identifiers",
    release1Boundary: "Minimum necessary routine operational access",
    maxGrantDurationMs: 24 * hour,
    permittedOperations: ["view"],
    requiresCase: false,
    unavailableInRelease1: false,
  },
  C: {
    category: "C",
    classification:
      "Learning activity, enrolments, progress, goals and attempt metadata",
    release1Boundary: "Case-specific privileged access",
    maxGrantDurationMs: 72 * hour,
    permittedOperations: ["view"],
    requiresCase: true,
    unavailableInRelease1: false,
  },
  D: {
    category: "D",
    classification: "Assessment responses, results and credential records",
    release1Boundary: "More restrictive case-specific privileged access",
    maxGrantDurationMs: 24 * hour,
    permittedOperations: ["view"],
    requiresCase: true,
    unavailableInRelease1: false,
  },
  E: {
    category: "E",
    classification:
      "Trust & Safety case files, evidence references and communications",
    release1Boundary: "Case-scoped access for the relevant open case",
    maxGrantDurationMs: 7 * 24 * hour,
    permittedOperations: ["view"],
    requiresCase: true,
    unavailableInRelease1: false,
  },
  F: {
    category: "F",
    classification: "Private recordings, transcripts and media",
    release1Boundary: "Unavailable in Release 1",
    maxGrantDurationMs: null,
    permittedOperations: [],
    requiresCase: true,
    unavailableInRelease1: true,
  },
};

export const privilegedAccessStatuses = [
  "active",
  "revoked",
  "expired",
] as const;
export type PrivilegedAccessStatus = (typeof privilegedAccessStatuses)[number];

export type ProtectedTarget = Readonly<{
  learnerUserId: string;
  organizationId: string | null;
  resourceId: string;
}>;

function validTarget(
  target: ProtectedTarget | undefined,
): target is ProtectedTarget {
  return Boolean(
    target &&
      typeof target.learnerUserId === "string" &&
      target.learnerUserId.trim() &&
      typeof target.resourceId === "string" &&
      target.resourceId.trim() &&
      (target.organizationId === null ||
        (typeof target.organizationId === "string" &&
          target.organizationId.trim())),
  );
}

function matchesTarget(
  granted: ProtectedTarget | undefined,
  requested: ProtectedTarget,
) {
  return (
    validTarget(granted) &&
    validTarget(requested) &&
    granted.learnerUserId === requested.learnerUserId &&
    granted.organizationId === requested.organizationId &&
    granted.resourceId === requested.resourceId
  );
}

export type PrivilegedAccessGrant = Readonly<{
  id: string;
  category: LearnerDataCategory;
  target: ProtectedTarget;
  recipientUserId: string;
  requestedByUserId: string;
  approverUserId: string;
  approvalRequestId: string;
  caseId: string | null;
  reason: string;
  grantedAt: Date;
  expiresAt: Date;
  status: PrivilegedAccessStatus;
  revokedAt: Date | null;
  revokedByUserId: string | null;
  revokedReason: string | null;
  revision: number;
}>;

export class PrivilegedAccessInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PrivilegedAccessInvariantError";
  }
}

export function createPrivilegedAccessGrant(
  input: Readonly<{
    id: string;
    category: LearnerDataCategory;
    target: ProtectedTarget;
    recipientUserId: string;
    requestedByUserId: string;
    approverUserId: string;
    approvalRequestId: string;
    caseId: string | null;
    reason: string;
    grantedAt: Date;
    expiresAt: Date;
  }>,
): PrivilegedAccessGrant {
  if (!validTarget(input.target) || input.category === "A") {
    throw new PrivilegedAccessInvariantError(
      "Individual access requires an exact protected target and category B–E.",
    );
  }
  const policy = learnerDataCategoryPolicies[input.category];
  if (!policy) {
    throw new PrivilegedAccessInvariantError(
      "A privileged access grant requires an approved data category.",
    );
  }
  if (policy.unavailableInRelease1) {
    throw new PrivilegedAccessInvariantError(
      "Category F data is unavailable in Release 1 regardless of staff seniority.",
    );
  }
  if (!input.id.trim() || !input.recipientUserId.trim()) {
    throw new PrivilegedAccessInvariantError(
      "A grant must identify the particular recipient permitted to exercise it.",
    );
  }
  if (!input.requestedByUserId.trim() || !input.approverUserId.trim()) {
    throw new PrivilegedAccessInvariantError(
      "A grant requires a requester and an independent approver.",
    );
  }
  if (input.requestedByUserId === input.approverUserId) {
    throw new PrivilegedAccessInvariantError(
      "One individual cannot both request and approve privileged access.",
    );
  }
  if (!input.approvalRequestId.trim()) {
    throw new PrivilegedAccessInvariantError(
      "Privileged access requires an approved approval request reference.",
    );
  }
  if (!input.reason.trim() || input.reason.length > 1000) {
    throw new PrivilegedAccessInvariantError(
      "Privileged access requires a documented reason.",
    );
  }
  if (policy.requiresCase && (!input.caseId || !input.caseId.trim())) {
    throw new PrivilegedAccessInvariantError(
      `Category ${input.category} access is limited to a specific case.`,
    );
  }
  if (
    Number.isNaN(input.grantedAt.getTime()) ||
    Number.isNaN(input.expiresAt.getTime())
  ) {
    throw new PrivilegedAccessInvariantError(
      "Privileged access timestamps must be valid.",
    );
  }
  const duration = input.expiresAt.getTime() - input.grantedAt.getTime();
  if (duration <= 0) {
    throw new PrivilegedAccessInvariantError(
      "Privileged access must expire after it is granted.",
    );
  }
  if (
    policy.maxGrantDurationMs !== null &&
    duration > policy.maxGrantDurationMs
  ) {
    throw new PrivilegedAccessInvariantError(
      `Category ${input.category} access cannot exceed its approved maximum duration.`,
    );
  }
  return Object.freeze({
    id: input.id,
    category: input.category,
    target: Object.freeze({ ...input.target }),
    recipientUserId: input.recipientUserId,
    requestedByUserId: input.requestedByUserId,
    approverUserId: input.approverUserId,
    approvalRequestId: input.approvalRequestId,
    caseId: input.caseId ? input.caseId.trim() : null,
    reason: input.reason.trim(),
    grantedAt: new Date(input.grantedAt.getTime()),
    expiresAt: new Date(input.expiresAt.getTime()),
    status: "active" as const,
    revokedAt: null,
    revokedByUserId: null,
    revokedReason: null,
    revision: 1,
  });
}

export type PrivilegedAccessEvaluation = Readonly<{
  allowed: boolean;
  reason:
    | "allowed"
    | "expired"
    | "revoked"
    | "target-mismatch"
    | "recipient-mismatch"
    | "category-mismatch"
    | "category-unavailable"
    | "case-required"
    | "case-not-open"
    | "operation-prohibited";
}>;

/**
 * Revalidated on every protected request. Background processing never extends
 * access beyond its expiration.
 */
export function evaluatePrivilegedAccess(
  grant: PrivilegedAccessGrant | null,
  input: Readonly<{
    at: Date;
    target: ProtectedTarget;
    actorUserId: string;
    category: LearnerDataCategory;
    operation: "view" | "modify" | "delete" | "download" | "export" | "share";
    caseStatus?: "open" | "closed" | null;
  }>,
): PrivilegedAccessEvaluation {
  if (!grant) {
    return Object.freeze({ allowed: false, reason: "revoked" });
  }
  const policy = learnerDataCategoryPolicies[input.category];
  if (!policy || policy.unavailableInRelease1) {
    return Object.freeze({ allowed: false, reason: "category-unavailable" });
  }
  if (grant.status === "revoked") {
    return Object.freeze({ allowed: false, reason: "revoked" });
  }
  const requiresCase =
    learnerDataCategoryPolicies[grant.category]?.requiresCase === true;
  if (requiresCase && !grant.caseId) {
    return Object.freeze({ allowed: false, reason: "case-required" });
  }
  if (requiresCase && input.caseStatus !== "open") {
    return Object.freeze({ allowed: false, reason: "case-not-open" });
  }
  if (
    input.at.getTime() >= grant.expiresAt.getTime() ||
    grant.status === "expired"
  ) {
    return Object.freeze({ allowed: false, reason: "expired" });
  }
  if (grant.recipientUserId !== input.actorUserId) {
    return Object.freeze({ allowed: false, reason: "recipient-mismatch" });
  }
  if (grant.category !== input.category) {
    return Object.freeze({ allowed: false, reason: "category-mismatch" });
  }
  if (
    !policy.permittedOperations.includes("view") ||
    input.operation !== "view"
  ) {
    return Object.freeze({ allowed: false, reason: "operation-prohibited" });
  }
  if (
    !matchesTarget(grant.target, input.target) ||
    input.at < grant.grantedAt ||
    grant.category === "A"
  ) {
    return Object.freeze({ allowed: false, reason: "target-mismatch" });
  }
  return Object.freeze({ allowed: true, reason: "allowed" });
}

export function revokePrivilegedAccessGrant(
  grant: PrivilegedAccessGrant,
  input: Readonly<{ at: Date; revokedByUserId: string; reason: string }>,
): PrivilegedAccessGrant {
  if (grant.status === "revoked") {
    throw new PrivilegedAccessInvariantError(
      "The privileged access grant is already revoked.",
    );
  }
  if (!input.reason.trim() || input.reason.length > 500) {
    throw new PrivilegedAccessInvariantError(
      "Revoking privileged access requires a documented reason.",
    );
  }
  return Object.freeze({
    ...grant,
    status: "revoked" as const,
    revokedAt: new Date(input.at.getTime()),
    revokedByUserId: input.revokedByUserId,
    revokedReason: input.reason.trim(),
    revision: grant.revision + 1,
  });
}

export const emergencyAccessMaxDurationMs = 4 * hour;
export const emergencyAccessReviewWindowMs = 24 * hour;

export type EmergencyAccessRetrospectiveReview = Readonly<{
  dueAt: Date;
  status: "pending" | "completed";
  reviewerUserId: string | null;
  decision: "upheld" | "modified" | "overturned" | null;
  decidedAt: Date | null;
  notes: string | null;
}>;

export type EmergencyAccessGrant = Readonly<{
  id: string;
  invokerUserId: string;
  target: ProtectedTarget;
  recipientUserId: string;
  category: LearnerDataCategory;
  caseId: string | null;
  reason: string;
  scope: string;
  grantedAt: Date;
  expiresAt: Date;
  status: PrivilegedAccessStatus;
  revokedAt: Date | null;
  revokedByUserId: string | null;
  revokedReason: string | null;
  retrospectiveReview: EmergencyAccessRetrospectiveReview;
  revision: number;
}>;

export function createEmergencyAccessGrant(
  input: Readonly<{
    id: string;
    invokerUserId: string;
    target: ProtectedTarget;
    recipientUserId: string;
    category: LearnerDataCategory;
    caseId: string | null;
    reason: string;
    scope: string;
    grantedAt: Date;
    expiresAt: Date;
  }>,
): EmergencyAccessGrant {
  if (!validTarget(input.target) || input.category === "A") {
    throw new PrivilegedAccessInvariantError(
      "Emergency access requires an exact protected target and category B–E.",
    );
  }
  const policy = learnerDataCategoryPolicies[input.category];
  if (!policy) {
    throw new PrivilegedAccessInvariantError(
      "Emergency access requires an approved data category.",
    );
  }
  if (policy.unavailableInRelease1 || input.category === "F") {
    throw new PrivilegedAccessInvariantError(
      "Category F is prohibited even during an emergency.",
    );
  }
  if (!input.id.trim() || !input.invokerUserId.trim()) {
    throw new PrivilegedAccessInvariantError(
      "Emergency access requires a valid invoker identity.",
    );
  }
  if (!input.recipientUserId.trim()) {
    throw new PrivilegedAccessInvariantError(
      "Emergency access must identify the particular recipient.",
    );
  }
  if (input.invokerUserId === input.recipientUserId) {
    throw new PrivilegedAccessInvariantError(
      "The invoker must not grant emergency access to themselves.",
    );
  }
  if (!input.reason.trim() || input.reason.length > 1000) {
    throw new PrivilegedAccessInvariantError(
      "Emergency access requires a mandatory documented reason.",
    );
  }
  if (!input.scope.trim() || input.scope.length > 500) {
    throw new PrivilegedAccessInvariantError(
      "Emergency access requires the minimum necessary scope.",
    );
  }
  if (policy.requiresCase && (!input.caseId || !input.caseId.trim())) {
    throw new PrivilegedAccessInvariantError(
      "This emergency access category is limited to a specific case.",
    );
  }
  if (
    Number.isNaN(input.grantedAt.getTime()) ||
    Number.isNaN(input.expiresAt.getTime())
  ) {
    throw new PrivilegedAccessInvariantError(
      "Emergency access timestamps must be valid.",
    );
  }
  const duration = input.expiresAt.getTime() - input.grantedAt.getTime();
  if (duration <= 0 || duration > emergencyAccessMaxDurationMs) {
    throw new PrivilegedAccessInvariantError(
      "Emergency access cannot exceed the approved four-hour maximum.",
    );
  }
  return Object.freeze({
    id: input.id,
    invokerUserId: input.invokerUserId,
    target: Object.freeze({ ...input.target }),
    recipientUserId: input.recipientUserId,
    category: input.category,
    caseId: input.caseId ? input.caseId.trim() : null,
    reason: input.reason.trim(),
    scope: input.scope.trim(),
    grantedAt: new Date(input.grantedAt.getTime()),
    expiresAt: new Date(input.expiresAt.getTime()),
    status: "active" as const,
    revokedAt: null,
    revokedByUserId: null,
    revokedReason: null,
    retrospectiveReview: Object.freeze({
      dueAt: new Date(
        input.grantedAt.getTime() + emergencyAccessReviewWindowMs,
      ),
      status: "pending" as const,
      reviewerUserId: null,
      decision: null,
      decidedAt: null,
      notes: null,
    }),
    revision: 1,
  });
}

export function evaluateEmergencyAccess(
  grant: EmergencyAccessGrant,
  input: Readonly<{
    at: Date;
    target: ProtectedTarget;
    actorUserId: string;
    category: LearnerDataCategory;
    caseStatus?: "open" | "closed" | null;
  }>,
): PrivilegedAccessEvaluation {
  if (grant.category === "F") {
    return Object.freeze({ allowed: false, reason: "category-unavailable" });
  }
  if (grant.status === "revoked") {
    return Object.freeze({ allowed: false, reason: "revoked" });
  }
  if (learnerDataCategoryPolicies[grant.category].requiresCase) {
    if (!grant.caseId) {
      return Object.freeze({ allowed: false, reason: "case-required" });
    }
    if (input.caseStatus !== "open") {
      return Object.freeze({ allowed: false, reason: "case-not-open" });
    }
  }
  if (
    input.at.getTime() >= grant.expiresAt.getTime() ||
    grant.status === "expired"
  ) {
    return Object.freeze({ allowed: false, reason: "expired" });
  }
  if (grant.recipientUserId !== input.actorUserId) {
    return Object.freeze({ allowed: false, reason: "recipient-mismatch" });
  }
  if (grant.category !== input.category) {
    return Object.freeze({ allowed: false, reason: "category-mismatch" });
  }
  if (
    !matchesTarget(grant.target, input.target) ||
    input.at < grant.grantedAt ||
    grant.category === "A"
  ) {
    return Object.freeze({ allowed: false, reason: "target-mismatch" });
  }
  return Object.freeze({ allowed: true, reason: "allowed" });
}

export function revokeEmergencyAccessGrant(
  grant: EmergencyAccessGrant,
  input: Readonly<{ at: Date; revokedByUserId: string; reason: string }>,
): EmergencyAccessGrant {
  if (grant.status === "revoked") {
    throw new PrivilegedAccessInvariantError(
      "The emergency access grant is already revoked.",
    );
  }
  if (!input.reason.trim()) {
    throw new PrivilegedAccessInvariantError(
      "Revoking emergency access requires a documented reason.",
    );
  }
  return Object.freeze({
    ...grant,
    status: "revoked" as const,
    revokedAt: new Date(input.at.getTime()),
    revokedByUserId: input.revokedByUserId,
    revokedReason: input.reason.trim(),
    revision: grant.revision + 1,
  });
}

export function reviewEmergencyAccess(
  grant: EmergencyAccessGrant,
  input: Readonly<{
    at: Date;
    reviewerUserId: string;
    decision: "upheld" | "modified" | "overturned";
    notes: string;
  }>,
): EmergencyAccessGrant {
  if (grant.retrospectiveReview.status === "completed") {
    throw new PrivilegedAccessInvariantError(
      "The retrospective review is already complete.",
    );
  }
  if (!input.reviewerUserId.trim()) {
    throw new PrivilegedAccessInvariantError(
      "An independent reviewer is required.",
    );
  }
  if (
    input.reviewerUserId === grant.invokerUserId ||
    input.reviewerUserId === grant.recipientUserId
  ) {
    throw new PrivilegedAccessInvariantError(
      "The invoker and recipient cannot review their own emergency access.",
    );
  }
  if (!input.notes.trim() || input.notes.length > 2000) {
    throw new PrivilegedAccessInvariantError(
      "The retrospective review requires documented notes.",
    );
  }
  if (Number.isNaN(input.at.getTime())) {
    throw new PrivilegedAccessInvariantError(
      "The retrospective review requires a valid time.",
    );
  }
  return Object.freeze({
    ...grant,
    retrospectiveReview: Object.freeze({
      ...grant.retrospectiveReview,
      status: "completed" as const,
      reviewerUserId: input.reviewerUserId,
      decision: input.decision,
      decidedAt: new Date(input.at.getTime()),
      notes: input.notes.trim(),
    }),
    revision: grant.revision + 1,
  });
}

export function isEmergencyAccessReviewOutstanding(
  grant: EmergencyAccessGrant,
): boolean {
  const review = grant.retrospectiveReview;
  if (review.status === "pending") return true;
  return (
    review.decidedAt !== null &&
    review.decidedAt.getTime() > review.dueAt.getTime()
  );
}
