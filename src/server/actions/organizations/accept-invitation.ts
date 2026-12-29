"use server";

import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import {
  acceptOrganizationMemberInvitation,
  InvitationEmailMismatchError,
} from "@/server/modules/organizations";
import {
  InvitationInvariantError,
  OrganizationCapacityError,
} from "@/server/modules/organizations/domain/invitation/organization-invitation";

export async function acceptInvitationAction(
  formData: FormData,
): Promise<never> {
  const token = formData.get("token");
  if (typeof token !== "string" || token.length < 32 || token.length > 256) {
    redirect("/institution/invitations/accept?error=invalid");
  }

  if (formData.get("adult") !== "yes")
    redirect("/institution/invitations/accept?error=invalid");
  const user = await currentUser();
  if (!user)
    redirect("/sign-in?redirect_url=%2Finstitution%2Finvitations%2Faccept");
  const verifiedEmails = user.emailAddresses
    .filter((email) => email.verification?.status === "verified")
    .map((email) => email.emailAddress.toLowerCase());
  if (verifiedEmails.length === 0) {
    redirect("/institution/invitations/accept?error=verify-email");
  }
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor)
    redirect("/sign-in?redirect_url=%2Finstitution%2Finvitations%2Faccept");

  const runtime = await getOrganizationsRuntime();
  try {
    await acceptOrganizationMemberInvitation(
      { token, verifiedEmails, userId: actor.userId, at: new Date() },
      {
        digestToken: runtime.digestInvitationToken,
        acceptance: {
          accept: (input) =>
            runtime.invitationAcceptance.accept({
              ...input,
              adultPolicy: "r1-18+",
            }),
        },
      },
    );
  } catch (error) {
    const errorCode =
      error instanceof InvitationEmailMismatchError
        ? "email-mismatch"
        : error instanceof OrganizationCapacityError
          ? "capacity"
          : error instanceof InvitationInvariantError
            ? "invalid"
            : "retry";
    redirect(`/institution/invitations/accept?error=${errorCode}`);
  }
  redirect("/institution?joined=1");
}
