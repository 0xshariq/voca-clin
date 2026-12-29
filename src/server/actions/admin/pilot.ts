"use server";
import { z } from "zod";
import {
  type PilotRequest,
  pilotId,
  pilotRequests,
} from "@/server/application/composition/pilot";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { entitlementGrantsCollectionName } from "@/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository";
import { reservePilotParticipant } from "@/server/modules/commercial/infrastructure/persistence/mongodb/pilot-grants";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  StaffMongoRepository,
} from "@/server/modules/platform-operations";
import { requireStaffCapability, runAdminAction } from "./action-helpers";

function target(item: PilotRequest) {
  return {
    actionType: "pilot_access" as const,
    targetType: "pilot_request",
    targetId: item._id,
    targetVersion: item.confirmedAt.toISOString(),
    scope: pilotId,
    payload: {
      userId: item._id,
      capabilities: ["learn", "examinations"],
      policy: pilotId,
    },
  };
}
export async function managePilot(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/approvals",
    run: async () => {
      const actor = await requireStaffCapability("pilot.request", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        const approvals = new ApprovalMongoRepository(
          runtime.database,
          session,
        );
        const deps = {
          ...runtime.approvalDeps,
          approvals,
          staff: new StaffMongoRepository(runtime.database, session),
        };
        const id = String(form.get("requestId") ?? "");
        const request = id ? await approvals.findById(id) : null;
        const requests = await pilotRequests();
        const item = await requests.findOne(
          {
            _id: request?.targetId ?? String(form.get("userId")),
            status: "pending",
            policy: pilotId,
          },
          { session },
        );
        if (
          !item ||
          item._id === actor.actorUserId ||
          (
            await new UserMongoRepository(runtime.database, session).findById(
              item._id,
            )
          )?.status !== "active"
        )
          throw new Error("Unavailable");
        if (id) {
          if (
            !request ||
            request.id !== item.requestId ||
            request.requesterUserId !== actor.actorUserId
          )
            throw new Error("Unavailable");
          const approved = await requireApprovedExecution(
            {
              ...target(item),
              approvalRequestId: id,
              executorUserId: actor.actorUserId,
            },
            deps,
          );
          const now = new Date();
          const endsAt = await reservePilotParticipant(
            runtime.database,
            session,
            item._id,
            now,
          );
          await runtime.database
            .collection<{
              _id: string;
              subjectUserId: string;
              source: { kind: string; userId: string };
              capabilities: string[];
              startsAt: Date;
              endsAt: Date;
              revokedAt: null;
              policy: string;
              approvalRequestId: string;
            }>(entitlementGrantsCollectionName)
            .insertOne(
              {
                _id: pilotId + ":" + item._id,
                subjectUserId: item._id,
                source: { kind: "personal", userId: item._id },
                capabilities: ["learn", "examinations"],
                startsAt: now,
                endsAt,
                revokedAt: null,
                policy: pilotId,
                approvalRequestId: id,
              },
              { session },
            );
          await requests.updateOne(
            { _id: item._id },
            { $set: { status: "approved" } },
            { session },
          );
          await markApprovalExecutedRecord(
            approved,
            { executedByUserId: actor.actorUserId },
            deps,
          );
        } else {
          const reason = z
            .string()
            .trim()
            .min(1)
            .max(500)
            .parse(form.get("reason"));
          const approval = await requestApproval(
            {
              ...target(item),
              reason,
              summary: "Controlled pilot admission",
              requesterUserId: actor.actorUserId,
              subjectUserIds: [item._id],
            },
            deps,
          );
          await requests.updateOne(
            { _id: item._id },
            { $set: { requestId: approval.id } },
            { session },
          );
        }
        await audit({
          actorId: actor.actorUserId,
          actorKind: "user",
          action: id ? "pilot.grant.issued" : "pilot.approval.requested",
          resourceType: "pilot_request",
          resourceId: item._id,
          outcome: "success",
          reason: "Controlled pilot access.",
        });
      });
      return "Pilot access updated.";
    },
  });
}
