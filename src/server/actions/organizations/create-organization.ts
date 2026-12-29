"use server";
import { randomUUID } from "node:crypto";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import {
  changeApplication,
  institutionApplications,
} from "@/server/application/composition/institution-applications";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { limitRequest } from "@/server/application/request-limits";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import {
  applicationFields,
  institutionApplicationSchema,
} from "@/shared/contracts/organizations/create-organization";

export async function createOrganizationAction(form: FormData): Promise<never> {
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in");
  const id = String(form.get("id") || randomUUID());
  const operation = form.get("operation");
  const path =
    "/institution/organizations/application/" + encodeURIComponent(id);
  const runtime = await getPlatformOperationsRuntime();
  const user = await currentUser();
  try {
    if (operation !== "draft" && operation !== "withdraw")
      await limitRequest("registration", actor.userId);
    await runtime.withAuditTransaction(async (session, audit) => {
      const collection = await institutionApplications();
      const current = await collection.findOne(
        { _id: id, applicant: actor.userId },
        { session },
      );
      if (!current && form.get("id")) throw new Error("Unavailable");
      if (
        current &&
        ["approved", "withdrawn", "rejected"].includes(current.status)
      )
        throw new Error("Closed");
      const status =
        operation === "withdraw"
          ? "withdrawn"
          : operation === "draft"
            ? "draft"
            : "submitted";
      if (status === "withdrawn") {
        if (!current) throw new Error("Unavailable");
        await changeApplication(current, { status }, session);
      } else {
        if (
          current &&
          !["draft", "additional information required"].includes(current.status)
        )
          throw new Error("Locked");
        const values = Object.fromEntries(
          [
            ...Object.keys(applicationFields),
            "country",
            "declaration",
            "adult",
          ].map((key) => [key, String(form.get(key) ?? "").trim()]),
        );
        if (
          Object.values(values).some((value) => value.length > 300) ||
          values.country !== "IN"
        )
          throw new Error("Invalid");
        if (status === "submitted") {
          const data = institutionApplicationSchema.parse(values);
          if (
            !user?.emailAddresses.some(
              (email) =>
                email.verification?.status === "verified" &&
                email.emailAddress.toLowerCase() === data.email,
            )
          )
            throw new Error("Email");
        }
        if (current)
          await changeApplication(
            current,
            { status, values, requestId: "", reviewer: "", note: "" },
            session,
          );
        else
          await collection.insertOne(
            {
              _id: id,
              applicant: actor.userId,
              status,
              values,
              revision: 1,
              updatedAt: new Date(),
            },
            { session },
          );
      }
      await audit({
        actorId: actor.userId,
        actorKind: "user",
        action: "institution.application." + status,
        resourceType: "institution_application",
        resourceId: id,
        outcome: "success",
        reason: "Institution application updated by representative.",
      });
    });
  } catch {
    redirect(
      (form.get("id") ? path : "/institution/organizations/new") +
        "?error=invalid",
    );
  }
  redirect(path);
}
