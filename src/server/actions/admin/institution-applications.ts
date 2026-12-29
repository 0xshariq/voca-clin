"use server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import {
  changeApplication,
  type InstitutionApplication,
  institutionApplications,
} from "@/server/application/composition/institution-applications";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { dispatchNotice } from "@/server/application/notifications/events";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import { registerOrganization } from "@/server/modules/organizations";
import { OrganizationRegistrationMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  resolveStaffCapabilities,
  StaffMongoRepository,
} from "@/server/modules/platform-operations";
import { institutionApplicationSchema } from "@/shared/contracts/organizations/create-organization";
import {
  readFormString,
  requireStaffCapability,
  runAdminAction,
} from "./action-helpers";

function target(item: InstitutionApplication, evidence: string) {
  return {
    actionType: "institution_activation" as const,
    targetType: "institution_application",
    targetId: item._id,
    targetVersion: String(item.revision),
    scope: "India pilot",
    payload: { applicant: item.applicant, name: item.values.name, evidence },
  };
}
export async function reviewInstitution(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/organizations",
    run: async () => {
      const context = await requireStaffCapability("organizations.manage", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      const actorId = context.actorUserId;
      const operation = z
        .enum([
          "under review",
          "additional information required",
          "rejected",
          "request",
          "execute",
        ])
        .parse(form.get("operation"));
      const applicationId = await runtime.withAuditTransaction(
        async (session, audit) => {
          const approvals = new ApprovalMongoRepository(
            runtime.database,
            session,
          );
          const staff = new StaffMongoRepository(runtime.database, session);
          const deps = { ...runtime.approvalDeps, approvals, staff };
          const actor = await resolveStaffCapabilities(actorId, deps);
          if (
            !actor.capabilityCodes.includes("organizations.manage") ||
            !actor.staff?.roles.some(
              (role) =>
                role === "platform_owner" || role === "platform_administrator",
            )
          )
            throw new Error("Forbidden");
          const request =
            operation === "execute"
              ? await approvals.findById(readFormString(form, "requestId"))
              : null;
          const item = await (await institutionApplications()).findOne(
            { _id: request?.targetId ?? readFormString(form, "id") },
            { session },
          );
          if (
            !item ||
            item.applicant === actorId ||
            !["submitted", "under review"].includes(item.status)
          )
            throw new Error("Unavailable");
          const reason = z
            .string()
            .trim()
            .min(1)
            .max(500)
            .parse(request?.reason ?? form.get("reason"));
          if (operation === "execute") {
            if (
              !request ||
              request.id !== item.requestId ||
              request.requesterUserId !== actorId ||
              !request.decidedByUserId
            )
              throw new Error("Unavailable");
            const approved = await requireApprovedExecution(
              {
                ...target(item, z.string().parse(request.payload.evidence)),
                approvalRequestId: request.id,
                executorUserId: actorId,
              },
              deps,
            );
            const data = institutionApplicationSchema.parse(item.values);
            if (
              (
                await new UserMongoRepository(
                  runtime.database,
                  session,
                ).findById(item.applicant)
              )?.status !== "active"
            )
              throw new Error("Applicant unavailable");
            const pilot = runtime.database.collection<{
              _id: string;
              institutions: number;
              maximumInstitutions?: number;
            }>("vc_pilot_limits");
            const limits = await pilot.findOneAndUpdate(
              { _id: "india-pilot-1" },
              { $inc: { institutions: 1 } },
              { session, upsert: true, returnDocument: "after" },
            );
            if (
              !limits ||
              limits.institutions > (limits.maximumInstitutions ?? 2)
            )
              throw new Error("Institution limit reached");
            const organizationId = new ObjectId().toHexString();
            await registerOrganization(
              {
                organizationId,
                membershipId: new ObjectId().toHexString(),
                ownerUserId: item.applicant,
                name: data.name,
                legalName: data.legalName,
                at: new Date(),
              },
              {
                repository: new OrganizationRegistrationMongoRepository(
                  runtime.database,
                  session,
                ),
              },
            );
            await runtime.database
              .collection("organizations")
              .updateOne(
                { _id: new ObjectId(organizationId) },
                { $set: { pilot: true } },
                { session },
              );
            await changeApplication(
              item,
              {
                status: "approved",
                organizationId,
                note: "Approved for pilot participation.",
              },
              session,
            );
            await markApprovalExecutedRecord(
              approved,
              { executedByUserId: actorId },
              deps,
            );
          } else if (operation === "request") {
            const evidence = z
              .string()
              .trim()
              .min(1)
              .max(500)
              .parse(form.get("evidence"));
            const approval = await requestApproval(
              {
                ...target({ ...item, revision: item.revision + 1 }, evidence),
                requesterUserId: actorId,
                subjectUserIds: [item.applicant],
                reason,
                summary: "Activate pilot institution " + item.values.name,
              },
              deps,
            );
            await changeApplication(
              item,
              {
                status: "under review",
                reviewer: actorId,
                requestId: approval.id,
                note: "Awaiting independent approval.",
              },
              session,
            );
          } else {
            await changeApplication(
              item,
              {
                status: operation,
                note: reason,
                reviewer: actorId,
                requestId: "",
              },
              session,
            );
          }
          await audit({
            actorId,
            actorKind: "user",
            action: "institution.application." + operation,
            resourceType: "institution_application",
            resourceId: item._id,
            outcome: "success",
            reason,
          });
          return item._id;
        },
      );
      await dispatchNotice("institutionApplication", applicationId);
      return "Institution application updated.";
    },
  });
}
