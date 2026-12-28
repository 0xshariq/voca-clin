"use server";
import {
  discoveryTitle,
  indexDiscovery,
} from "../../application/composition/discovery";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
import { notifyApprovers } from "../../application/notifications/events";
import {
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
} from "../../modules/platform-operations";
import {
  readFormString,
  requireStaffCapability,
  runAdminAction,
} from "./action-helpers";

export async function requestDiscovery(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/approvals",
    run: async () => {
      const { actorUserId } = await requireStaffCapability(
        "content.governance",
        { sensitive: true },
      );
      const kind = readFormString(form, "kind");
      const resourceId = readFormString(form, "resourceId");
      const version = readFormString(form, "version");
      const action = readFormString(form, "action");
      const audience = readFormString(form, "audience");
      if (audience !== "public" && audience !== "learner")
        throw new Error("Invalid audience.");
      if (
        !["curriculum", "learning", "examinations"].includes(kind) ||
        !["authorize", "revoke"].includes(action)
      )
        throw new Error("Invalid discovery request.");
      const runtime = await getPlatformOperationsRuntime();
      const discoverable = action === "authorize";
      if (discoverable && !(await discoveryTitle(kind, resourceId, version)))
        throw new Error("Version unavailable.");
      const request = await requestApproval(
        {
          actionType: "discovery_authorization",
          targetType: kind,
          targetId: resourceId,
          targetVersion: version,
          scope: audience,
          payload: { discoverable },
          requesterUserId: actorUserId,
          summary: discoverable
            ? "Authorize public discovery"
            : "Revoke public discovery",
          reason: readFormString(form, "reason"),
        },
        runtime.approvalDeps,
      );
      await runtime.recordAudit({
        actorId: actorUserId,
        actorKind: "user",
        action: "discovery.requested",
        resourceType: "approval_request",
        resourceId: request.id,
        outcome: "success",
        reason: request.summary,
      });
      await notifyApprovers(request);
      return "Discovery request submitted for independent review.";
    },
  });
}

export async function executeDiscovery(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/approvals",
    run: async () => {
      const { actorUserId } = await requireStaffCapability(
        "content.governance",
        { sensitive: true },
      );
      const runtime = await getPlatformOperationsRuntime();
      const record = await runtime.approvals.findById(
        readFormString(form, "requestId"),
      );
      if (
        !record?.targetVersion ||
        record.requesterUserId !== actorUserId ||
        (record.scope !== "public" && record.scope !== "learner") ||
        typeof record.payload.discoverable !== "boolean"
      )
        throw new Error("Invalid discovery approval.");
      const {
        targetType: kind,
        targetId: resourceId,
        targetVersion: version,
      } = record;
      const request = await requireApprovedExecution(
        {
          approvalRequestId: record.id,
          executorUserId: actorUserId,
          actionType: "discovery_authorization",
          targetType: kind,
          targetId: resourceId,
          targetVersion: version,
          scope: record.scope,
          payload: record.payload,
        },
        runtime.approvalDeps,
      );
      if (
        kind !== "curriculum" &&
        kind !== "learning" &&
        kind !== "examinations"
      )
        throw new Error("Invalid resource.");
      if (request.payload.discoverable) {
        const title = await discoveryTitle(kind, resourceId, version);
        if (!title) throw new Error("Version unavailable.");
        await indexDiscovery({
          audience: record.scope,
          approvalId: request.id,
          kind,
          resourceId,
          version,
          title,
        });
      }
      await runtime.recordAudit({
        actorId: actorUserId,
        actorKind: "user",
        action: "discovery.execution_requested",
        resourceType: "approval_request",
        resourceId: request.id,
        outcome: "success",
        reason: request.summary,
      });
      await markApprovalExecutedRecord(
        request,
        { executedByUserId: actorUserId },
        runtime.approvalDeps,
      );
      return "Discovery authorization updated.";
    },
  });
}
