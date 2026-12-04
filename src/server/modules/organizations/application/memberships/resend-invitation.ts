import {
  InvitationInvariantError,
  type OrganizationInvitation,
  resendOrganizationInvitation,
} from "../../domain/invitation/organization-invitation";
import type { OrganizationMembership } from "../../domain/membership/membership";
import { membershipHasPermission } from "../../domain/membership/membership";

export async function resendOrganizationMemberInvitation(
  input: Readonly<{
    organizationId: string;
    invitationId: string;
    actorUserId: string;
    at: Date;
  }>,
  dependencies: Readonly<{
    membershipReader: {
      findActiveInOrganization(input: {
        organizationId: string;
        userId: string;
      }): Promise<OrganizationMembership | null>;
    };
    invitationReader: {
      findForOrganization(input: {
        organizationId: string;
        invitationId: string;
      }): Promise<OrganizationInvitation | null>;
    };
    invitationWriter: {
      updateResent(input: {
        invitation: OrganizationInvitation;
        expectedStatus: OrganizationInvitation["status"];
      }): Promise<boolean>;
    };
    createToken(): Readonly<{ token: string; digest: string }>;
  }>,
): Promise<Readonly<{ token: string | null; message: string | null }>> {
  const membership =
    await dependencies.membershipReader.findActiveInOrganization({
      organizationId: input.organizationId,
      userId: input.actorUserId,
    });
  if (
    !membership ||
    !membershipHasPermission(membership, input.organizationId, "members:invite")
  ) {
    return {
      token: null,
      message: "You do not have permission to manage invitations.",
    };
  }
  const existing = await dependencies.invitationReader.findForOrganization({
    organizationId: input.organizationId,
    invitationId: input.invitationId,
  });
  if (!existing) {
    return { token: null, message: "The invitation could not be found." };
  }
  if (existing.status === "accepted") {
    return {
      token: null,
      message: "The invitation is no longer available to resend.",
    };
  }

  try {
    const token = dependencies.createToken();
    const invitation = resendOrganizationInvitation({
      invitation: existing,
      newTokenDigest: token.digest,
      at: input.at,
    });
    if (
      !(await dependencies.invitationWriter.updateResent({
        invitation,
        expectedStatus: existing.status,
      }))
    ) {
      return {
        token: null,
        message: "The invitation is no longer available to resend.",
      };
    }
    return { token: token.token, message: null };
  } catch (error) {
    if (error instanceof InvitationInvariantError) {
      return {
        token: null,
        message: "The invitation is no longer available to resend.",
      };
    }
    return {
      token: null,
      message: "The invitation could not be resent. Try again.",
    };
  }
}
