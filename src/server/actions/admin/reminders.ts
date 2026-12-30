"use server";
import { getOrganizationsRuntime } from "../../application/composition/organizations";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
import { notifyAssignment } from "../../application/notifications/events";
import {
  evaluateAssignmentReminders,
  evaluateGrantReminders,
} from "../../application/notifications/run-reminders";
import {
  readFormString,
  requireStaffCapability,
  runAdminAction,
} from "./action-helpers";

export async function runReminderEvaluation(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/settings",
    run: async () => {
      const operation = readFormString(form, "operation");
      if (operation !== "assignment" && operation !== "privileged")
        throw new Error("Invalid operation");
      const context = await requireStaffCapability(
        operation === "assignment"
          ? "reminders.assignment"
          : "reminders.privileged",
        { sensitive: true },
      );
      const resourceId = readFormString(form, "resourceId").trim();
      if (!resourceId || resourceId.length > 160)
        throw new Error("Invalid target");
      const runtime = await getPlatformOperationsRuntime();
      const organizationId = readFormString(form, "organizationId").trim();
      const assignment =
        operation === "assignment"
          ? await (
              await getOrganizationsRuntime()
            ).assignments.findByIdForTenant({
              organizationId,
              assignmentId: resourceId,
            })
          : null;
      if (operation === "assignment" && !assignment)
        throw new Error("Assignment unavailable");
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "operations.reminders.requested",
        resourceType: operation,
        resourceId,
        outcome: "success",
        reason: "Manual reminder evaluation requested.",
      });
      if (assignment) {
        await notifyAssignment(assignment);
        await evaluateAssignmentReminders(organizationId, resourceId);
      } else await evaluateGrantReminders(resourceId);
      return "Reminder evaluation completed.";
    },
  });
}
