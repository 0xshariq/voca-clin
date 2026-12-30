"use server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import {
  pilotDuration,
  provisionSponsorship,
} from "@/server/modules/commercial/infrastructure/persistence/mongodb/pilot-grants";
import { organizationMembershipsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/membership-mongo-repository";
import { organizationsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/organization-mongo-repository";
import { queueInstitution } from "@/server/modules/organizations/infrastructure/persistence/mongodb/participation-recovery";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  StaffMongoRepository,
} from "@/server/modules/platform-operations";
import {
  readFormString,
  requireStaffCapability,
  runAdminAction,
} from "./action-helpers";

export async function manageSponsorship(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/organizations",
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
        const requestId = readFormString(form, "requestId");
        const approval = requestId ? await approvals.findById(requestId) : null;
        const organizationId =
          approval?.targetId ?? readFormString(form, "organizationId");
        const organizations = runtime.database.collection(
          organizationsCollectionName,
        );
        const filter = { _id: new ObjectId(organizationId), status: "active" };
        const org = await organizations.findOne(filter, { session });
        const pending = org?.sponsorshipRequest;
        if (!pending || pending.requestedBy === actor.actorUserId)
          throw new Error("Unavailable");
        const memberships = runtime.database.collection(
          organizationMembershipsCollectionName,
        );
        if (
          !(await memberships.findOne(
            {
              organizationId,
              userId: pending.requestedBy,
              status: "active",
              roles: { $in: ["owner", "admin"] },
            },
            { session },
          ))
        )
          throw new Error("Authority changed");
        const target = {
          actionType: "institution_sponsorship" as const,
          targetId: organizationId,
          targetType: "organization",
          targetVersion: pending.requestedAt.toISOString(),
          scope: "India pilot",
          payload: {
            requestedBy: pending.requestedBy,
            capabilities: ["learn", "examinations"],
            days: 30,
          },
        };
        const reason = z
          .string()
          .trim()
          .min(1)
          .max(500)
          .parse(approval?.reason ?? form.get("reason"));
        if (requestId) {
          if (
            !approval ||
            approval.requesterUserId !== actor.actorUserId ||
            approval.id !== pending.requestId
          )
            throw new Error("Unavailable");
          const approved = await requireApprovedExecution(
            {
              ...target,
              approvalRequestId: requestId,
              executorUserId: actor.actorUserId,
            },
            deps,
          );
          const at = new Date();
          const endsAt = new Date(at.getTime() + pilotDuration);
          const participants = await memberships
            .find(
              { organizationId, status: "active", roles: "learner" },
              { session },
            )
            .toArray();
          for (const member of participants)
            await provisionSponsorship(runtime.database, session, {
              userId: member.userId,
              organizationId,
              approvalId: requestId,
              at,
              endsAt,
            });
          await organizations.updateOne(
            filter,
            {
              $set: {
                sponsorship: { approvalId: requestId, endsAt },
                updatedAt: at,
              },
              $unset: { sponsorshipRequest: "" },
            },
            { session },
          );
          await queueInstitution(
            runtime.database,
            session,
            organizationId,
            actor.actorUserId,
            at,
          );
          await markApprovalExecutedRecord(
            approved,
            { executedByUserId: actor.actorUserId },
            deps,
          );
        } else {
          const request = await requestApproval(
            {
              ...target,
              requesterUserId: actor.actorUserId,
              subjectUserIds: [pending.requestedBy],
              summary: "Institutional pilot sponsorship for " + org.name,
              reason,
            },
            deps,
          );
          await organizations.updateOne(
            filter,
            { $set: { "sponsorshipRequest.requestId": request.id } },
            { session },
          );
        }
        await audit({
          actorKind: "user",
          actorId: actor.actorUserId,
          action: requestId
            ? "institution.sponsorship.issued"
            : "institution.sponsorship.requested",
          resourceType: "organization",
          resourceId: organizationId,
          outcome: "success",
          reason,
        });
      });
      return "Institution sponsorship updated.";
    },
  });
}
