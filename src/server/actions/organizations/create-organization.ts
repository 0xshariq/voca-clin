"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { registerOrganization } from "@/server/modules/organizations/application/organizations/register-organization";
import { createOrganizationSchema } from "@/shared/contracts/organizations/create-organization";

export async function createOrganizationAction(
  formData: FormData,
): Promise<never> {
  const parsed = createOrganizationSchema.safeParse({
    name: formData.get("name"),
    legalName: formData.get("legalName") ?? "",
  });
  if (!parsed.success) redirect("/institution/organizations/new?error=invalid");

  const user = await currentUser();
  if (!user)
    redirect("/sign-in?redirect_url=%2Finstitution%2Forganizations%2Fnew");
  const identityRuntime = await getIdentityAccessRuntime();
  const actor = await resolveAuthenticatedActor(identityRuntime);
  if (!actor)
    redirect("/sign-in?redirect_url=%2Finstitution%2Forganizations%2Fnew");

  const runtime = await getOrganizationsRuntime();
  try {
    await registerOrganization(
      {
        organizationId: runtime.newId(),
        membershipId: runtime.newId(),
        name: parsed.data.name,
        legalName: parsed.data.legalName || null,
        ownerUserId: actor.userId,
        at: new Date(),
      },
      { repository: runtime.registration },
    );
  } catch {
    redirect("/institution/organizations/new?error=save");
  }

  revalidatePath("/institution");
  redirect("/institution?created=1");
}
