"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { membershipHasPermission } from "@/server/modules/organizations";
import { LastOrganizationOwnerError } from "@/server/modules/organizations/domain/membership/membership";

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
  const user = await currentUser();
  if (!user)
    redirect(
      `/sign-in?redirect_url=%2Finstitution%2Fmembers%3ForganizationId%3D${encodedOrganizationId}`,
    );
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in");
  if (actor.userId === targetUserId)
    redirect(
      `/institution/members?organizationId=${encodedOrganizationId}&error=self-removal`,
    );
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId,
    userId: actor.userId,
  });
  if (
    !membership ||
    !membershipHasPermission(membership, organizationId, "members:manage")
  )
    redirect("/institution?error=forbidden");
  let removed: boolean;
  try {
    removed = await runtime.memberships.removeFromOrganization({
      organizationId,
      userId: targetUserId,
      at: new Date(),
    });
  } catch (error) {
    redirect(
      `/institution/members?organizationId=${encodedOrganizationId}&error=${error instanceof LastOrganizationOwnerError ? "owner-required" : "remove-failed"}`,
    );
  }
  if (!removed)
    redirect(
      `/institution/members?organizationId=${encodedOrganizationId}&error=not-found`,
    );
  revalidatePath("/institution/members");
  redirect(
    `/institution/members?organizationId=${encodedOrganizationId}&removed=1`,
  );
}
