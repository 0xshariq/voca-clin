"use server";

import { applyEnforcement } from "@/server/application/composition/enforcement";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { limitRequest } from "@/server/application/request-limits";
import { requestApproval } from "@/server/modules/platform-operations";
import {
  addTrustSafetyCaseEvidence,
  approvedEnforcementOperations,
  assignTrustSafetyCaseToInvestigator,
  closeTrustSafetyCase,
  decideTrustSafetyAppealById,
  enforcementOperations,
  openTrustSafetyCaseFromReport,
  recordTrustSafetyCaseCommunication,
  recordTrustSafetyEnforcementDecision,
  submitTrustSafetyReport,
  TrustSafetyMongoRepository,
  triageTrustSafetyReport,
  trustSafetyReportCategories,
} from "@/server/modules/trust-safety";
import { dispatchNotice } from "../../application/notifications/events";
import {
  readFormDate,
  readFormOptionalString,
  readFormString,
  requireStaffCapability,
  runAdminAction,
  safeAdminReturnPath,
} from "./action-helpers";

/** Staff recording a report received through a legitimate channel. */
export async function recordStaffTrustSafetyReportAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/trust-safety"),
    run: async () => {
      const context = await requireStaffCapability("trust_safety.triage");
      const category = readFormString(formData, "category");
      if (!trustSafetyReportCategories.includes(category as never)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved report category.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      await limitRequest("report", context.actorUserId);
      const report = await submitTrustSafetyReport(
        {
          category: category as (typeof trustSafetyReportCategories)[number],
          source: "staff_recorded",
          recordedByUserId: context.actorUserId,
          subjectReference: readFormString(formData, "subjectReference"),
          summary: readFormString(formData, "summary"),
        },
        runtime.trustSafetyDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "trust_safety.report.recorded",
        resourceType: "trust_safety_report",
        resourceId: report.id,
        outcome: "success",
        reason: `Staff-recorded report: ${report.category}.`,
      });
      return "The report was recorded for triage.";
    },
  });
}

export async function triageTrustSafetyReportAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/trust-safety"),
    run: async () => {
      const context = await requireStaffCapability("trust_safety.triage");
      const decision = readFormString(formData, "decision");
      if (decision !== "accept" && decision !== "dismiss") {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose to accept or dismiss the report.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const report = await triageTrustSafetyReport(
        {
          reportId: readFormString(formData, "reportId"),
          decision,
          actorUserId: context.actorUserId,
        },
        runtime.trustSafetyDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "trust_safety.report.triaged",
        resourceType: "trust_safety_report",
        resourceId: report.id,
        outcome: "success",
        reason: `Report triage: ${decision}.`,
      });
      return `Report ${decision === "accept" ? "accepted for a case" : "dismissed"}.`;
    },
  });
}

export async function openTrustSafetyCaseAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/trust-safety"),
    run: async () => {
      const context = await requireStaffCapability("trust_safety.triage");
      const runtime = await getPlatformOperationsRuntime();
      const item = await openTrustSafetyCaseFromReport(
        {
          reportId: readFormString(formData, "reportId"),
          title: readFormString(formData, "title"),
          actorUserId: context.actorUserId,
        },
        runtime.trustSafetyDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "trust_safety.case.opened",
        resourceType: "trust_safety_case",
        resourceId: item.id,
        outcome: "success",
        reason: "Trust & Safety case opened from a recorded report.",
      });
      return "The case was opened.";
    },
  });
}

export async function assignTrustSafetyCaseAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/trust-safety"),
    run: async () => {
      const context = await requireStaffCapability("trust_safety.triage");
      const runtime = await getPlatformOperationsRuntime();
      const item = await assignTrustSafetyCaseToInvestigator(
        {
          caseId: readFormString(formData, "caseId"),
          investigatorUserId: readFormString(formData, "investigatorUserId"),
          actorUserId: context.actorUserId,
        },
        runtime.trustSafetyDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "trust_safety.case.assigned",
        resourceType: "trust_safety_case",
        resourceId: item.id,
        outcome: "success",
        reason: "Case assigned to a lead investigator.",
      });
      if (item.leadInvestigatorUserId)
        await dispatchNotice("investigation", item.id);
      return "The case was assigned.";
    },
  });
}

export async function addTrustSafetyEvidenceAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/trust-safety"),
    run: async () => {
      const context = await requireStaffCapability("trust_safety.investigate");
      const runtime = await getPlatformOperationsRuntime();
      const item = await addTrustSafetyCaseEvidence(
        {
          caseId: readFormString(formData, "caseId"),
          description: readFormString(formData, "description"),
          recordType: readFormString(formData, "recordType"),
          recordId: readFormString(formData, "recordId"),
          provenance: readFormString(formData, "provenance"),
          actorUserId: context.actorUserId,
        },
        runtime.trustSafetyDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "trust_safety.case.evidence-recorded",
        resourceType: "trust_safety_case",
        resourceId: item.id,
        outcome: "success",
        reason: "Evidence metadata reference recorded (no upload).",
      });
      return "The evidence metadata reference was recorded.";
    },
  });
}

export async function recordTrustSafetyCommunicationAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/trust-safety"),
    run: async () => {
      const context = await requireStaffCapability("trust_safety.investigate");
      const runtime = await getPlatformOperationsRuntime();
      const direction = readFormString(formData, "direction");
      if (direction !== "internal" && direction !== "external") {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose internal or external communication.",
        );
      }
      const item = await recordTrustSafetyCaseCommunication(
        {
          caseId: readFormString(formData, "caseId"),
          direction,
          channel: "recorded-other",
          summary: readFormString(formData, "summary"),
          recipientReference: readFormString(formData, "recipientReference"),
          occurredAt: readFormDate(formData, "occurredAt") ?? new Date(),
          actorUserId: context.actorUserId,
        },
        runtime.trustSafetyDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "trust_safety.case.communication-recorded",
        resourceType: "trust_safety_case",
        resourceId: item.id,
        outcome: "success",
        reason: `Recorded ${direction} case communication; delivery not claimed.`,
      });
      return "The communication record was saved. Delivery is never claimed unless separately confirmed.";
    },
  });
}

export async function recordTrustSafetyDecisionAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/trust-safety"),
    run: async () => {
      const context = await requireStaffCapability("trust_safety.decide", {
        sensitive: true,
      });
      const operation = readFormString(formData, "operation");
      if (!enforcementOperations.includes(operation as never)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved enforcement operation.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withPrivilegedTransaction(
        async (privileged, audit, session) => {
          const deps = {
            ...runtime.trustSafetyDeps,
            staff: privileged.staff,
            approvals: privileged.approvals,
            repository: new TrustSafetyMongoRepository(
              runtime.database,
              session,
            ),
          };
          if (formData.get("requestApproval") === "yes") {
            const caseId = readFormString(formData, "caseId");
            const item = await deps.repository.findCaseById(caseId);
            const subjectReference = readFormString(
              formData,
              "subjectReference",
            ).trim();
            const rationale = readFormString(formData, "rationale").trim();
            if (
              !item ||
              item.status === "closed" ||
              !subjectReference ||
              !rationale ||
              !approvedEnforcementOperations.includes(operation as never)
            )
              throw new Error("Unavailable");
            const affected =
              operation === "examination_attempt_invalidation"
                ? (
                    await runtime.database
                      .collection("examination_attempts")
                      .findOne(
                        { id: subjectReference },
                        { session, projection: { learner: 1 } },
                      )
                  )?.learner
                : operation.startsWith("account_")
                  ? subjectReference
                  : null;
            if (operation === "examination_attempt_invalidation" && !affected)
              throw new Error("Attempt unavailable.");
            const approval = await requestApproval(
              {
                actionType: "enforcement_decision",
                targetType: "trust_safety_case",
                targetId: caseId,
                targetVersion: null,
                scope: operation,
                payload: { caseId, operation, subjectReference, rationale },
                requesterUserId: context.actorUserId,
                subjectUserIds: affected ? [affected] : [],
                summary: "Enforcement for case " + caseId,
                reason: rationale,
              },
              deps,
            );
            await audit({
              actorId: context.actorUserId,
              actorKind: "user",
              action: "trust_safety.enforcement.requested",
              resourceType: "approval_request",
              resourceId: approval.id,
              outcome: "success",
              reason: rationale,
            });
            return;
          }
          const result = await recordTrustSafetyEnforcementDecision(
            {
              caseId: readFormString(formData, "caseId"),
              operation: operation as (typeof enforcementOperations)[number],
              subjectReference: readFormString(formData, "subjectReference"),
              rationale: readFormString(formData, "rationale"),
              remedy: readFormOptionalString(formData, "remedy"),
              approvalRequestId: readFormOptionalString(
                formData,
                "approvalRequestId",
              ),
              availableToAffectedPartyAt: readFormDate(
                formData,
                "availableToAffectedPartyAt",
              ),
              actorUserId: context.actorUserId,
            },
            deps,
          );
          await applyEnforcement(runtime.database, session, result.decision);
          await audit({
            actorId: context.actorUserId,
            actorKind: "user",
            action: "trust_safety.decision.recorded",
            resourceType: "trust_safety_case",
            resourceId: result.case.id,
            outcome: "success",
            reason: `Enforcement decision recorded: ${result.decision.operation}.`,
          });
          if (
            approvedEnforcementOperations.includes(result.decision.operation)
          ) {
            await audit({
              actorId: context.actorUserId,
              actorKind: "user",
              action: "approval.executed",
              resourceType: "approval_request",
              resourceId: result.decision.approvalRequestId ?? "unspecified",
              outcome: "success",
              reason:
                "High-impact enforcement approval executed and requires review.",
            });
          }
        },
      );
      if (formData.get("requestApproval") === "yes")
        return "Enforcement approval requested.";
      return "The enforcement decision was recorded.";
    },
  });
}

export async function decideTrustSafetyAppealAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/trust-safety"),
    run: async () => {
      const context = await requireStaffCapability("trust_safety.decide", {
        sensitive: true,
      });
      const outcome = readFormString(formData, "outcome");
      if (!["upheld", "modified", "overturned"].includes(outcome)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved appeal outcome.",
        );
      }
      const remediationStatus =
        outcome === "upheld" ? "not-applicable" : "pending";
      const runtime = await getPlatformOperationsRuntime();
      const appeal = await runtime.withPrivilegedTransaction(
        async (privileged, audit, session) => {
          const appeal = await decideTrustSafetyAppealById(
            {
              appealId: readFormString(formData, "appealId"),
              reviewerUserId: context.actorUserId,
              outcome: outcome as "upheld" | "modified" | "overturned",
              explanation: readFormString(formData, "explanation"),
              remediationStatus,
            },
            {
              ...runtime.trustSafetyDeps,
              staff: privileged.staff,
              approvals: privileged.approvals,
              repository: new TrustSafetyMongoRepository(
                runtime.database,
                session,
              ),
            },
          );
          await audit({
            actorId: context.actorUserId,
            actorKind: "user",
            action: "trust_safety.appeal.decided",
            resourceType: "trust_safety_appeal",
            resourceId: appeal.id,
            outcome: "success",
            reason: `Appeal decided: ${outcome}.`,
          });
          return appeal;
        },
      );
      if (
        appeal.filedByKind === "learner" &&
        appeal.authenticatedAppellantId &&
        appeal.authenticatedAppellantId === appeal.filedByReference
      )
        await dispatchNotice("appeal", appeal.id);
      return "The appeal decision was recorded.";
    },
  });
}

export async function closeTrustSafetyCaseAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/trust-safety"),
    run: async () => {
      const context = await requireStaffCapability("trust_safety.decide", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      const item = await closeTrustSafetyCase(
        {
          caseId: readFormString(formData, "caseId"),
          actorUserId: context.actorUserId,
        },
        runtime.trustSafetyDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "trust_safety.case.closed",
        resourceType: "trust_safety_case",
        resourceId: item.id,
        outcome: "success",
        reason: "Trust & Safety case closed; historical record preserved.",
      });
      return "The case was closed. Its history is preserved.";
    },
  });
}
