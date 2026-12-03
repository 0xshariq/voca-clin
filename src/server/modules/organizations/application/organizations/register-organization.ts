import { createOrganizationMembership } from "../../domain/membership/membership";
import { createOrganization } from "../../domain/organization/organization";
import type { OrganizationRegistrationRepository } from "../../ports/organization-registration-repository";

export async function registerOrganization(
  input: Readonly<{
    organizationId: string;
    membershipId: string;
    name: string;
    legalName?: string | null;
    ownerUserId: string;
    at: Date;
  }>,
  dependencies: Readonly<{ repository: OrganizationRegistrationRepository }>,
) {
  const organization = createOrganization({
    id: input.organizationId,
    name: input.name,
    legalName: input.legalName,
    createdByUserId: input.ownerUserId,
    createdAt: input.at,
  });
  const ownerMembership = createOrganizationMembership({
    id: input.membershipId,
    organizationId: organization.id,
    userId: input.ownerUserId,
    roles: ["owner"],
    joinedAt: input.at,
  });
  await dependencies.repository.register({ organization, ownerMembership });
  return organization;
}
