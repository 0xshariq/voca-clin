import { randomUUID } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  mapApprovalError,
  markApprovalExecutedRecord,
  requireApprovedExecution,
} from "@/server/modules/platform-operations/application/approvals/manage-approvals";
import { resolveStaffCapabilities } from "@/server/modules/platform-operations/application/staff-governance/staff-capabilities";
import type { ApprovalRepository } from "@/server/modules/platform-operations/ports/approval-repository";
import type { StaffPermissionCatalog } from "@/server/modules/platform-operations/ports/staff-permission-policy";
import type { StaffRepository } from "@/server/modules/platform-operations/ports/staff-repository";
import {
  addTrustSafetyEvidenceReference,
  approvedEnforcementOperations,
  assignTrustSafetyCase,
  createEnforcementDecision,
  createTrustSafetyAppeal,
  createTrustSafetyCase,
  createTrustSafetyReport,
  decideTrustSafetyAppeal,
  type EnforcementDecision,
  type EnforcementOperation,
  recordTrustSafetyCommunication,
  setTrustSafetyCaseStatus,
  setTrustSafetyReportStatus,
  type TrustSafetyAppeal,
  type TrustSafetyCase,
  TrustSafetyInvariantError,
  type TrustSafetyReport,
  type TrustSafetyReportCategory,
  type TrustSafetyReportSource,
} from "../domain/trust-safety";
import type { TrustSafetyRepository } from "../ports/trust-safety-repository";

export type TrustSafetyDependencies = Readonly<{
  repository: TrustSafetyRepository;
  approvals: ApprovalRepository;
  staff: StaffRepository;
  catalog: StaffPermissionCatalog;
  now?: () => Date;
}>;

function nowOf(dependencies: TrustSafetyDependencies): Date {
  return dependencies.now?.() ?? new Date();
}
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

function mapDomainError(error: unknown): never {
  if (error instanceof ApplicationError) throw error;
  if (error instanceof TrustSafetyInvariantError) {
    if (error.message.includes("independent")) forbidden(error.message);
    if (
      error.message.includes("window") ||
      error.message.includes("already") ||
      error.message.includes("closed")
    ) {
      conflict(error.message);
    }
    invalid(error.message);
  }
  throw error;
}

function approvalDependencies(dependencies: TrustSafetyDependencies) {
  return {
    approvals: dependencies.approvals,
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    now: dependencies.now,
  };
}

async function authorizeStaff(
  actorUserId: string,
  capability:
    | "trust_safety.read"
    | "trust_safety.triage"
    | "trust_safety.investigate"
    | "trust_safety.decide",
  dependencies: TrustSafetyDependencies,
) {
  const resolved = await resolveStaffCapabilities(actorUserId, {
    staff: dependencies.staff,
    catalog: dependencies.catalog,
    at: nowOf(dependencies),
  });
  if (!resolved.capabilityCodes.includes(capability)) {
    forbidden("The actor is not authorized for this Trust & Safety operation.");
  }
  return resolved;
}

/**
 * Authenticated report intake. Learners, authorized institution users and
 * staff recording reports from legitimate channels may file reports. There is
 * no anonymous public reporting form.
 */
export async function submitTrustSafetyReport(
  input: Readonly<{
    category: TrustSafetyReportCategory;
    source: TrustSafetyReportSource;
    reporterUserId?: string | null;
    reporterOrganizationId?: string | null;
    recordedByUserId?: string | null;
    subjectReference: string;
    summary: string;
  }>,
  dependencies: TrustSafetyDependencies,
) {
  if (input.source === "staff_recorded") {
    await authorizeStaff(
      input.recordedByUserId ?? "",
      "trust_safety.triage",
      dependencies,
    );
  }
  let report: TrustSafetyReport;
  try {
    report = createTrustSafetyReport({
      id: randomUUID(),
      category: input.category,
      source: input.source,
      reporterUserId: input.reporterUserId ?? null,
      reporterOrganizationId: input.reporterOrganizationId ?? null,
      recordedByUserId: input.recordedByUserId ?? null,
      subjectReference: input.subjectReference,
      summary: input.summary,
      createdAt: nowOf(dependencies),
    });
  } catch (error) {
    mapDomainError(error);
  }
  await dependencies.repository.insertReport(report);
  return report;
}

export async function triageTrustSafetyReport(
  input: Readonly<{
    reportId: string;
    decision: "dismiss" | "accept";
    actorUserId: string;
  }>,
  dependencies: TrustSafetyDependencies,
) {
  await authorizeStaff(input.actorUserId, "trust_safety.triage", dependencies);
  const report = await dependencies.repository.findReportById(input.reportId);
  if (!report) notFound("The report was not found.");
  if (report.status !== "received") {
    conflict("The report has already been triaged.");
  }
  const updated = setTrustSafetyReportStatus(report, {
    status: input.decision === "dismiss" ? "dismissed" : "triaged",
    at: nowOf(dependencies),
  });
  const saved = await dependencies.repository.saveReport(
    updated,
    report.revision,
  );
  if (!saved) conflict("The report changed while it was triaged.");
  return updated;
}

export async function openTrustSafetyCaseFromReport(
  input: Readonly<{
    reportId: string;
    title: string;
    actorUserId: string;
  }>,
  dependencies: TrustSafetyDependencies,
) {
  await authorizeStaff(input.actorUserId, "trust_safety.triage", dependencies);
  const report = await dependencies.repository.findReportById(input.reportId);
  if (!report) notFound("The report was not found.");
  if (report.status === "linked-to-case" || report.status === "dismissed") {
    conflict("The report cannot be linked to a new case.");
  }
  let item: TrustSafetyCase;
  try {
    item = createTrustSafetyCase({
      id: randomUUID(),
      reportIds: [report.id],
      categories: [report.category],
      title: input.title,
      openedByUserId: input.actorUserId,
      openedAt: nowOf(dependencies),
    });
  } catch (error) {
    mapDomainError(error);
  }
  await dependencies.repository.insertCase(item);
  const linked = setTrustSafetyReportStatus(report, {
    status: "linked-to-case",
    at: nowOf(dependencies),
  });
  const saved = await dependencies.repository.saveReport(
    linked,
    report.revision,
  );
  if (!saved) conflict("The report changed while the case was opened.");
  return item;
}

async function loadCase(caseId: string, dependencies: TrustSafetyDependencies) {
  const item = await dependencies.repository.findCaseById(caseId);
  if (!item) notFound("The case was not found.");
  return item;
}

export async function assignTrustSafetyCaseToInvestigator(
  input: Readonly<{
    caseId: string;
    investigatorUserId: string;
    actorUserId: string;
  }>,
  dependencies: TrustSafetyDependencies,
) {
  await authorizeStaff(input.actorUserId, "trust_safety.triage", dependencies);
  const item = await loadCase(input.caseId, dependencies);
  let updated: TrustSafetyCase;
  try {
    updated = assignTrustSafetyCase(item, {
      at: nowOf(dependencies),
      actorUserId: input.actorUserId,
      investigatorUserId: input.investigatorUserId,
    });
  } catch (error) {
    mapDomainError(error);
  }
  const saved = await dependencies.repository.saveCase(updated, item.revision);
  if (!saved) conflict("The case changed while it was assigned.");
  return updated;
}

export async function addTrustSafetyCaseEvidence(
  input: Readonly<{
    caseId: string;
    description: string;
    recordType: string;
    recordId: string;
    provenance: string;
    actorUserId: string;
  }>,
  dependencies: TrustSafetyDependencies,
) {
  await authorizeStaff(
    input.actorUserId,
    "trust_safety.investigate",
    dependencies,
  );
  const item = await loadCase(input.caseId, dependencies);
  let updated: TrustSafetyCase;
  try {
    updated = addTrustSafetyEvidenceReference(item, {
      id: randomUUID(),
      description: input.description,
      recordType: input.recordType,
      recordId: input.recordId,
      provenance: input.provenance,
      recordedByUserId: input.actorUserId,
      at: nowOf(dependencies),
    });
  } catch (error) {
    mapDomainError(error);
  }
  const saved = await dependencies.repository.saveCase(updated, item.revision);
  if (!saved) conflict("The case changed while evidence was recorded.");
  return updated;
}

export async function recordTrustSafetyCaseCommunication(
  input: Readonly<{
    caseId: string;
    direction: "internal" | "external";
    channel: "in_app" | "email" | "phone" | "recorded-other";
    summary: string;
    recipientReference: string;
    occurredAt: Date;
    actorUserId: string;
  }>,
  dependencies: TrustSafetyDependencies,
) {
  await authorizeStaff(
    input.actorUserId,
    "trust_safety.investigate",
    dependencies,
  );
  const item = await loadCase(input.caseId, dependencies);
  let updated: TrustSafetyCase;
  try {
    updated = recordTrustSafetyCommunication(item, {
      id: randomUUID(),
      direction: input.direction,
      channel: input.channel,
      summary: input.summary,
      recipientReference: input.recipientReference,
      occurredAt: input.occurredAt,
      recordedByUserId: input.actorUserId,
      at: nowOf(dependencies),
    });
  } catch (error) {
    mapDomainError(error);
  }
  const saved = await dependencies.repository.saveCase(updated, item.revision);
  if (!saved)
    conflict("The case changed while the communication was recorded.");
  return updated;
}

export async function recordTrustSafetyEnforcementDecision(
  input: Readonly<{
    caseId: string;
    operation: EnforcementOperation;
    subjectReference: string;
    rationale: string;
    remedy?: string | null;
    approvalRequestId?: string | null;
    availableToAffectedPartyAt?: Date | null;
    actorUserId: string;
  }>,
  dependencies: TrustSafetyDependencies,
) {
  await authorizeStaff(input.actorUserId, "trust_safety.decide", dependencies);
  const item = await loadCase(input.caseId, dependencies);
  if (item.status === "closed") {
    conflict("A closed case cannot record further decisions.");
  }
  let approval: Awaited<ReturnType<typeof requireApprovedExecution>> | null =
    null;
  if (approvedEnforcementOperations.includes(input.operation)) {
    if (!input.approvalRequestId) {
      invalid("This enforcement operation requires independent approval.");
    }
    try {
      approval = await requireApprovedExecution(
        {
          approvalRequestId: input.approvalRequestId,
          executorUserId: input.actorUserId,
          actionType: "enforcement_decision",
          targetType: "trust_safety_case",
          targetId: item.id,
          targetVersion: null,
          scope: input.operation,
          payload: {
            caseId: item.id,
            operation: input.operation,
            subjectReference: input.subjectReference,
            rationale: input.rationale,
          },
        },
        approvalDependencies(dependencies),
      );
    } catch (error) {
      mapApprovalError(error);
    }
  }
  let decision: EnforcementDecision;
  try {
    decision = createEnforcementDecision({
      id: randomUUID(),
      caseId: item.id,
      operation: input.operation,
      subjectReference: input.subjectReference,
      rationale: input.rationale,
      remedy: input.remedy ?? null,
      decidedByUserId: input.actorUserId,
      decidedAt: nowOf(dependencies),
      approvalRequestId: approval?.id ?? null,
      availableToAffectedPartyAt: input.availableToAffectedPartyAt ?? null,
    });
  } catch (error) {
    mapDomainError(error);
  }
  await dependencies.repository.insertDecision(decision);
  const updated = setTrustSafetyCaseStatus(item, {
    at: nowOf(dependencies),
    actorUserId: input.actorUserId,
    status: "decision-recorded",
  });
  const saved = await dependencies.repository.saveCase(updated, item.revision);
  if (!saved) conflict("The case changed while the decision was recorded.");
  if (approval) {
    await markApprovalExecutedRecord(
      approval,
      { executedByUserId: input.actorUserId },
      approvalDependencies(dependencies),
    );
  }
  return { decision, case: updated };
}

export async function fileTrustSafetyAppeal(
  input: Readonly<{
    decisionId: string;
    representativeUserId?: string;
    appealReason: string;
    filedByKind: "learner" | "institution_representative";
    filedByReference: string;
    authenticatedAppellantId?: string;
  }>,
  dependencies: TrustSafetyDependencies,
) {
  const decision = await dependencies.repository.findDecisionById(
    input.decisionId,
  );
  if (!decision) notFound("The enforcement decision was not found.");
  const affected =
    decision.operation === "examination_attempt_invalidation"
      ? decision.affectedLearnerId
      : decision.subjectReference;
  if (
    input.authenticatedAppellantId &&
    (input.filedByKind !== "learner" ||
      input.authenticatedAppellantId !== input.filedByReference ||
      input.authenticatedAppellantId !== affected)
  ) {
    forbidden("Only the affected learner may file this appeal.");
  }
  const institution = input.filedByKind === "institution_representative";
  if (
    (institution && !input.representativeUserId) ||
    input.filedByReference !== affected ||
    institution !== decision.operation.startsWith("organization_") ||
    decision.operation === "content_withholding" ||
    decision.availableToAffectedPartyAt > nowOf(dependencies)
  ) {
    forbidden("This decision is unavailable to this appellant.");
  }
  let appeal: TrustSafetyAppeal;
  try {
    appeal = createTrustSafetyAppeal({
      id: randomUUID(),
      decision,
      appealReason: input.appealReason,
      filedByKind: input.filedByKind,
      filedByReference: input.filedByReference,
      authenticatedAppellantId: input.authenticatedAppellantId,
      representativeUserId: input.representativeUserId,
      filedAt: nowOf(dependencies),
    });
  } catch (error) {
    mapDomainError(error);
  }
  await dependencies.repository.insertAppeal(appeal);
  const item = await loadCase(decision.caseId, dependencies);
  if (item.status !== "closed") {
    const updated = setTrustSafetyCaseStatus(item, {
      at: nowOf(dependencies),
      actorUserId: input.representativeUserId ?? input.filedByReference,
      status: "appeal-open",
    });
    if (!(await dependencies.repository.saveCase(updated, item.revision)))
      conflict("The case changed while the appeal was filed.");
  }
  return appeal;
}

export async function decideTrustSafetyAppealById(
  input: Readonly<{
    appealId: string;
    reviewerUserId: string;
    outcome: "upheld" | "modified" | "overturned";
    explanation: string;
    remediationStatus: "pending" | "applied" | "not-applicable";
  }>,
  dependencies: TrustSafetyDependencies,
) {
  await authorizeStaff(
    input.reviewerUserId,
    "trust_safety.decide",
    dependencies,
  );
  const appeal = await dependencies.repository.findAppealById(input.appealId);
  if (!appeal) notFound("The appeal was not found.");
  const decision = await dependencies.repository.findDecisionById(
    appeal.decisionId,
  );
  if (!decision) notFound("The original enforcement decision was not found.");
  const item = await loadCase(appeal.caseId, dependencies);
  const conflicted = [item.leadInvestigatorUserId, item.openedByUserId].filter(
    (value): value is string => Boolean(value),
  );
  if (decision.approvalRequestId) {
    const approval = await dependencies.approvals.findById(
      decision.approvalRequestId,
    );
    if (approval) {
      conflicted.push(approval.requesterUserId);
      if (approval.decidedByUserId) conflicted.push(approval.decidedByUserId);
    }
  }
  let decided: TrustSafetyAppeal;
  try {
    decided = decideTrustSafetyAppeal(appeal, {
      at: nowOf(dependencies),
      reviewerUserId: input.reviewerUserId,
      outcome: input.outcome,
      explanation: input.explanation,
      originalDecisionOwnerUserId: decision.decidedByUserId,
      conflictedUserIds: conflicted,
      remediationStatus:
        input.outcome === "upheld" ? "not-applicable" : "pending",
    });
  } catch (error) {
    mapDomainError(error);
  }
  const saved = await dependencies.repository.saveAppeal(
    decided,
    appeal.revision,
  );
  if (!saved) conflict("The appeal changed while it was decided.");
  return decided;
}

export async function closeTrustSafetyCase(
  input: Readonly<{ caseId: string; actorUserId: string }>,
  dependencies: TrustSafetyDependencies,
) {
  await authorizeStaff(input.actorUserId, "trust_safety.decide", dependencies);
  const item = await loadCase(input.caseId, dependencies);
  const openAppeals = (await dependencies.repository.listAppeals()).filter(
    (appeal) => appeal.caseId === item.id && appeal.status === "submitted",
  );
  if (openAppeals.length > 0) {
    conflict("A case with an undecided appeal cannot be closed.");
  }
  try {
    const updated = setTrustSafetyCaseStatus(item, {
      at: nowOf(dependencies),
      actorUserId: input.actorUserId,
      status: "closed",
    });
    const saved = await dependencies.repository.saveCase(
      updated,
      item.revision,
    );
    if (!saved) conflict("The case changed while it was closed.");
    return updated;
  } catch (error) {
    mapDomainError(error);
  }
}

export function createTrustSafetyCaseStatusReader(
  repository: TrustSafetyRepository,
) {
  return {
    async getCaseContext(
      caseId: string,
      target: {
        learnerUserId: string;
        organizationId: string | null;
        resourceId: string;
      },
    ) {
      const item = await repository.findCaseById(caseId);
      if (!item) return null;
      const reports = await Promise.all(
        item.reportIds.map((id) => repository.findReportById(id)),
      );
      const related = reports.some(
        (report) =>
          report?.status === "linked-to-case" &&
          report.reporterOrganizationId === target.organizationId &&
          (report.subjectReference === target.learnerUserId ||
            (report.reporterUserId === target.learnerUserId &&
              report.subjectReference === target.resourceId)),
      );
      return {
        related,
        investigator: item.leadInvestigatorUserId,
        open: item.status !== "closed",
      };
    },
    async getCaseStatus(caseId: string): Promise<"open" | "closed" | null> {
      const item = await repository.findCaseById(caseId);
      if (!item) return null;
      return item.status === "closed" ? "closed" : "open";
    },
  };
}
