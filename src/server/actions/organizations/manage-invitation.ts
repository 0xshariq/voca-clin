"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { resendOrganizationInvitation } from "@/server/modules/organizations/domain/invitation/organization-invitation";
import { membershipHasPermission } from "@/server/modules/organizations/domain/membership/membership";
import { createInvitationToken } from "@/server/modules/organizations/infrastructure/security/invitation-token";

export type InvitationActionState = Readonly<{
  inviteUrl: string | null;
  message: string | null;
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
  const existing = await runtime.invitations.findForOrganization({
    organizationId,
    invitationId,
  });
  if (!existing)
    return { inviteUrl: null, message: "The invitation could not be found." };
  const token = createInvitationToken();
  const invitation = resendOrganizationInvitation({
    invitation: existing,
    newTokenDigest: token.digest,
    at: new Date(),
  });
  try {
    const updated = await runtime.invitations.updateResent({ invitation });
    if (!updated)
      return {
        inviteUrl: null,
        message: "The invitation is no longer available to resend.",
      };
  } catch {
    return {
      inviteUrl: null,
      message: "The invitation could not be resent. Try again.",
    };
  }
  revalidatePath("/institution/members");
  return {
    inviteUrl: `/institution/invitations/accept#token=${encodeURIComponent(token.token)}`,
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
  return { inviteUrl: null, message: "Invitation revoked." };
}
