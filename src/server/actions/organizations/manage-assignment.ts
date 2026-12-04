"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { membershipHasPermission } from "@/server/modules/organizations";

export async function cancelOrganizationAssignmentAction(
  formData: FormData,
): Promise<never> {
  const organizationId = formData.get("organizationId");
  const assignmentId = formData.get("assignmentId");
  if (
    typeof organizationId !== "string" ||
    !organizationId.trim() ||
    typeof assignmentId !== "string" ||
    !assignmentId.trim()
  )
    redirect("/institution/assignments?error=invalid");
  const location = `/institution/assignments?organizationId=${encodeURIComponent(organizationId)}`;
  const user = await currentUser();
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in");
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId,
    userId: actor.userId,
  });
  if (
    !membership ||
    !membershipHasPermission(membership, organizationId, "assignments:manage")
  )
    redirect("/institution?error=forbidden");
  let cancelled: boolean;
  try {
    cancelled = await runtime.assignments.cancelForTenant({
      organizationId,
      assignmentId,
      at: new Date(),
    });
  } catch {
    redirect(`${location}&error=cancel-failed`);
  }
  if (!cancelled) redirect(`${location}&error=not-active`);
  revalidatePath("/institution/assignments");
  redirect(`${location}&cancelled=1`);
}
