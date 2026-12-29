"use server";

import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  activateOperationalProcedureWithApproval,
  addOperationalWorkItemNote,
  applyPlatformSettingChange,
  assignOperationalWorkItem,
  changeOperationalWorkItemPriority,
  changeOperationalWorkItemStatus,
  changePlatformIncidentStatus,
  createOperationalChangeRequest,
  createOperationalProcedureDraft,
  createOperationalRelease,
  createOperationalWorkItem,
  openPlatformIncident,
  proposePlatformSettingChange,
  recordReleaseDeployment,
  requestProcedureActivation,
  retireOperationalProcedureById,
  setOperationalChangeRequestStatus,
  setOperationalWorkItemDueDate,
  submitOperationalProcedureDraft,
} from "@/server/modules/platform-operations";
import { requireOperationalAudit } from "../../application/composition/audit-oversight";
import { dispatchNotice } from "../../application/notifications/events";
import {
  readFormDate,
  readFormInt,
  readFormOptionalString,
  readFormString,
  requireStaffCapability,
  runAdminAction,
  safeAdminReturnPath,
} from "./action-helpers";

const priorities = ["P0", "P1", "P2", "P3"] as const;
type Priority = (typeof priorities)[number];

function readPriority(formData: FormData): Priority {
  const value = readFormString(formData, "priority");
  if (!priorities.includes(value as Priority)) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "Choose a P0–P3 priority.",
    );
  }
  return value as Priority;
}

export async function createWorkItemAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const queue = readFormString(formData, "queue");
      if (
        ![
          "support",
          "trust_safety",
          "operations",
          "governance",
          "platform",
        ].includes(queue)
      ) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved work queue.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const item = await createOperationalWorkItem(
        {
          title: readFormString(formData, "title"),
          description: readFormOptionalString(formData, "description") ?? "",
          queue: queue as
            | "support"
            | "trust_safety"
            | "operations"
            | "governance"
            | "platform",
          priority: readPriority(formData),
          assignedUserId: readFormOptionalString(formData, "assignedUserId"),
          assignedRole: readFormOptionalString(formData, "assignedRole"),
          dueAt: readFormDate(formData, "dueAt"),
          sourceEventKey: readFormOptionalString(formData, "sourceEventKey"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "operations.work-item.created",
        resourceType: "operational_work_item",
        resourceId: item.id,
        outcome: "success",
        reason: `Operational work item created in ${item.queue} queue (${item.priority}).`,
      });
      await dispatchNotice("queue", item.id);
      return "The operational task was created.";
    },
  });
}

export async function assignWorkItemAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      const item = await assignOperationalWorkItem(
        {
          workItemId: readFormString(formData, "workItemId"),
          assignedUserId: readFormOptionalString(formData, "assignedUserId"),
          assignedRole: readFormOptionalString(formData, "assignedRole"),
          note: readFormOptionalString(formData, "note") ?? undefined,
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "operations.work-item.assigned",
        resourceType: "operational_work_item",
        resourceId: item.id,
        outcome: "success",
        reason: "Operational work item assigned or handed off.",
      });
      await dispatchNotice("queue", item.id);
      return "The task assignment was recorded.";
    },
  });
}

export async function changeWorkItemStatusAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const status = readFormString(formData, "status");
      if (!["open", "in_progress", "blocked", "done"].includes(status)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved task status.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const item = await changeOperationalWorkItemStatus(
        {
          workItemId: readFormString(formData, "workItemId"),
          status: status as "open" | "in_progress" | "blocked" | "done",
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "operations.work-item.status-changed",
        resourceType: "operational_work_item",
        resourceId: item.id,
        outcome: "success",
        reason: `Task status changed to ${status}.`,
      });
      return "The task status was updated.";
    },
  });
}

export async function changeWorkItemPriorityAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      const item = await changeOperationalWorkItemPriority(
        {
          workItemId: readFormString(formData, "workItemId"),
          priority: readPriority(formData),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "operations.work-item.priority-changed",
        resourceType: "operational_work_item",
        resourceId: item.id,
        outcome: "success",
        reason: `Task priority changed to ${item.priority}.`,
      });
      return "The task priority was updated.";
    },
  });
}

export async function setWorkItemDueDateAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      const item = await setOperationalWorkItemDueDate(
        {
          workItemId: readFormString(formData, "workItemId"),
          dueAt: readFormDate(formData, "dueAt"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "operations.work-item.due-date-set",
        resourceType: "operational_work_item",
        resourceId: item.id,
        outcome: "success",
        reason: "Manual task due date updated (no SLA commitment).",
      });
      return "The manual due date was updated.";
    },
  });
}

export async function addWorkItemNoteAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      const item = await addOperationalWorkItemNote(
        {
          workItemId: readFormString(formData, "workItemId"),
          note: readFormString(formData, "note"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "operations.work-item.note-added",
        resourceType: "operational_work_item",
        resourceId: item.id,
        outcome: "success",
        reason: "Operational history note appended.",
      });
      return "The note was appended to operational history.";
    },
  });
}

export async function openPlatformIncidentAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      const incident = await openPlatformIncident(
        {
          title: readFormString(formData, "title"),
          summary: readFormString(formData, "summary"),
          severity: readPriority(formData),
          ownerUserId: readFormOptionalString(formData, "ownerUserId"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "incident.opened",
        resourceType: "platform_incident",
        resourceId: incident.id,
        outcome: "success",
        reason: `Platform incident opened (${incident.severity}).`,
      });
      return "The platform incident was opened.";
    },
  });
}

export async function changePlatformIncidentStatusAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const status = readFormString(formData, "status");
      if (!["open", "mitigating", "monitoring", "resolved"].includes(status)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved incident status.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const incident = await changePlatformIncidentStatus(
        {
          incidentId: readFormString(formData, "incidentId"),
          status: status as "open" | "mitigating" | "monitoring" | "resolved",
          note: readFormOptionalString(formData, "note") ?? undefined,
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "incident.status-changed",
        resourceType: "platform_incident",
        resourceId: incident.id,
        outcome: "success",
        reason: `Incident status changed to ${status}.`,
      });
      return "The incident status was updated.";
    },
  });
}

export async function createChangeRequestAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      const change = await createOperationalChangeRequest(
        {
          title: readFormString(formData, "title"),
          description: readFormString(formData, "description"),
          risk: readPriority(formData),
          rollbackPlan: readFormString(formData, "rollbackPlan"),
          mitigation: readFormString(formData, "mitigation"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "change.requested",
        resourceType: "change_request",
        resourceId: change.id,
        outcome: "success",
        reason: `Change request created (${change.risk}).`,
      });
      return "The change request was recorded.";
    },
  });
}

export async function setChangeRequestStatusAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage", {
        sensitive: readFormString(formData, "status") === "approved",
      });
      const status = readFormString(formData, "status");
      if (
        ![
          "draft",
          "submitted",
          "approved",
          "implemented",
          "rolled-back",
        ].includes(status)
      ) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved change request status.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const change = await setOperationalChangeRequestStatus(
        {
          changeRequestId: readFormString(formData, "changeRequestId"),
          status: status as
            | "draft"
            | "submitted"
            | "approved"
            | "implemented"
            | "rolled-back",
          approvalRequestId: readFormOptionalString(
            formData,
            "approvalRequestId",
          ),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action:
          status === "approved" ? "approval.executed" : "change.status-changed",
        resourceType: "change_request",
        resourceId: change.id,
        outcome: "success",
        reason: `Change request status set to ${status}.`,
      });
      return `Change request marked ${status}.`;
    },
  });
}

export async function createReleaseRecordAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const checklist = [
        {
          label: readFormString(formData, "checklistLabel"),
          status: "pending" as const,
        },
      ].filter((item) => item.label.trim());
      const runtime = await getPlatformOperationsRuntime();
      const release = await createOperationalRelease(
        {
          version: readFormString(formData, "version"),
          summary: readFormString(formData, "summary"),
          readinessChecklist: checklist,
          rollbackPlan: readFormString(formData, "rollbackPlan"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "release.recorded",
        resourceType: "release_record",
        resourceId: release.id,
        outcome: "success",
        reason: `Release record created for version ${release.version}.`,
      });
      return "The release record was created.";
    },
  });
}

export async function recordDeploymentHistoryAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const outcome = readFormString(formData, "outcome");
      if (
        !["planned", "succeeded", "failed", "rolled-back"].includes(outcome)
      ) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved deployment outcome.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const release = await recordReleaseDeployment(
        {
          releaseId: readFormString(formData, "releaseId"),
          version: readFormString(formData, "version"),
          environment: readFormString(formData, "environment"),
          outcome: outcome as
            | "planned"
            | "succeeded"
            | "failed"
            | "rolled-back",
          note: readFormString(formData, "note"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "release.deployment-recorded",
        resourceType: "release_record",
        resourceId: release.id,
        outcome: "success",
        reason:
          "Deployment history entered manually; no deployment execution occurred.",
      });
      return "The manual deployment history entry was recorded.";
    },
  });
}

export async function createProcedureDraftAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      const procedure = await createOperationalProcedureDraft(
        {
          title: readFormString(formData, "title"),
          body: readFormString(formData, "body"),
          version: readFormInt(formData, "version") ?? 1,
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "procedure.draft-created",
        resourceType: "operational_procedure",
        resourceId: procedure.id,
        outcome: "success",
        reason: "Versioned procedure draft created.",
      });
      return "The procedure draft was created.";
    },
  });
}

export async function submitProcedureAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      await submitOperationalProcedureDraft(
        {
          procedureId: readFormString(formData, "procedureId"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      return "The procedure was submitted for independent approval.";
    },
  });
}

export async function requestProcedureActivationAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      await requestProcedureActivation(
        {
          procedureId: readFormString(formData, "procedureId"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      return "Procedure activation submitted to the Approval Center.";
    },
  });
}

export async function activateProcedureAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("settings.manage", {
        sensitive: true,
      });
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      const procedure = await activateOperationalProcedureWithApproval(
        {
          procedureId: readFormString(formData, "procedureId"),
          approvalRequestId: readFormString(formData, "approvalRequestId"),
          activatedByUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "procedure.activated",
        resourceType: "operational_procedure",
        resourceId: procedure.id,
        outcome: "success",
        reason: "Procedure activated after independent approval.",
      });
      return "The procedure is now the active version.";
    },
  });
}

export async function retireProcedureAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("operations.manage");
      const runtime = await getPlatformOperationsRuntime();
      const procedure = await retireOperationalProcedureById(
        {
          procedureId: readFormString(formData, "procedureId"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "procedure.retired",
        resourceType: "operational_procedure",
        resourceId: procedure.id,
        outcome: "success",
        reason: "Procedure version retired; historical version preserved.",
      });
      return "The procedure version was retired.";
    },
  });
}

export async function proposeSettingChangeAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("settings.manage");
      const runtime = await getPlatformOperationsRuntime();
      const request = await proposePlatformSettingChange(
        {
          key: readFormString(formData, "key"),
          value: readFormString(formData, "value"),
          actorUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "settings.change-requested",
        resourceType: "platform_setting",
        resourceId: request.targetId,
        outcome: "success",
        reason:
          "Operational configuration change proposed for independent approval.",
      });
      return "The configuration change was submitted to the Approval Center.";
    },
  });
}

export async function applySettingChangeAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings"),
    run: async () => {
      const context = await requireStaffCapability("settings.manage", {
        sensitive: true,
      });
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      const entry = await applyPlatformSettingChange(
        {
          approvalRequestId: readFormString(formData, "approvalRequestId"),
          key: readFormString(formData, "key"),
          value: readFormString(formData, "value"),
          appliedByUserId: context.actorUserId,
        },
        runtime.operationsDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "settings.changed",
        resourceType: "platform_setting",
        resourceId: entry.key,
        outcome: "success",
        reason:
          "Operational setting changed after independent approval; history appended.",
      });
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "approval.executed",
        resourceType: "approval_request",
        resourceId: entry.approvalRequestId,
        outcome: "success",
        reason: "Platform configuration approval executed and requires review.",
      });
      return "The operational setting was applied and recorded in history.";
    },
  });
}
