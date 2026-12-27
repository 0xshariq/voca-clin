"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { membershipHasPermission } from "@/server/modules/organizations";
import { createCohortSchema } from "@/shared/contracts/organizations/create-cohort";

export async function updateCohortAction(formData: FormData): Promise<never> {
  const parsed = createCohortSchema.safeParse({
    organizationId: formData.get("organizationId"),
    name: formData.get("name"),
    description: formData.get("description") ?? "",
  });
  const cohortId = formData.get("cohortId");
  const rawOrganizationId = formData.get("organizationId");
  const validOrganizationId =
    typeof rawOrganizationId === "string" &&
    rawOrganizationId.trim().length > 0 &&
    rawOrganizationId.trim().length <= 80
      ? rawOrganizationId.trim()
      : null;
  if (!parsed.success || typeof cohortId !== "string" || !cohortId.trim())
    redirect(
      validOrganizationId
        ? `/institution/cohorts?organizationId=${encodeURIComponent(validOrganizationId)}&error=invalid`
        : "/institution/cohorts?error=invalid",
    );
  const user = await currentUser();
  if (!user)
    redirect(
      `/sign-in?redirect_url=${encodeURIComponent(`/institution/cohorts?organizationId=${parsed.data.organizationId}`)}`,
    );
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  const location = `/institution/cohorts?organizationId=${encodeURIComponent(parsed.data.organizationId)}`;
  if (!actor) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId: parsed.data.organizationId,
    userId: actor.userId,
  });
  if (
    !membership ||
    !membershipHasPermission(
      membership,
      parsed.data.organizationId,
      "cohorts:manage",
    )
  )
    redirect("/institution?error=forbidden");
  let updated: boolean;
  try {
    updated = await runtime.cohorts.updateForTenant({
      organizationId: parsed.data.organizationId,
      cohortId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      at: new Date(),
    });
  } catch (error) {
    redirect(
      `${location}&error=${isDuplicateKeyError(error) ? "duplicate-name" : "update-failed"}`,
    );
  }
  if (!updated)
    redirect(
      `/institution/cohorts?organizationId=${encodeURIComponent(parsed.data.organizationId)}&error=not-found`,
    );
  try {
    await runtime.audit.record({
      actorUserId: actor.userId,
      organizationId: parsed.data.organizationId,
      action: "organization.cohort.updated",
      resourceType: "organization-cohort",
      resourceId: cohortId,
      outcome: "success",
      reason: `Cohort updated; name=${parsed.data.name}`,
    });
  } catch {
    // Cohort update remains completed when audit storage is unavailable.
  }
  revalidatePath("/institution/cohorts");
  redirect(`${location}&cohortUpdated=1`);
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}
