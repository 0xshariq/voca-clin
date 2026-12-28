export const auditFindingSeverities = [
  "low",
  "medium",
  "high",
  "critical",
] as const;
export type AuditFindingSeverity = (typeof auditFindingSeverities)[number];

export const auditFindingSources = [
  "manual",
  "integrity-failure",
  "review-trigger",
] as const;
export type AuditFindingSource = (typeof auditFindingSources)[number];

export const auditFindingStatuses = [
  "open",
  "corrective-action-recorded",
  "resolved",
] as const;
export type AuditFindingStatus = (typeof auditFindingStatuses)[number];

export type AuditCorrectiveAction = Readonly<{
  id: string;
  description: string;
  recordedByUserId: string;
  recordedAt: Date;
  completedByUserId: string | null;
  completedAt: Date | null;
  verifiedByUserId: string | null;
  verifiedAt: Date | null;
  verificationNote: string | null;
}>;

export type AuditFinding = Readonly<{
  id: string;
  title: string;
  description: string;
  severity: AuditFindingSeverity;
  source: AuditFindingSource;
  relatedCheckpointId: string | null;
  createdByUserId: string;
  createdAt: Date;
  status: AuditFindingStatus;
  correctiveActions: readonly AuditCorrectiveAction[];
  revision: number;
}>;

export class AuditFindingInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuditFindingInvariantError";
  }
}

function bounded(value: string, max: number, label: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) {
    throw new AuditFindingInvariantError(
      `${label} must be non-empty and at most ${max} characters.`,
    );
  }
  return trimmed;
}

export function createAuditFinding(
  input: Readonly<{
    id: string;
    title: string;
    description: string;
    severity: AuditFindingSeverity;
    source: AuditFindingSource;
    relatedCheckpointId?: string | null;
    createdByUserId: string;
    createdAt: Date;
  }>,
): AuditFinding {
  if (!input.id.trim() || !input.createdByUserId.trim()) {
    throw new AuditFindingInvariantError(
      "A finding requires valid identifiers.",
    );
  }
  if (!auditFindingSeverities.includes(input.severity)) {
    throw new AuditFindingInvariantError(
      "The finding severity is not approved.",
    );
  }
  if (!auditFindingSources.includes(input.source)) {
    throw new AuditFindingInvariantError("The finding source is not approved.");
  }
  if (Number.isNaN(input.createdAt.getTime())) {
    throw new AuditFindingInvariantError("A finding requires a valid time.");
  }
  return Object.freeze({
    id: input.id,
    title: bounded(input.title, 200, "Finding title"),
    description: bounded(input.description, 4000, "Finding description"),
    severity: input.severity,
    source: input.source,
    relatedCheckpointId: input.relatedCheckpointId ?? null,
    createdByUserId: input.createdByUserId,
    createdAt: new Date(input.createdAt.getTime()),
    status: "open" as const,
    correctiveActions: Object.freeze([]),
    revision: 1,
  });
}

export function recordAuditCorrectiveAction(
  finding: AuditFinding,
  input: Readonly<{
    id: string;
    description: string;
    actorUserId: string;
    at: Date;
  }>,
): AuditFinding {
  if (finding.correctiveActions.some((action) => action.id === input.id)) {
    throw new AuditFindingInvariantError(
      "The corrective action already exists on this finding.",
    );
  }
  const action: AuditCorrectiveAction = Object.freeze({
    id: input.id,
    description: bounded(input.description, 2000, "Corrective action"),
    recordedByUserId: input.actorUserId,
    recordedAt: new Date(input.at.getTime()),
    completedByUserId: null,
    completedAt: null,
    verifiedByUserId: null,
    verifiedAt: null,
    verificationNote: null,
  });
  return Object.freeze({
    ...finding,
    status: "corrective-action-recorded" as const,
    correctiveActions: Object.freeze([...finding.correctiveActions, action]),
    revision: finding.revision + 1,
  });
}

export function completeAuditCorrectiveAction(
  finding: AuditFinding,
  input: Readonly<{ actionId: string; actorUserId: string; at: Date }>,
): AuditFinding {
  const action = finding.correctiveActions.find(
    (entry) => entry.id === input.actionId,
  );
  if (!action) {
    throw new AuditFindingInvariantError(
      "The corrective action was not found.",
    );
  }
  if (action.completedAt) {
    throw new AuditFindingInvariantError(
      "The corrective action is already marked complete.",
    );
  }
  const updated = finding.correctiveActions.map((entry) =>
    entry.id === input.actionId
      ? Object.freeze({
          ...entry,
          completedByUserId: input.actorUserId,
          completedAt: new Date(input.at.getTime()),
        })
      : entry,
  );
  return Object.freeze({
    ...finding,
    correctiveActions: Object.freeze(updated),
    revision: finding.revision + 1,
  });
}

/**
 * Verification of a completed corrective action is an independent Auditor
 * operation: the verifier cannot be the actor who recorded or completed it,
 * and verification never modifies the underlying business or audit records.
 */
export function verifyAuditCorrectiveAction(
  finding: AuditFinding,
  input: Readonly<{
    actionId: string;
    verifierUserId: string;
    note: string;
    at: Date;
  }>,
): AuditFinding {
  const action = finding.correctiveActions.find(
    (entry) => entry.id === input.actionId,
  );
  if (!action) {
    throw new AuditFindingInvariantError(
      "The corrective action was not found.",
    );
  }
  if (!action.completedAt) {
    throw new AuditFindingInvariantError(
      "A corrective action must be completed before it can be verified.",
    );
  }
  if (action.verifiedAt) {
    throw new AuditFindingInvariantError(
      "The corrective action is already verified.",
    );
  }
  if (
    input.verifierUserId === action.recordedByUserId ||
    input.verifierUserId === action.completedByUserId
  ) {
    throw new AuditFindingInvariantError(
      "Corrective-action verification must be independent of the actor responsible for completing the corrective action.",
    );
  }
  const updated = finding.correctiveActions.map((entry) =>
    entry.id === input.actionId
      ? Object.freeze({
          ...entry,
          verifiedByUserId: input.verifierUserId,
          verifiedAt: new Date(input.at.getTime()),
          verificationNote: bounded(
            input.note,
            1000,
            "Corrective-action verification note",
          ),
        })
      : entry,
  );
  const allVerified = updated.every((entry) =>
    entry.completedAt === null ? true : entry.verifiedAt !== null,
  );
  return Object.freeze({
    ...finding,
    correctiveActions: Object.freeze(updated),
    status:
      allVerified && updated.length > 0
        ? ("resolved" as const)
        : finding.status,
    revision: finding.revision + 1,
  });
}

export const reviewFlagTriggers = [
  "emergency-access",
  "privileged-category-grant",
  "audit-integrity-failure",
  "repeated-denied-privileged-access",
  "high-impact-approval-or-override",
  "owner-admin-role-change",
] as const;
export type ReviewFlagTrigger = (typeof reviewFlagTriggers)[number];

export const reviewFlagLabels: Readonly<Record<ReviewFlagTrigger, string>> = {
  "emergency-access": "Emergency access",
  "privileged-category-grant": "Privileged category C–F grant",
  "audit-integrity-failure": "Audit integrity failure",
  "repeated-denied-privileged-access":
    "Three or more denied privileged-access attempts within one hour",
  "high-impact-approval-or-override": "High-impact approval or override",
  "owner-admin-role-change":
    "Staff role change involving Platform Owner or Platform Admin",
};

export type AuditReviewFlag = Readonly<{
  id: string;
  trigger: ReviewFlagTrigger;
  summary: string;
  dedupeKey: string;
  relatedAuditRecordIds: readonly string[];
  actorUserId: string | null;
  createdAt: Date;
  status: "open" | "acknowledged" | "dismissed";
}>;
