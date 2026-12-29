"use server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { resourceLimits } from "@/server/infrastructure/persistence/mongodb/resource-capacity";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  StaffMongoRepository,
} from "@/server/modules/platform-operations";
import { requireStaffCapability, runAdminAction } from "./action-helpers";

const input = z.object({
  kind: z.enum(["pilot", "personal", "institution"]),
  owner: z.string().trim().min(1).max(128),
  resource: z.string().trim().min(1).max(40),
  maximum: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});
const pilot = { maximumInstitutions: 2, maximumParticipants: 100 };
const seats = {
  maximumSeats: 60,
  maximumLearners: 50,
  maximumStaff: 10,
  maximumInvitations: 25,
};

export async function changeCapacity(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/approvals",
    run: async () => {
      const actor = await requireStaffCapability("settings.manage", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      const db = runtime.database;
      await runtime.withAuditTransaction(async (session, audit) => {
        const approvals = new ApprovalMongoRepository(db, session);
        const deps = {
          ...runtime.approvalDeps,
          approvals,
          staff: new StaffMongoRepository(db, session),
        };
        const id = String(form.get("requestId") ?? "");
        const request = id ? await approvals.findById(id) : null;
        if (id && request?.requesterUserId !== actor.actorUserId)
          throw new Error("Unavailable");
        const payload = input.parse(
          request?.payload ?? Object.fromEntries(form),
        );
        const { kind, owner, resource, maximum } = payload;
        const reason = z
          .string()
          .trim()
          .min(1)
          .max(500)
          .parse(request?.reason ?? form.get("reason"));
        const pilotLimit =
          kind === "pilot" &&
          Object.hasOwn(pilot, resource) &&
          owner === "india-pilot-1";
        const seatLimit =
          kind === "institution" && Object.hasOwn(seats, resource);
        const resourceLimit =
          kind !== "pilot" && Object.hasOwn(resourceLimits[kind], resource);
        if (!pilotLimit && !seatLimit && !resourceLimit)
          throw new Error("Unavailable");
        const key = JSON.stringify([kind, owner, resource]);
        const policy = db.collection<{ _id: string; revision: number }>(
          "vc_resource_capacity",
        );
        const current = await policy.findOne({ _id: key }, { session });
        const target = {
          actionType: "capacity_change" as const,
          targetType: "capacity",
          targetId: owner,
          targetVersion: String(current?.revision ?? 0),
          scope: kind,
          payload,
        };
        if (request) {
          const approved = await requireApprovedExecution(
            {
              ...target,
              approvalRequestId: id,
              executorUserId: actor.actorUserId,
            },
            deps,
          );
          await policy.updateOne(
            { _id: key },
            { $inc: { revision: 1 }, $set: { maximum } },
            { upsert: true, session },
          );
          if (pilotLimit)
            await db
              .collection<{ _id: string }>("vc_pilot_limits")
              .updateOne(
                { _id: owner },
                { $set: { [resource]: maximum } },
                { upsert: true, session },
              );
          if (seatLimit) {
            const result = await db
              .collection("organizations")
              .updateOne(
                { _id: new ObjectId(owner), status: "active" },
                { $set: { [resource]: maximum } },
                { session },
              );
            if (!result.matchedCount) throw new Error("Unavailable");
          }
          await markApprovalExecutedRecord(
            approved,
            { executedByUserId: actor.actorUserId },
            deps,
          );
        } else {
          await requestApproval(
            {
              ...target,
              reason,
              summary: `Set ${resource} to ${maximum}`,
              requesterUserId: actor.actorUserId,
              subjectUserIds: kind === "personal" ? [owner] : [],
            },
            deps,
          );
        }
        await audit({
          actorId: actor.actorUserId,
          actorKind: "user",
          action: request ? "capacity.changed" : "capacity.requested",
          resourceType: "capacity",
          resourceId: key,
          outcome: "success",
          reason,
        });
      });
      return "Capacity request updated.";
    },
  });
}
