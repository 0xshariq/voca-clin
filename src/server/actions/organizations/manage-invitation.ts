"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import {
  membershipHasPermission,
  resendOrganizationMemberInvitation,
} from "@/server/modules/organizations";

export type InvitationActionState = Readonly<{
  inviteUrl: string | null;
  message: string | null;
  revoked?: boolean;
}>;

export async function resendInvitationAction(
  _previous: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const organizationId = formData.get("organizationId");
  const invitationId = formData.get("invitationId");
  if (typeof organizationId !== "string" || typeof invitationId !== "string") {
    return { inviteUrl: null, message: "The invitation could not be found." };
  }
  const user = await currentUser();
  if (!user)
    return { inviteUrl: null, message: "Sign in before managing invitations." };
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor)
    return { inviteUrl: null, message: "Your account is not available." };
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId,
    userId: actor.userId,
  });
  if (
    !membership ||
    !membershipHasPermission(membership, organizationId, "members:invite")
  ) {
    return {
      inviteUrl: null,
      message: "You do not have permission to manage invitations.",
    };
  }
  const result = await resendOrganizationMemberInvitation(
    { organizationId, invitationId, actorUserId: actor.userId, at: new Date() },
    {
      membershipReader: runtime.memberships,
      invitationReader: runtime.invitations,
      invitationWriter: runtime.invitations,
      createToken: runtime.createInvitationToken,
    },
  );
  if (!result.token) {
    return { inviteUrl: null, message: result.message };
  }
  revalidatePath("/institution/members");
  return {
    inviteUrl: `/institution/invitations/accept#token=${encodeURIComponent(result.token)}`,
    message: null,
  };
}

export async function revokeInvitationAction(
  _previous: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const organizationId = formData.get("organizationId");
  const invitationId = formData.get("invitationId");
  if (typeof organizationId !== "string" || typeof invitationId !== "string") {
    return { inviteUrl: null, message: "The invitation could not be found." };
  }
  const user = await currentUser();
  if (!user)
    return { inviteUrl: null, message: "Sign in before managing invitations." };
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor)
    return { inviteUrl: null, message: "Your account is not available." };
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId,
    userId: actor.userId,
  });
  if (
    !membership ||
    !membershipHasPermission(membership, organizationId, "members:invite")
  ) {
    return {
      inviteUrl: null,
      message: "You do not have permission to manage invitations.",
    };
  }
  const revoked = await runtime.invitations.revoke({
    organizationId,
    invitationId,
    at: new Date(),
  });
  if (!revoked)
    return {
      inviteUrl: null,
      message: "This invitation is no longer pending.",
    };
  revalidatePath("/institution/members");
  return { inviteUrl: null, message: "Invitation revoked.", revoked: true };
}
