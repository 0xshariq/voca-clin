import "server-only";

import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";

export async function loadInstitutionMembership(input: {
  organizationId: string | string[] | undefined;
  path: string;
}) {
  const organizationId = Array.isArray(input.organizationId)
    ? input.organizationId[0]
    : input.organizationId;
  const returnPath = organizationId
    ? `${input.path}?organizationId=${encodeURIComponent(organizationId)}`
    : input.path;
  const user = await currentUser();
  if (!user)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnPath)}`);
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnPath)}`);
  if (!organizationId) redirect("/institution");
  const runtime = await getOrganizationsRuntime();
  const [organization, membership] = await Promise.all([
    runtime.organizations.findByIdForTenant({ organizationId }),
    runtime.memberships.findActiveInOrganization({
      organizationId,
      userId: actor.userId,
    }),
  ]);
  if (!organization || !membership) redirect("/institution");
  return { actor, organization, membership, runtime, organizationId } as const;
}
