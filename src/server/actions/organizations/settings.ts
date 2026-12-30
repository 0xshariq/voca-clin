"use server";
import { ObjectId } from "mongodb";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { supportContext } from "@/server/application/composition/support";
import { organizationMembershipsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/membership-mongo-repository";
import { organizationsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/organization-mongo-repository";
import { createOrganizationSchema } from "@/shared/contracts/organizations/create-organization";

export async function saveInstitutionSettings(form: FormData) {
  const organizationId = String(form.get("organizationId"));
  const actor = await supportContext(organizationId, false);
  const path =
    "/institution/settings?organizationId=" +
    encodeURIComponent(organizationId);
  const operation = z
    .enum(["settings", "closure", "legal", "sponsorship"])
    .parse(form.get("operation"));
  const runtime = await getPlatformOperationsRuntime();
  try {
    await runtime.withAuditTransaction(async (session, audit) => {
      const membership = await runtime.database
        .collection(organizationMembershipsCollectionName)
        .findOne(
          {
            organizationId,
            userId: actor.userId,
            status: "active",
            roles: {
              $in: operation === "closure" ? ["owner"] : ["owner", "admin"],
            },
          },
          { session },
        );
      if (!membership) throw new Error("Forbidden");
      const collection = runtime.database.collection(
        organizationsCollectionName,
      );
      const filter = { _id: new ObjectId(organizationId), status: "active" };
      const document = await collection.findOne(filter, { session });
      if (
        !document ||
        String(document.updatedAt.getTime()) !== form.get("revision")
      )
        throw new Error("Changed");
      const updatedAt = new Date(
        Math.max(Date.now(), document.updatedAt.getTime() + 1),
      );
      const change =
        operation === "settings"
          ? {
              name: createOrganizationSchema.parse({ name: form.get("name") })
                .name,
              contact: z
                .string()
                .trim()
                .max(254)
                .email()
                .or(z.literal(""))
                .parse(form.get("contact")),
              website: z
                .string()
                .trim()
                .max(300)
                .regex(/^https?:\/\//i)
                .url()
                .or(z.literal(""))
                .parse(form.get("website")),
              timeZone: z.literal("Asia/Kolkata").parse(form.get("timeZone")),
            }
          : {
              [operation + "Request"]: {
                requestedBy: actor.userId,
                requestedAt: updatedAt,
                reason: z
                  .string()
                  .trim()
                  .min(1)
                  .max(500)
                  .parse(form.get("reason")),
                legalName:
                  operation === "legal"
                    ? z
                        .string()
                        .trim()
                        .min(1)
                        .max(160)
                        .parse(form.get("legalName"))
                    : null,
              },
            };
      if (operation !== "settings" && document[operation + "Request"])
        throw new Error("Pending");
      await collection.updateOne(
        filter,
        { $set: { ...change, updatedAt } },
        { session },
      );
      await audit({
        actorId: actor.userId,
        actorKind: "user",
        action: "institution." + operation + ".submitted",
        resourceType: "organization",
        resourceId: organizationId,
        outcome: "success",
        reason: "Organization settings or governance request submitted.",
      });
    });
  } catch {
    redirect(path + "&result=error");
  }
  redirect(path + "&result=saved");
}
