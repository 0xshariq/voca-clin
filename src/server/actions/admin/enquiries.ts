"use server";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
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
      const admin =
        staff?.roles.includes("platform_administrator") &&
        context.permissions.some((p) => p.code === "enquiries.assign");
      if (!admin && !staff?.roles.includes("support_specialist"))
        throw new Error("Access denied");
      const runtime = await getPlatformOperationsRuntime();
      const item = await runtime.operations.findEnquiry(
        readFormString(form, "id"),
        admin ? null : actorUserId,
      );
      if (!item || String(item.revision) !== form.get("revision"))
        throw new Error("Enquiry unavailable");
      const at = new Date();
      const action = readFormString(form, "action");
      let updated: ReturnType<typeof assignWorkItem>;
      let note: string | undefined;
      if (action === "assign" && admin) {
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
      await runtime.recordAudit({
        actorId: actorUserId,
        actorKind: "user",
        action: `enquiry.${action}`,
        resourceType: "operational_work_item",
        resourceId: item.id,
        outcome: "success",
        reason:
          action === "assign"
            ? "Enquiry assignment requested."
            : "Enquiry follow-up requested.",
      });
      if (
        !(await runtime.operations.saveEnquiryTask(
          updated,
          item.revision,
          note,
        ))
      )
        throw new Error("Enquiry changed");
      return "Enquiry updated.";
    },
  });
}
