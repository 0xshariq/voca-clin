"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { limitRequest } from "@/server/application/request-limits";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { inviteOrganizationMember } from "@/server/modules/organizations";
import { inviteOrganizationMemberSchema } from "@/shared/contracts/organizations/invite-member";
import { dispatchNotice } from "../../application/notifications/events";
import { verifiedInvitationRecipient } from "../../application/notifications/invitation-recipient";
import { membershipHasPermission } from "../../modules/organizations";

export type InviteMemberState = Readonly<{
  inviteUrl: string | null;
  error: string | null;
}>;

export async function inviteMemberAction(
  _previous: InviteMemberState,
  formData: FormData,
): Promise<InviteMemberState> {
  if (formData.get("adult") !== "yes")
    return { inviteUrl: null, error: "Confirm the learner is at least 18." };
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
  let result: Awaited<ReturnType<typeof inviteOrganizationMember>>;
  try {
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
    )
      return {
        inviteUrl: null,
        error: "You do not have permission to invite members.",
      };
    await limitRequest(
      "invite",
      JSON.stringify([parsed.data.organizationId, actor.userId]),
    );
    const intendedUserId = await verifiedInvitationRecipient(parsed.data.email);
    if (!intendedUserId)
      return {
        inviteUrl: null,
        error: "A verified recipient account is required.",
      };
    result = await inviteOrganizationMember(
      {
        id: runtime.newId(),
        organizationId: parsed.data.organizationId,
        intendedUserId,
        adultPolicy: "r1-18+",
        email: parsed.data.email,
        actorUserId: actor.userId,
        at: new Date(),
      },
      {
        membershipReader: runtime.memberships,
        invitationWriter: runtime.invitations,
        createToken: runtime.createInvitationToken,
      },
    );
  } catch {
    return {
      inviteUrl: null,
      error: "The invitation could not be created. Try again.",
    };
  }
  if (!result) {
    return {
      inviteUrl: null,
      error: "You do not have permission to invite members.",
    };
  }

  const invitation = result.invitation;
  if (invitation.intendedUserId)
    await dispatchNotice("institutionInvitation", invitation.id);
  revalidatePath(
    `/institution/members?organizationId=${parsed.data.organizationId}`,
  );
  return {
    inviteUrl: `/institution/invitations/accept#token=${encodeURIComponent(result.token)}`,
    error: null,
  };
}
