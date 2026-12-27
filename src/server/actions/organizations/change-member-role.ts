"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import {
  isOrganizationRole,
  type OrganizationRole,
} from "@/server/modules/organizations";

export async function changeOrganizationMemberRoleAction(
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
  const requestedRoles = formData
    .getAll("roles")
    .filter((value): value is string => typeof value === "string");
  if (requestedRoles.length === 0) redirect(`${location}&error=roles-required`);
  if (!requestedRoles.every(isOrganizationRole))
    redirect(`${location}&error=invalid`);
  const nextRoles: OrganizationRole[] = [...new Set(requestedRoles)];
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId,
    userId: actor.userId,
  });
  if (!membership) redirect("/institution?error=forbidden");
  const result = await runtime.changeMemberRoles({
    organizationId,
    actorUserId: actor.userId,
    actor: membership,
    targetUserId,
    nextRoles,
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
            : "role-failed";
    redirect(`${location}&error=${error}`);
  }
  revalidatePath("/institution/members");
  revalidatePath("/institution/reports");
  redirect(`${location}&roleUpdated=1`);
}
