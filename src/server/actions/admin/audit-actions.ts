"use server";

import { getAuditOversightRuntime } from "@/server/application/composition/audit-oversight";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  completeFindingCorrectiveAction,
  createManualAuditFinding,
  escalateAuditIntegrityFailure,
  generateAuditCheckpoint,
  recordFindingCorrectiveAction,
  verifyAuditIntegrity,
  verifyFindingCorrectiveAction,
} from "@/server/modules/audit-oversight";
import {
  readFormOptionalString,
  readFormString,
  requireStaffCapability,
  runAdminAction,
  safeAdminReturnPath,
} from "./action-helpers";

export async function generateAuditCheckpointAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/audit"),
    run: async () => {
      const context = await requireStaffCapability("audit.integrity.manage", {
        sensitive: true,
      });
      const audit = await getAuditOversightRuntime();
      const checkpoint = await generateAuditCheckpoint(audit.integrityDeps);
      const platform = await getPlatformOperationsRuntime();
      await platform.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "audit.checkpoint.generated",
        resourceType: "audit_checkpoint",
        resourceId: checkpoint.id,
        outcome: "success",
        reason: `Signed audit checkpoint generated through sequence ${checkpoint.throughSequence}.`,
      });
      return `Signed checkpoint generated through sequence ${checkpoint.throughSequence}.`;
    },
  });
}

export async function verifyAuditIntegrityAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/audit"),
    run: async () => {
      const context = await requireStaffCapability("audit.integrity.manage", {
        sensitive: true,
      });
      const audit = await getAuditOversightRuntime();
      const report = await verifyAuditIntegrity(audit.integrityDeps);
      const platform = await getPlatformOperationsRuntime();
      if (!report.valid) {
        await escalateAuditIntegrityFailure(
          { failures: report.failures },
          audit.integrityDeps,
        );
        await platform.recordAudit({
          actorId: context.actorUserId,
          actorKind: "user",
          action: "audit.integrity.failure",
          resourceType: "audit_integrity",
          resourceId: report.lastCheckpointId ?? "no-checkpoint",
          outcome: "failure",
          reason: `Audit integrity verification failed: ${report.failures
            .map((failure) => failure.code)
            .join(", ")}.`,
        });
        throw new ApplicationError(
          applicationErrorCodes.unavailable,
          `Audit integrity verification failed (${report.failures.map((failure) => failure.code).join(", ")}). An incident, finding and review flag were opened.`,
        );
      }
      await platform.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "audit.integrity.verified",
        resourceType: "audit_integrity",
        resourceId: report.lastCheckpointId ?? "no-checkpoint",
        outcome: "success",
        reason: `Audit chain, checkpoints and anchors verified through sequence ${report.lastVerifiedSequence}.`,
      });
      return `Integrity verified through sequence ${report.lastVerifiedSequence}.`;
    },
  });
}

export async function createAuditFindingAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/audit"),
    run: async () => {
      const context = await requireStaffCapability("audit.findings.manage", {
        sensitive: true,
      });
      const severity = readFormString(formData, "severity");
      if (!["low", "medium", "high", "critical"].includes(severity)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved finding severity.",
        );
      }
      const audit = await getAuditOversightRuntime();
      const finding = await createManualAuditFinding(
        {
          title: readFormString(formData, "title"),
          description: readFormString(formData, "description"),
          severity: severity as "low" | "medium" | "high" | "critical",
          relatedCheckpointId: readFormOptionalString(
            formData,
            "relatedCheckpointId",
          ),
          actorUserId: context.actorUserId,
        },
        audit.oversightDeps,
      );
      const platform = await getPlatformOperationsRuntime();
      await platform.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "audit.finding.created",
        resourceType: "audit_finding",
        resourceId: finding.id,
        outcome: "success",
        reason: `Audit finding created (${finding.severity}).`,
      });
      return "The audit finding was recorded.";
    },
  });
}

export async function recordCorrectiveActionAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/audit"),
    run: async () => {
      const context = await requireStaffCapability("audit.findings.manage", {
        sensitive: true,
      });
      const audit = await getAuditOversightRuntime();
      const finding = await recordFindingCorrectiveAction(
        {
          findingId: readFormString(formData, "findingId"),
          description: readFormString(formData, "description"),
          actorUserId: context.actorUserId,
        },
        audit.oversightDeps,
      );
      const platform = await getPlatformOperationsRuntime();
      await platform.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "audit.corrective-action.recorded",
        resourceType: "audit_finding",
        resourceId: finding.id,
        outcome: "success",
        reason: "Corrective action recorded on an audit finding.",
      });
      return "The corrective action was recorded.";
    },
  });
}

export async function completeCorrectiveActionAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/audit"),
    run: async () => {
      const context = await requireStaffCapability("audit.findings.manage", {
        sensitive: true,
      });
      const audit = await getAuditOversightRuntime();
      await completeFindingCorrectiveAction(
        {
          findingId: readFormString(formData, "findingId"),
          actionId: readFormString(formData, "actionId"),
          actorUserId: context.actorUserId,
        },
        audit.oversightDeps,
      );
      return "The corrective action was marked complete and requires independent verification.";
    },
  });
}

export async function verifyCorrectiveActionAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/audit"),
    run: async () => {
      const context = await requireStaffCapability("audit.corrective.verify", {
        sensitive: true,
      });
      const audit = await getAuditOversightRuntime();
      const finding = await verifyFindingCorrectiveAction(
        {
          findingId: readFormString(formData, "findingId"),
          actionId: readFormString(formData, "actionId"),
          note: readFormString(formData, "note"),
          verifierUserId: context.actorUserId,
        },
        audit.oversightDeps,
      );
      const platform = await getPlatformOperationsRuntime();
      await platform.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "audit.corrective-action.verified",
        resourceType: "audit_finding",
        resourceId: finding.id,
        outcome: "success",
        reason: "Corrective action independently verified by an Auditor.",
      });
      return "The corrective action was independently verified.";
    },
  });
}
