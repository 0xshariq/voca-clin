"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { DeadlineDateFormatError } from "@/server/modules/organizations";
import { createAssignmentSchema } from "@/shared/contracts/organizations/create-assignment";
import {
  parseDateOnlyField,
  parseOptionalAttemptLimit,
  parseResourceSelection,
  resolveAssignmentDates,
} from "./assignment-input";

export async function createAssignmentAction(
  formData: FormData,
): Promise<never> {
  const rawOrganizationId = formData.get("organizationId");
  const organizationId =
    typeof rawOrganizationId === "string" &&
    rawOrganizationId.trim().length > 0 &&
    rawOrganizationId.trim().length <= 80
      ? rawOrganizationId.trim()
      : null;
  const location = organizationId
    ? `/institution/assignments?organizationId=${encodeURIComponent(organizationId)}`
    : "/institution/assignments";
  const attemptLimit = parseOptionalAttemptLimit(formData.get("attemptLimit"));
  if (attemptLimit === "invalid") redirect(`${location}&error=invalid`);
  const selected = parseResourceSelection(formData.get("resourceKey"));
  const parsed = createAssignmentSchema.safeParse({
    organizationId: rawOrganizationId,
    title: formData.get("title") ?? "",
    description: formData.get("description") ?? "",
    module: selected?.module ?? formData.get("module"),
    resourceId: selected?.resourceId ?? formData.get("resourceId"),
    versionId: selected?.versionId ?? formData.get("versionId"),
    owner: selected?.owner ?? formData.get("owner"),
    ownerId:
      (selected?.owner ?? formData.get("owner")) === "platform"
        ? ""
        : (selected?.ownerId ?? formData.get("ownerId") ?? ""),
    cohortIds: formData.getAll("cohortIds"),
    learnerUserIds: formData.getAll("learnerUserIds"),
    availableFromDate: parseDateOnlyField(formData.get("availableFromDate")),
    dueAtDate: parseDateOnlyField(formData.get("dueAtDate")),
    attemptLimit,
  });
  if (!parsed.success) redirect(`${location}&error=invalid`);

  const user = await currentUser();
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId: parsed.data.organizationId,
    userId: actor.userId,
  });
  if (!membership) redirect("/institution?error=forbidden");

  let dates: Readonly<{ availableFrom: Date | null; dueAt: Date | null }>;
  try {
    dates = resolveAssignmentDates({
      availableFromDate: parsed.data.availableFromDate,
      dueAtDate: parsed.data.dueAtDate,
    });
  } catch (error) {
    if (error instanceof DeadlineDateFormatError) {
      redirect(`${location}&error=invalid-dates`);
    }
    throw error;
  }

  const result = await runtime.createDraftAssignment({
    organizationId: parsed.data.organizationId,
    actorUserId: actor.userId,
    actor: membership,
    draft: {
      title: parsed.data.title,
      description: parsed.data.description,
      resource: {
        module: parsed.data.module,
        resourceId: parsed.data.resourceId,
        versionId: parsed.data.versionId,
        owner: parsed.data.owner,
        ownerId:
          parsed.data.owner === "organization"
            ? (parsed.data.ownerId ?? parsed.data.organizationId)
            : null,
      },
      cohortIds: parsed.data.cohortIds,
      learnerUserIds: parsed.data.learnerUserIds,
      availableFrom: dates.availableFrom,
      dueAt: dates.dueAt,
      attemptLimit: parsed.data.attemptLimit,
    },
  });
  if (!result.ok) {
    const error =
      result.error === "forbidden"
        ? "forbidden"
        : result.error === "unavailable_resource"
          ? "resource"
          : "save";
    redirect(`${location}&error=${error}`);
  }
  revalidatePath("/institution/assignments");
  revalidatePath("/institution/reports");
  redirect(`${location}&created=1`);
}
