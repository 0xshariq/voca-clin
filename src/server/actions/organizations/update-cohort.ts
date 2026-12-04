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
  if (!parsed.success || typeof cohortId !== "string" || !cohortId.trim())
    redirect("/institution/cohorts?error=invalid");
  const user = await currentUser();
  if (!user)
    redirect(
      `/sign-in?redirect_url=${encodeURIComponent(`/institution/cohorts?organizationId=${parsed.data.organizationId}`)}`,
    );
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in");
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
  const updated = await runtime.cohorts.updateForTenant({
    organizationId: parsed.data.organizationId,
    cohortId,
    name: parsed.data.name,
    description: parsed.data.description || null,
    at: new Date(),
  });
  if (!updated)
    redirect(
      `/institution/cohorts?organizationId=${encodeURIComponent(parsed.data.organizationId)}&error=not-found`,
    );
  revalidatePath("/institution/cohorts");
  redirect(
    `/institution/cohorts?organizationId=${encodeURIComponent(parsed.data.organizationId)}&updated=1`,
  );
}
