"use server";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
import { ApplicationError } from "../../application/errors/application-error";
import { applicationErrorCodes } from "../../application/errors/error-code";
import { dispatchNotice } from "../../application/notifications/events";
import {
  assignWorkItem,
  changeWorkItemStatus,
  resolveStaffCapabilities,
} from "../../modules/platform-operations";
import {
  readFormString,
  requireStaffCapability,
  runAdminAction,
} from "./action-helpers";

export async function updateEnquiry(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/enquiries",
    run: async () => {
      const context = await requireStaffCapability("enquiries.handle", {
        sensitive: true,
      });
      const { actorUserId, staff } = context;
      const admin = staff?.roles.includes("platform_administrator");
      const canAssign =
        admin && context.permissions.some((p) => p.code === "enquiries.assign");
      if (!admin && !staff?.roles.includes("support_specialist"))
        throw new Error("Access denied");
      const runtime = await getPlatformOperationsRuntime();
      const item = await runtime.operations.findEnquiry(
        readFormString(form, "id"),
        admin ? null : actorUserId,
      );
      if (!item) throw new Error("Enquiry unavailable");
      if (String(item.revision) !== form.get("revision")) {
        await runtime.recordAudit({
          actorId: actorUserId,
          actorKind: "user",
          action: "enquiry.conflict",
          resourceType: "operational_work_item",
          resourceId: item.id,
          outcome: "failure",
          reason: "Enquiry revision conflict.",
        });
        throw new ApplicationError(
          applicationErrorCodes.conflict,
          "Enquiry changed",
        );
      }
      const at = new Date();
      const action = readFormString(form, "action");
      let updated: ReturnType<typeof assignWorkItem>;
      let note: string | undefined;
      if (action === "assign" && canAssign) {
        const assignedUserId = readFormString(form, "assignee");
        const assignee = await resolveStaffCapabilities(
          assignedUserId,
          runtime.approvalDeps,
        );
        if (
          !assignee.staff?.roles.includes("support_specialist") ||
          !assignee.capabilityCodes.includes("enquiries.handle")
        )
          throw new Error("Invalid assignee");
        updated = assignWorkItem(item, { at, actorUserId, assignedUserId });
      } else if (action === "follow-up") {
        note = readFormString(form, "note");
        if (note.length > 1000) throw new Error("Invalid note");
        const status = readFormString(form, "status");
        if (
          status !== "open" &&
          status !== "in_progress" &&
          status !== "blocked" &&
          status !== "done"
        )
          throw new Error("Invalid status");
        updated = changeWorkItemStatus(item, { at, actorUserId, status });
      } else throw new Error("Invalid operation");
      const saved = await runtime.saveAuditedEnquiry(
        updated,
        item.revision,
        note,
        {
          actorId: actorUserId,
          actorKind: "user",
          action: `enquiry.${action}`,
          resourceType: "operational_work_item",
          resourceId: item.id,
          outcome: "success",
          reason:
            action === "assign"
              ? "Enquiry assignment recorded."
              : "Enquiry follow-up recorded.",
        },
      );
      if (!saved)
        throw new ApplicationError(
          applicationErrorCodes.conflict,
          "Enquiry changed",
        );
      if (action === "assign") await dispatchNotice("queue", item.id);
      else if (note) await dispatchNotice("enquiry", item.id);
      return "Enquiry updated.";
    },
  });
}
