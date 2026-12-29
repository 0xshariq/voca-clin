import "server-only";
import { redirect } from "next/navigation";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { getIdentityAccessRuntime } from "./identity-access";
import { getOrganizationsRuntime } from "./organizations";

export async function supportContext(
  organizationId: string,
  appealOnly: boolean,
) {
  const identity = await getIdentityAccessRuntime();
  if (appealOnly) {
    const current = await identity.authenticationProvider.getCurrentIdentity();
    if (
      !current ||
      organizationId ||
      (await identity.unitOfWork.isIdentityDeleted(
        current.provider,
        current.subjectId,
      ))
    )
      redirect("/sign-in");
    const id = await identity.unitOfWork.findIdentity(
      current.provider,
      current.subjectId,
    );
    const user = id && (await identity.unitOfWork.findUser(id));
    if (!user || user.status === "deactivated") redirect("/sign-in");
    return {
      userId: user.id,
      organizationId: null,
      canAppeal: true,
      suspended: user.status === "suspended",
    };
  }
  const actor = await resolveAuthenticatedActor(identity);
  if (!actor) redirect("/account/appeals");
  if (!organizationId)
    return {
      userId: actor.userId,
      organizationId: null,
      canAppeal: true,
      suspended: false,
    };
  const runtime = await getOrganizationsRuntime();
  const [organization, membership] = await Promise.all([
    runtime.organizations.findByIdForTenant({ organizationId }),
    runtime.memberships.findActiveInOrganization({
      organizationId,
      userId: actor.userId,
    }),
  ]);
  if (!membership || !organization || organization.status === "closed")
    redirect("/institution");
  return {
    userId: actor.userId,
    organizationId,
    canAppeal:
      membership.roles.includes("owner") || membership.roles.includes("admin"),
    suspended: organization.status === "suspended",
    membership,
  };
}
