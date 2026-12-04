import type { OrganizationMembership } from "../domain/membership/membership";
import type { Organization } from "../domain/organization/organization";

export interface OrganizationRegistrationRepository {
  register(
    input: Readonly<{
      organization: Organization;
      ownerMembership: OrganizationMembership;
    }>,
  ): Promise<void>;
}
