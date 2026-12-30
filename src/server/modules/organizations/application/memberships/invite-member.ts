import type { OrganizationInvitation } from "../../domain/invitation/organization-invitation";
import { createOrganizationInvitation } from "../../domain/invitation/organization-invitation";
import type { OrganizationMembership } from "../../domain/membership/membership";
import { membershipHasPermission } from "../../domain/membership/membership";

export async function inviteOrganizationMember(
  input: Readonly<{
    id: string;
    organizationId: string;
    intendedUserId?: string;
    adultPolicy?: string;
    email: string;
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
    invitationWriter: {
      create(
        invitation: OrganizationInvitation,
      ): Promise<OrganizationInvitation>;
    };
    createToken(): Readonly<{ token: string; digest: string }>;
  }>,
): Promise<Readonly<{
  invitation: OrganizationInvitation;
  token: string;
}> | null> {
  const membership =
    await dependencies.membershipReader.findActiveInOrganization({
      organizationId: input.organizationId,
      userId: input.actorUserId,
    });
  if (
    !membership ||
    !membershipHasPermission(membership, input.organizationId, "members:invite")
  ) {
    return null;
  }

  const token = dependencies.createToken();
  const invitation = createOrganizationInvitation({
    id: input.id,
    organizationId: input.organizationId,
    intendedUserId: input.intendedUserId,
    adultPolicy: input.adultPolicy,
    email: input.email,
    roles: ["learner"],
    tokenDigest: token.digest,
    createdByUserId: input.actorUserId,
    createdAt: input.at,
  });
  await dependencies.invitationWriter.create(invitation);
  return { invitation, token: token.token };
}
