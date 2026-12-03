"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { createOrganizationInvitation } from "@/server/modules/organizations/domain/invitation/organization-invitation";
import { membershipHasPermission } from "@/server/modules/organizations/domain/membership/membership";
import { createInvitationToken } from "@/server/modules/organizations/infrastructure/security/invitation-token";
import { inviteOrganizationMemberSchema } from "@/shared/contracts/organizations/invite-member";

export type InviteMemberState = Readonly<{
  inviteUrl: string | null;
  error: string | null;
}>;

export async function inviteMemberAction(
  _previous: InviteMemberState,
  formData: FormData,
): Promise<InviteMemberState> {
  const parsed = inviteOrganizationMemberSchema.safeParse({
    organizationId: formData.get("organizationId"),
    email: formData.get("email"),
  });
  if (!parsed.success)
    return { inviteUrl: null, error: "Enter a valid email address." };

  const user = await currentUser();
  if (!user)
    return { inviteUrl: null, error: "Sign in before inviting a member." };
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor)
    return { inviteUrl: null, error: "Your account is not available." };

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
      "members:invite",
    )
  ) {
    return {
      inviteUrl: null,
      error: "You do not have permission to invite members.",
    };
  }

  const token = createInvitationToken();
  const at = new Date();
  const invitation = createOrganizationInvitation({
    id: runtime.newId(),
    organizationId: parsed.data.organizationId,
    email: parsed.data.email,
    roles: ["learner"],
    tokenDigest: token.digest,
    createdByUserId: actor.userId,
    createdAt: at,
  });
  try {
    await runtime.invitations.create(invitation);
  } catch {
    return {
      inviteUrl: null,
      error: "The invitation could not be created. Try again.",
    };
  }

  revalidatePath(
    `/institution/members?organizationId=${parsed.data.organizationId}`,
  );
  return {
    inviteUrl: `/institution/invitations/accept#token=${encodeURIComponent(token.token)}`,
    error: null,
  };
}
