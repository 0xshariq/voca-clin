"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";

export async function removeOrganizationMemberAction(
  formData: FormData,
): Promise<never> {
  const organizationId = formData.get("organizationId");
  const targetUserId = formData.get("userId");
  if (
    typeof organizationId !== "string" ||
    !organizationId.trim() ||
    typeof targetUserId !== "string" ||
    !targetUserId.trim()
  )
    redirect("/institution/members?error=invalid");
  const encodedOrganizationId = encodeURIComponent(organizationId);
  const location = `/institution/members?organizationId=${encodedOrganizationId}`;
  const user = await currentUser();
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  if (actor.userId === targetUserId) redirect(`${location}&error=self-removal`);
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId,
    userId: actor.userId,
  });
  if (!membership) redirect("/institution?error=forbidden");
  const result = await runtime.removeMember({
    organizationId,
    actorUserId: actor.userId,
    actor: membership,
    targetUserId,
    confirmed: formData.get("confirmed") === "yes",
  });
  if (!result.ok) {
    const error =
      result.error === "last_owner"
        ? "owner-required"
        : result.error === "confirmation_required"
          ? "confirm"
          : result.error === "forbidden"
            ? "forbidden"
            : "remove-failed";
    redirect(`${location}&error=${error}`);
  }
  revalidatePath("/institution/members");
  revalidatePath("/institution/reports");
  redirect(`${location}&removed=1`);
}
