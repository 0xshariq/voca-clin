"use server";
import { z } from "zod";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { dispatchNotice } from "@/server/application/notifications/events";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  StaffMongoRepository,
} from "@/server/modules/platform-operations";
import { requireStaffCapability, runAdminAction } from "./action-helpers";

export async function changeLearnerStatus(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/users",
    run: async () => {
      const actor = await requireStaffCapability("users.manage", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      const db = runtime.database;
      const notice = await runtime.withAuditTransaction(
        async (session, audit) => {
          const staff = new StaffMongoRepository(db, session);
          const approvals = new ApprovalMongoRepository(db, session);
          const deps = { ...runtime.approvalDeps, staff, approvals };
          const id = String(form.get("requestId") ?? "");
          const request = id ? await approvals.findById(id) : null;
          const userId = z
            .uuid()
            .parse(request?.targetId ?? form.get("userId"));
          const reason = z
            .string()
            .trim()
            .min(1)
            .max(500)
            .parse(request?.reason ?? form.get("reason"));
          const users = new UserMongoRepository(db, session);
          const user = await users.findById(userId);
          if (
            !user ||
            user.status === "deactivated" ||
            actor.actorUserId === userId ||
            (await staff.findByUserId(userId)) ||
            (id && request?.requesterUserId !== actor.actorUserId)
          )
            throw new Error("Unavailable.");
          const status = user.status === "active" ? "suspended" : "active";
          const target = {
            actionType: "account_status" as const,
            targetType: "learner",
            targetId: userId,
            targetVersion: user.updatedAt.toISOString(),
            scope: status,
            payload: { userId, status },
          };
          let notificationId: string | undefined;
          if (request) {
            const approved = await requireApprovedExecution(
              {
                ...target,
                executorUserId: actor.actorUserId,
                approvalRequestId: id,
              },
              deps,
            );
            await users.applySuspension(
              userId,
              status === "suspended",
              new Date(),
            );
            await markApprovalExecutedRecord(
              approved,
              { executedByUserId: actor.actorUserId },
              deps,
            );
          } else {
            const requested = await requestApproval(
              {
                ...target,
                summary:
                  status === "active"
                    ? "Restore learner access"
                    : "Suspend learner access",
                requesterUserId: actor.actorUserId,
                reason,
                subjectUserIds: [userId],
              },
              deps,
            );
            notificationId = requested.id;
          }
          await audit({
            actorId: actor.actorUserId,
            actorKind: "user",
            action: request
              ? "account.status.changed"
              : "account.status.requested",
            resourceType: "learner",
            resourceId: userId,
            outcome: "success",
            reason,
          });
          return notificationId;
        },
      );
      if (notice) await dispatchNotice("approval", notice);
      return "Account status request updated.";
    },
  });
}
