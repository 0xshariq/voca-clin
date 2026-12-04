import { checkInstitutionCapacity } from "./check-institution-capacity";

export async function checkOrganizationCapacity(
  input: Readonly<{
    organizationId: string;
    maximumSeats: number | null;
  }>,
  dependencies: Readonly<{
    memberships: {
      countAcceptedInOrganization(input: {
        organizationId: string;
      }): Promise<number>;
    };
  }>,
) {
  if (!input.organizationId.trim())
    throw new Error("Organization context is required.");
  const acceptedSeats =
    await dependencies.memberships.countAcceptedInOrganization({
      organizationId: input.organizationId,
    });
  return checkInstitutionCapacity({
    acceptedSeats,
    maximumSeats: input.maximumSeats,
  });
}
