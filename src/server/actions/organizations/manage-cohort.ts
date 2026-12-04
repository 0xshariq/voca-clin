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
  const parsed = createCohortSchema.safeParse({
    organizationId: formData.get("organizationId"),
    name: formData.get("name"),
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) redirect("/institution/cohorts?error=invalid");
  const user = await currentUser();
  if (!user) redirect("/sign-in?redirect_url=%2Finstitution%2Fcohorts");
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in?redirect_url=%2Finstitution%2Fcohorts");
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
  try {
    await runtime.cohorts.create(
      createOrganizationCohort({
        id: runtime.newId(),
        organizationId: parsed.data.organizationId,
        name: parsed.data.name,
        description: parsed.data.description || null,
        createdByUserId: actor.userId,
        at: new Date(),
      }),
    );
  } catch {
    redirect(
      `/institution/cohorts?organizationId=${encodeURIComponent(parsed.data.organizationId)}&error=save`,
    );
  }
  revalidatePath("/institution/cohorts");
  redirect(
    `/institution/cohorts?organizationId=${encodeURIComponent(parsed.data.organizationId)}&created=1`,
  );
}
