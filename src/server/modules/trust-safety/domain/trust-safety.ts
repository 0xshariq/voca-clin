export const trustSafetyReportCategories = [
  "harassment_abuse",
  "content_intellectual_property",
  "examination_integrity",
  "privacy_data_misuse",
  "fraud_impersonation",
  "safety_wellbeing",
  "other",
] as const;
export type TrustSafetyReportCategory =
  (typeof trustSafetyReportCategories)[number];

export const trustSafetyCategoryLabels: Readonly<
  Record<TrustSafetyReportCategory, string>
> = {
  harassment_abuse: "Harassment and abuse",
  content_intellectual_property: "Content and intellectual-property policy",
  examination_integrity: "Examination integrity",
  privacy_data_misuse: "Privacy and data misuse",
  fraud_impersonation: "Fraud and impersonation",
  safety_wellbeing: "Safety and wellbeing",
  other: "Other",
};

export const trustSafetyReportSources = [
  "learner",
  "institution_user",
  "staff_recorded",
] as const;
export type TrustSafetyReportSource = (typeof trustSafetyReportSources)[number];

export const trustSafetyReportStatuses = [
  "received",
  "triaged",
  "linked-to-case",
  "dismissed",
] as const;
export type TrustSafetyReportStatus =
  (typeof trustSafetyReportStatuses)[number];

export type TrustSafetyReport = Readonly<{
  id: string;
  category: TrustSafetyReportCategory;
  source: TrustSafetyReportSource;
  reporterUserId: string | null;
  reporterOrganizationId: string | null;
  recordedByUserId: string | null;
  subjectReference: string;
  summary: string;
  status: TrustSafetyReportStatus;
  createdAt: Date;
  updatedAt: Date;
  revision: number;
}>;

export class TrustSafetyInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TrustSafetyInvariantError";
  }
}

const identifierPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/;

function bounded(value: string, max: number, label: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) {
    throw new TrustSafetyInvariantError(
      `${label} must be non-empty and at most ${max} characters.`,
    );
  }
  return trimmed;
}

export function createTrustSafetyReport(
  input: Readonly<{
    id: string;
    category: TrustSafetyReportCategory;
    source: TrustSafetyReportSource;
    reporterUserId?: string | null;
    reporterOrganizationId?: string | null;
    recordedByUserId?: string | null;
    subjectReference: string;
    summary: string;
    createdAt: Date;
  }>,
): TrustSafetyReport {
  if (!identifierPattern.test(input.id)) {
    throw new TrustSafetyInvariantError(
      "A report requires a valid identifier.",
    );
  }
  if (!trustSafetyReportCategories.includes(input.category)) {
    throw new TrustSafetyInvariantError("The report category is not approved.");
  }
  if (!trustSafetyReportSources.includes(input.source)) {
    throw new TrustSafetyInvariantError("The report source is not approved.");
  }
  if (input.source === "learner" && !input.reporterUserId?.trim()) {
    throw new TrustSafetyInvariantError(
      "Authenticated report intake requires the reporting user.",
    );
  }
  if (
    input.source === "institution_user" &&
    (!input.reporterUserId?.trim() || !input.reporterOrganizationId?.trim())
  ) {
    throw new TrustSafetyInvariantError(
      "Institution reports require the reporting user and institution.",
    );
  }
  if (input.source === "staff_recorded" && !input.recordedByUserId?.trim()) {
    throw new TrustSafetyInvariantError(
      "Staff-recorded reports require the staff member recording them.",
    );
  }
  if (Number.isNaN(input.createdAt.getTime())) {
    throw new TrustSafetyInvariantError(
      "A report requires a valid creation time.",
    );
  }
  return Object.freeze({
    id: input.id,
    category: input.category,
    source: input.source,
    reporterUserId: input.reporterUserId?.trim() || null,
    reporterOrganizationId: input.reporterOrganizationId?.trim() || null,
    recordedByUserId: input.recordedByUserId?.trim() || null,
    subjectReference: bounded(input.subjectReference, 300, "Subject reference"),
    summary: bounded(input.summary, 4000, "Report summary"),
    status: "received" as const,
    createdAt: new Date(input.createdAt.getTime()),
    updatedAt: new Date(input.createdAt.getTime()),
    revision: 1,
  });
}

export function setTrustSafetyReportStatus(
  report: TrustSafetyReport,
  input: Readonly<{
    status: TrustSafetyReportStatus;
    at: Date;
  }>,
): TrustSafetyReport {
  if (!trustSafetyReportStatuses.includes(input.status)) {
    throw new TrustSafetyInvariantError("The report status is not approved.");
  }
  return Object.freeze({
    ...report,
    status: input.status,
    updatedAt: new Date(input.at.getTime()),
    revision: report.revision + 1,
  });
}

export const trustSafetyCaseStatuses = [
  "open",
  "investigating",
  "decision-recorded",
  "appeal-open",
  "closed",
] as const;
export type TrustSafetyCaseStatus = (typeof trustSafetyCaseStatuses)[number];

export type CaseHistoryEntry = Readonly<{
  at: Date;
  actorUserId: string;
  kind:
    | "opened"
    | "assigned"
    | "status-changed"
    | "evidence-added"
    | "communication-recorded"
    | "decision-recorded"
    | "appeal-filed"
    | "appeal-decided"
    | "closed";
  detail: string;
}>;

export type EvidenceReference = Readonly<{
  id: string;
  description: string;
  recordType: string;
  recordId: string;
  provenance: string;
  recordedByUserId: string;
  recordedAt: Date;
}>;

export type CaseCommunication = Readonly<{
  id: string;
  direction: "internal" | "external";
  channel: "in_app" | "email" | "phone" | "recorded-other";
  summary: string;
  recipientReference: string;
  occurredAt: Date;
  recordedByUserId: string;
  /** Delivery is never claimed unless an approved email workflow confirms it. */
  deliveryStatus: "internal-visible" | "recorded-only" | "not-sent";
}>;

export type TrustSafetyCase = Readonly<{
  id: string;
  reportIds: readonly string[];
  categories: readonly TrustSafetyReportCategory[];
  title: string;
  status: TrustSafetyCaseStatus;
  leadInvestigatorUserId: string | null;
  openedByUserId: string;
  openedAt: Date;
  closedAt: Date | null;
  evidenceReferences: readonly EvidenceReference[];
  communications: readonly CaseCommunication[];
  history: readonly CaseHistoryEntry[];
  revision: number;
}>;

export function createTrustSafetyCase(
  input: Readonly<{
    id: string;
    reportIds: readonly string[];
    categories: readonly TrustSafetyReportCategory[];
    title: string;
    openedByUserId: string;
    openedAt: Date;
  }>,
): TrustSafetyCase {
  if (!identifierPattern.test(input.id) || !input.openedByUserId.trim()) {
    throw new TrustSafetyInvariantError("A case requires valid identifiers.");
  }
  if (input.reportIds.length === 0) {
    throw new TrustSafetyInvariantError(
      "A case must be linked to at least one recorded report.",
    );
  }
  if (
    input.categories.length === 0 ||
    input.categories.some(
      (category) => !trustSafetyReportCategories.includes(category),
    )
  ) {
    throw new TrustSafetyInvariantError("A case requires approved categories.");
  }
  const at = new Date(input.openedAt.getTime());
  return Object.freeze({
    id: input.id,
    reportIds: Object.freeze([...new Set(input.reportIds)]),
    categories: Object.freeze([...new Set(input.categories)]),
    title: bounded(input.title, 200, "Case title"),
    status: "open" as const,
    leadInvestigatorUserId: null,
    openedByUserId: input.openedByUserId,
    openedAt: at,
    closedAt: null,
    evidenceReferences: Object.freeze([]),
    communications: Object.freeze([]),
    history: Object.freeze([
      Object.freeze({
        at,
        actorUserId: input.openedByUserId,
        kind: "opened" as const,
        detail: "Case opened from recorded report intake.",
      }),
    ]),
    revision: 1,
  });
}

function appendCaseHistory(
  item: TrustSafetyCase,
  at: Date,
  actorUserId: string,
  kind: CaseHistoryEntry["kind"],
  detail: string,
  changes: Partial<TrustSafetyCase>,
): TrustSafetyCase {
  return Object.freeze({
    ...item,
    ...changes,
    history: Object.freeze([
      ...item.history,
      Object.freeze({ at: new Date(at.getTime()), actorUserId, kind, detail }),
    ]),
    revision: item.revision + 1,
  });
}

export function assignTrustSafetyCase(
  item: TrustSafetyCase,
  input: Readonly<{
    at: Date;
    actorUserId: string;
    investigatorUserId: string;
  }>,
): TrustSafetyCase {
  if (!input.investigatorUserId.trim()) {
    throw new TrustSafetyInvariantError(
      "A case assignment requires an investigator.",
    );
  }
  if (item.status === "closed") {
    throw new TrustSafetyInvariantError("A closed case cannot be reassigned.");
  }
  return appendCaseHistory(
    item,
    input.at,
    input.actorUserId,
    "assigned",
    `Lead investigator set to ${input.investigatorUserId}.`,
    {
      leadInvestigatorUserId: input.investigatorUserId,
      status: item.status === "open" ? "investigating" : item.status,
    },
  );
}

/**
 * Evidence handling is metadata and authorized references only (R08 closed).
 * No files, uploads or external retrieval exist.
 */
export function addTrustSafetyEvidenceReference(
  item: TrustSafetyCase,
  input: Readonly<{
    id: string;
    description: string;
    recordType: string;
    recordId: string;
    provenance: string;
    recordedByUserId: string;
    at: Date;
  }>,
): TrustSafetyCase {
  if (!identifierPattern.test(input.id)) {
    throw new TrustSafetyInvariantError(
      "An evidence reference requires a valid identifier.",
    );
  }
  if (
    !identifierPattern.test(input.recordType) ||
    !identifierPattern.test(input.recordId)
  ) {
    throw new TrustSafetyInvariantError(
      "Evidence references must point to an existing authorized application record.",
    );
  }
  if (item.evidenceReferences.some((ref) => ref.id === input.id)) {
    throw new TrustSafetyInvariantError(
      "The evidence reference already exists on this case.",
    );
  }
  const reference: EvidenceReference = Object.freeze({
    id: input.id,
    description: bounded(input.description, 1000, "Evidence description"),
    recordType: input.recordType,
    recordId: input.recordId,
    provenance: bounded(input.provenance, 300, "Evidence provenance"),
    recordedByUserId: input.recordedByUserId,
    recordedAt: new Date(input.at.getTime()),
  });
  return appendCaseHistory(
    item,
    input.at,
    input.recordedByUserId,
    "evidence-added",
    `Evidence metadata reference ${reference.recordType}:${reference.recordId} recorded.`,
    {
      evidenceReferences: Object.freeze([
        ...item.evidenceReferences,
        reference,
      ]),
    },
  );
}

export function recordTrustSafetyCommunication(
  item: TrustSafetyCase,
  input: Readonly<{
    id: string;
    direction: "internal" | "external";
    channel: "in_app" | "email" | "phone" | "recorded-other";
    summary: string;
    recipientReference: string;
    occurredAt: Date;
    recordedByUserId: string;
    at: Date;
  }>,
): TrustSafetyCase {
  if (item.communications.some((entry) => entry.id === input.id)) {
    throw new TrustSafetyInvariantError(
      "The communication record already exists on this case.",
    );
  }
  const communication: CaseCommunication = Object.freeze({
    id: input.id,
    direction: input.direction,
    channel: input.channel,
    summary: bounded(input.summary, 2000, "Communication summary"),
    recipientReference: bounded(
      input.recipientReference,
      200,
      "Communication recipient",
    ),
    occurredAt: new Date(input.occurredAt.getTime()),
    recordedByUserId: input.recordedByUserId,
    deliveryStatus:
      input.direction === "internal" ? "internal-visible" : "recorded-only",
  });
  return appendCaseHistory(
    item,
    input.at,
    input.recordedByUserId,
    "communication-recorded",
    `Recorded ${communication.direction} communication (${communication.channel}); delivery not claimed.`,
    {
      communications: Object.freeze([...item.communications, communication]),
    },
  );
}

export function setTrustSafetyCaseStatus(
  item: TrustSafetyCase,
  input: Readonly<{
    at: Date;
    actorUserId: string;
    status: TrustSafetyCaseStatus;
  }>,
): TrustSafetyCase {
  if (!trustSafetyCaseStatuses.includes(input.status)) {
    throw new TrustSafetyInvariantError("The case status is not approved.");
  }
  if (item.status === "closed") {
    throw new TrustSafetyInvariantError(
      "A closed case cannot be reopened here.",
    );
  }
  return appendCaseHistory(
    item,
    input.at,
    input.actorUserId,
    input.status === "closed" ? "closed" : "status-changed",
    `Case status changed to ${input.status}.`,
    {
      status: input.status,
      closedAt: input.status === "closed" ? new Date(input.at.getTime()) : null,
    },
  );
}

export const enforcementOperations = [
  "account_suspension",
  "account_restoration",
  "organization_suspension",
  "organization_restoration",
  "content_withholding",
  "examination_attempt_invalidation",
  "formal_warning",
] as const;
export type EnforcementOperation = (typeof enforcementOperations)[number];

export const enforcementOperationLabels: Readonly<
  Record<EnforcementOperation, string>
> = {
  account_suspension: "Account suspension",
  account_restoration: "Account restoration",
  organization_suspension: "Organization suspension",
  organization_restoration: "Organization restoration",
  content_withholding: "Content withholding",
  examination_attempt_invalidation: "Examination attempt invalidation",
  formal_warning: "Formal enforcement warning",
};

/** High-impact enforcement is independently approved before it is recorded. */
export const approvedEnforcementOperations: readonly EnforcementOperation[] = [
  "account_suspension",
  "account_restoration",
  "organization_suspension",
  "organization_restoration",
  "content_withholding",
  "examination_attempt_invalidation",
];

export type EnforcementDecision = Readonly<{
  id: string;
  caseId: string;
  operation: EnforcementOperation;
  affectedLearnerId?: string;
  subjectReference: string;
  rationale: string;
  remedy: string | null;
  decidedByUserId: string;
  decidedAt: Date;
  approvalRequestId: string | null;
  availableToAffectedPartyAt: Date;
}>;

export function createEnforcementDecision(
  input: Readonly<{
    id: string;
    caseId: string;
    operation: EnforcementOperation;
    subjectReference: string;
    rationale: string;
    remedy?: string | null;
    decidedByUserId: string;
    decidedAt: Date;
    approvalRequestId?: string | null;
    availableToAffectedPartyAt?: Date | null;
  }>,
): EnforcementDecision {
  if (!identifierPattern.test(input.id) || !input.caseId.trim()) {
    throw new TrustSafetyInvariantError(
      "An enforcement decision requires valid identifiers.",
    );
  }
  if (!enforcementOperations.includes(input.operation)) {
    throw new TrustSafetyInvariantError(
      "The enforcement operation is not approved.",
    );
  }
  if (
    approvedEnforcementOperations.includes(input.operation) &&
    !input.approvalRequestId?.trim()
  ) {
    throw new TrustSafetyInvariantError(
      "This enforcement operation requires independent approval.",
    );
  }
  if (!input.decidedByUserId.trim()) {
    throw new TrustSafetyInvariantError(
      "An enforcement decision requires a deciding staff member.",
    );
  }
  const decidedAt = new Date(input.decidedAt.getTime());
  return Object.freeze({
    id: input.id,
    caseId: input.caseId,
    operation: input.operation,
    subjectReference: bounded(input.subjectReference, 300, "Subject reference"),
    rationale: bounded(input.rationale, 4000, "Decision rationale"),
    remedy: input.remedy?.trim() || null,
    decidedByUserId: input.decidedByUserId,
    decidedAt,
    approvalRequestId: input.approvalRequestId ?? null,
    availableToAffectedPartyAt: input.availableToAffectedPartyAt
      ? new Date(input.availableToAffectedPartyAt.getTime())
      : decidedAt,
  });
}

export const appealWindowMs = 14 * 24 * 60 * 60 * 1000;
export const trustSafetyAppealOutcomes = [
  "upheld",
  "modified",
  "overturned",
] as const;
export type TrustSafetyAppealOutcome =
  (typeof trustSafetyAppealOutcomes)[number];

export type TrustSafetyAppeal = Readonly<{
  id: string;
  decisionId: string;
  caseId: string;
  appealReason: string;
  filedByKind: "learner" | "institution_representative";
  filedByReference: string;
  authenticatedAppellantId?: string;
  representativeUserId?: string;
  filedAt: Date;
  windowExpiresAt: Date;
  status: "submitted" | "decided";
  outcome: TrustSafetyAppealOutcome | null;
  outcomeExplanation: string | null;
  decidedByUserId: string | null;
  decidedAt: Date | null;
  remediationStatus: "pending" | "applied" | "not-applicable" | null;
  revision: number;
}>;

export function createTrustSafetyAppeal(
  input: Readonly<{
    id: string;
    decision: EnforcementDecision;
    appealReason: string;
    filedByKind: "learner" | "institution_representative";
    filedByReference: string;
    authenticatedAppellantId?: string;
    representativeUserId?: string;
    filedAt: Date;
  }>,
): TrustSafetyAppeal {
  if (!identifierPattern.test(input.id)) {
    throw new TrustSafetyInvariantError(
      "An appeal requires a valid identifier.",
    );
  }
  if (
    input.filedByKind !== "learner" &&
    input.filedByKind !== "institution_representative"
  ) {
    throw new TrustSafetyInvariantError(
      "Only affected learners and authorized institutional representatives may appeal.",
    );
  }
  if (!input.filedByReference.trim()) {
    throw new TrustSafetyInvariantError(
      "An appeal requires the appellant reference.",
    );
  }
  const windowExpiresAt = new Date(
    input.decision.availableToAffectedPartyAt.getTime() + appealWindowMs,
  );
  if (
    input.filedAt < input.decision.availableToAffectedPartyAt ||
    input.filedAt.getTime() > windowExpiresAt.getTime()
  ) {
    throw new TrustSafetyInvariantError(
      "The 14-day appeal window for this decision has closed.",
    );
  }
  return Object.freeze({
    id: input.id,
    decisionId: input.decision.id,
    caseId: input.decision.caseId,
    appealReason: bounded(input.appealReason, 4000, "Appeal reason"),
    filedByKind: input.filedByKind,
    filedByReference: input.filedByReference.trim(),
    ...(input.authenticatedAppellantId
      ? { authenticatedAppellantId: input.authenticatedAppellantId }
      : {}),
    ...(input.representativeUserId
      ? { representativeUserId: input.representativeUserId }
      : {}),
    filedAt: new Date(input.filedAt.getTime()),
    windowExpiresAt,
    status: "submitted" as const,
    outcome: null,
    outcomeExplanation: null,
    decidedByUserId: null,
    decidedAt: null,
    remediationStatus: null,
    revision: 1,
  });
}

export function decideTrustSafetyAppeal(
  appeal: TrustSafetyAppeal,
  input: Readonly<{
    at: Date;
    reviewerUserId: string;
    outcome: TrustSafetyAppealOutcome;
    explanation: string;
    originalDecisionOwnerUserId: string;
    conflictedUserIds?: readonly string[];
    remediationStatus: "pending" | "applied" | "not-applicable";
  }>,
): TrustSafetyAppeal {
  if (appeal.status === "decided") {
    throw new TrustSafetyInvariantError("The appeal is already decided.");
  }
  if (!trustSafetyAppealOutcomes.includes(input.outcome)) {
    throw new TrustSafetyInvariantError("The appeal outcome is not approved.");
  }
  if (!input.reviewerUserId.trim()) {
    throw new TrustSafetyInvariantError("An appeal reviewer is required.");
  }
  const excluded = new Set([
    input.originalDecisionOwnerUserId,
    ...(input.conflictedUserIds ?? []),
  ]);
  if (excluded.has(input.reviewerUserId)) {
    throw new TrustSafetyInvariantError(
      "The appeal reviewer must be independent of the original decision.",
    );
  }
  return Object.freeze({
    ...appeal,
    status: "decided" as const,
    outcome: input.outcome,
    outcomeExplanation: bounded(
      input.explanation,
      4000,
      "Appeal outcome explanation",
    ),
    decidedByUserId: input.reviewerUserId,
    decidedAt: new Date(input.at.getTime()),
    remediationStatus: input.remediationStatus,
    revision: appeal.revision + 1,
  });
}
