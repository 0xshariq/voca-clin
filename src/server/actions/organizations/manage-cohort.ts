"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import {
  createOrganizationCohort,
  membershipHasPermission,
} from "@/server/modules/organizations";
import { createCohortSchema } from "@/shared/contracts/organizations/create-cohort";

export async function createCohortAction(formData: FormData): Promise<never> {
  const rawOrganizationId = formData.get("organizationId");
  const organizationId =
    typeof rawOrganizationId === "string" &&
    rawOrganizationId.trim().length > 0 &&
    rawOrganizationId.trim().length <= 80
      ? rawOrganizationId.trim()
      : null;
  const parsed = createCohortSchema.safeParse({
    organizationId: rawOrganizationId,
    name: formData.get("name"),
    description: formData.get("description") ?? "",
  });
  if (!parsed.success)
    redirect(
      organizationId
        ? `/institution/cohorts?organizationId=${encodeURIComponent(organizationId)}&error=invalid`
        : "/institution/cohorts?error=invalid",
    );
  const location = organizationId
    ? `/institution/cohorts?organizationId=${encodeURIComponent(organizationId)}`
    : "/institution/cohorts";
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
  if (
    !membership ||
    !membershipHasPermission(
      membership,
      parsed.data.organizationId,
      "cohorts:manage",
    )
  )
    redirect("/institution?error=forbidden");
  const cohort = createOrganizationCohort({
    id: runtime.newId(),
    organizationId: parsed.data.organizationId,
    name: parsed.data.name,
    description: parsed.data.description || null,
    createdByUserId: actor.userId,
    at: new Date(),
  });
  try {
    await runtime.cohorts.create(cohort);
  } catch (error) {
    const errorCode = isDuplicateKeyError(error) ? "duplicate-name" : "save";
    redirect(
      `/institution/cohorts?organizationId=${encodeURIComponent(parsed.data.organizationId)}&error=${errorCode}`,
    );
  }
  try {
    await runtime.audit.record({
      actorUserId: actor.userId,
      organizationId: parsed.data.organizationId,
      action: "organization.cohort.created",
      resourceType: "organization-cohort",
      resourceId: cohort.id,
      outcome: "success",
      reason: `Cohort created; name=${cohort.name}`,
    });
  } catch {
    // Cohort creation remains completed when audit storage is unavailable.
  }
  revalidatePath("/institution/cohorts");
  redirect(
    `/institution/cohorts?organizationId=${encodeURIComponent(parsed.data.organizationId)}&created=1`,
  );
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}
