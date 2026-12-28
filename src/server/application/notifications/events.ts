import "server-only";
import { logger } from "../../infrastructure/observability";
import { getDatabase } from "../../infrastructure/persistence/mongodb";
import {
  listTargetedLearnerUserIds,
  type OrganizationAssignment,
} from "../../modules/organizations";
import {
  type ApprovalRequest,
  resolveStaffCapabilities,
} from "../../modules/platform-operations";
import { getOrganizationsRuntime } from "../composition/organizations";
import { getPlatformOperationsRuntime } from "../composition/platform-operations";
import { processAssignmentJob } from "./assignment-outbox";
import { NotificationStore } from "./notification-store";
import { evaluateAssignmentReminders } from "./run-reminders";

const events = {
  "staff-invitation": ["Staff invitation", "/admin/invitations/accept"],
  "institution-invitation": [
    "Institution invitation",
    "/institution/invitations/accept",
  ],
  "assignment-withdrawn": ["Assignment withdrawn", "/learn"],
  "assignment-published": ["New assignment", "/learn"],
  "assignment-updated": ["Assignment updated", "/learn"],
  "approval-request": ["Approval requested", "/admin/approvals"],
  "approval-decision": ["Approval decision recorded", "/admin/approvals"],
  "case-assigned": ["Case assigned", "/admin/trust-safety"],
  "emergency-access": ["Emergency access recorded", "/admin/approvals"],
  "queue-handoff": ["Task assigned", "/admin/settings"],
  "appeal-outcome": ["Appeal decision recorded", "/learn"],
} as const;

export async function notify(
  type: keyof typeof events,
  recipientUserId: string,
  sourceId: string,
  deadline: Date | null = null,
) {
  const [title, destination] = events[type];
  await new NotificationStore(await getDatabase()).insert({
    type,
    recipientUserId,
    sourceId,
    deadline,
    title,
    destination,
    body: "Open your workspace for details.",
    createdAt: new Date(),
  });
}

export async function notifyAssignment(assignment: OrganizationAssignment) {
  try {
    const runtime = await getOrganizationsRuntime();
    await processAssignmentJob(
      runtime.database,
      assignment.organizationId,
      assignment.id,
      async (job) => {
        const current = await runtime.assignments.findByIdForTenant({
          organizationId: job.organizationId,
          assignmentId: job.assignmentId,
        });
        const org = await runtime.organizations.findByIdForTenant({
          organizationId: job.organizationId,
        });
        if (
          !current ||
          org?.status !== "active" ||
          (current.status !== "published" &&
            job.type !== "assignment-withdrawn")
        )
          return false;
        if (
          job.type === "assignment-withdrawn" &&
          current.status !== "cancelled"
        )
          return false;
        const targets = await listTargetedLearnerUserIds(
          current,
          runtime.participation,
        );
        for (const userId of targets) {
          await notify(
            job.type,
            userId,
            job.type === "assignment-published"
              ? current.id
              : `${current.id}:${job.revision}`,
            job.type === "assignment-withdrawn" ? null : current.dueAt,
          );
        }
        await evaluateAssignmentReminders(current.organizationId, current.id);
        return true;
      },
    );
  } catch {
    logger.warn("assignment.notification.failed", {
      operation: "assignment-delivery",
    });
  }
}

export async function notifyQueue(
  item: import("../../modules/platform-operations").WorkItem,
) {
  const runtime = await getPlatformOperationsRuntime();
  for (const staff of await runtime.staff.listStaff()) {
    if (
      staff.status !== "active" ||
      (item.assignedUserId
        ? item.assignedUserId !== staff.userId
        : !staff.roles.some((role) => role === item.assignedRole))
    )
      continue;
    const permissions = await resolveStaffCapabilities(
      staff.userId,
      runtime.approvalDeps,
    );
    if (permissions.capabilityCodes.includes("operations.read"))
      await notify(
        "queue-handoff",
        staff.userId,
        `${item.id}:${item.revision}`,
      );
  }
}

export async function notifyEmergency(
  grant: import("../../modules/platform-operations").EmergencyAccessGrant,
) {
  const runtime = await getPlatformOperationsRuntime();
  for (const staff of await runtime.staff.listStaff()) {
    if (staff.status !== "active" || staff.userId === grant.invokerUserId)
      continue;
    const permissions = await resolveStaffCapabilities(
      staff.userId,
      runtime.approvalDeps,
    );
    if (
      staff.userId === grant.recipientUserId ||
      permissions.capabilityCodes.includes("emergency_access.review")
    ) {
      await notify("emergency-access", staff.userId, grant.id, grant.expiresAt);
    }
  }
}

export async function notifyApprovers(request: ApprovalRequest) {
  const runtime = await getPlatformOperationsRuntime();
  for (const staff of await runtime.staff.listStaff()) {
    if (
      staff.status !== "active" ||
      staff.userId === request.requesterUserId ||
      request.conflictedUserIds.includes(staff.userId) ||
      request.subjectUserIds.includes(staff.userId)
    )
      continue;
    const resolved = await resolveStaffCapabilities(
      staff.userId,
      runtime.approvalDeps,
    );
    if (resolved.capabilityCodes.includes(request.requiredApproverCapability)) {
      await notify(
        "approval-request",
        staff.userId,
        request.id,
        request.expiresAt,
      );
    }
  }
}
