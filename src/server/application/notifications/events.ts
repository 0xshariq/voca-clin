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
import { NotificationStore } from "./notification-store";
import { evaluateAssignmentReminders } from "./run-reminders";

const events = {
  "assignment-published": ["New assignment", "/learn"],
  "assignment-updated": ["Assignment updated", "/learn"],
  "approval-request": ["Approval requested", "/admin/approvals"],
  "approval-decision": ["Approval decision recorded", "/admin/approvals"],
  "case-assigned": ["Case assigned", "/admin/trust-safety"],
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

export async function notifyAssignment(
  assignment: OrganizationAssignment,
  type: "assignment-published" | "assignment-updated",
) {
  try {
    const runtime = await getOrganizationsRuntime();
    const targets = await listTargetedLearnerUserIds(
      assignment,
      runtime.participation,
    );
    for (const userId of targets) {
      try {
        await notify(
          type,
          userId,
          type === "assignment-published"
            ? assignment.id
            : `${assignment.id}:${assignment.revision}`,
          assignment.dueAt,
        );
      } catch {
        logger.warn("assignment.notification.failed", { operation: type });
      }
    }
    await evaluateAssignmentReminders(assignment.organizationId, assignment.id);
  } catch {
    logger.warn("assignment.notification.failed", { operation: type });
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
