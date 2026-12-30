"use server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { organizationMembershipsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/membership-mongo-repository";
import { organizationsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/organization-mongo-repository";
import { queueInstitution } from "@/server/modules/organizations/infrastructure/persistence/mongodb/participation-recovery";
import {
  readFormString,
  requireStaffCapability,
  runAdminAction,
} from "./action-helpers";

export async function reviewInstitutionSettings(form: FormData) {
  const id = readFormString(form, "organizationId");
  await runAdminAction({
    returnTo: "/admin/organizations/" + encodeURIComponent(id),
    run: async () => {
      const actor = await requireStaffCapability("organizations.manage", {
        sensitive: true,
      });
      const operation = z
        .enum(["closure", "legal"])
        .parse(form.get("operation"));
      const decision = z
        .enum(["approve", "reject"])
        .parse(form.get("decision"));
      const reason = z
        .string()
        .trim()
        .min(1)
        .max(500)
        .parse(form.get("reason"));
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        const collection = runtime.database.collection<{
          _id: ObjectId;
          status: string;
          governanceHistory?: Record<string, unknown>[];
          closureRequest?: Record<string, unknown>;
          legalRequest?: Record<string, unknown>;
        }>(organizationsCollectionName);
        const filter = { _id: new ObjectId(id), status: "active" };
        const item = await collection.findOne(filter, { session });
        const pending =
          operation === "closure" ? item?.closureRequest : item?.legalRequest;
        if (
          !pending ||
          pending.requestedBy === actor.actorUserId ||
          String((pending.requestedAt as Date).getTime()) !==
            form.get("revision")
        )
          throw new Error("Unavailable");
        const memberships = runtime.database.collection(
          organizationMembershipsCollectionName,
        );
        const requester = await memberships.findOne(
          {
            organizationId: id,
            userId: pending.requestedBy,
            status: "active",
            roles: {
              $in: operation === "closure" ? ["owner"] : ["admin", "owner"],
            },
          },
          { session },
        );
        const updatedAt = new Date();
        const changes: Record<string, unknown> = { updatedAt };
        if (decision === "approve") {
          if (!requester) throw new Error("Authority changed");
          if (operation === "closure") {
            changes.status = "closed";
            await queueInstitution(
              runtime.database,
              session,
              id,
              actor.actorUserId,
              updatedAt,
            );
            await runtime.database.collection("entitlement_grants").updateMany(
              {
                "source.kind": "organization",
                "source.organizationId": id,
                revokedAt: null,
              },
              { $set: { revokedAt: updatedAt } },
              { session },
            );
            await runtime.database
              .collection("examination_eligibility")
              .updateMany(
                { organizationId: id, revokedAt: null },
                {
                  $set: { revokedAt: updatedAt, reason: "Institution closed." },
                },
                { session },
              );
            await runtime.database
              .collection("organization_cohort_memberships")
              .deleteMany({ organizationId: id }, { session });
            await memberships.updateMany(
              { organizationId: id, status: "active" },
              { $set: { status: "removed", removedAt: updatedAt, updatedAt } },
              { session },
            );
          } else changes.legalName = pending.legalName;
        }
        await collection.updateOne(
          filter,
          {
            $set: changes,
            $unset: { [operation + "Request"]: "" },
            $push: {
              governanceHistory: {
                operation,
                decision,
                reason,
                actor: actor.actorUserId,
                at: updatedAt,
                request: pending,
              },
            },
          },
          { session },
        );
        await audit({
          actorId: actor.actorUserId,
          actorKind: "user",
          action: "institution." + operation + "." + decision,
          resourceType: "organization",
          resourceId: id,
          outcome: "success",
          reason,
        });
      });
      return "Institution request reviewed.";
    },
  });
}
