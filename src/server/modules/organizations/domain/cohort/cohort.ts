export type OrganizationCohort = Readonly<{
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  status: "active" | "archived";
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}>;

export function createOrganizationCohort(
  input: Readonly<{
    id: string;
    organizationId: string;
    name: string;
    description?: string | null;
    createdByUserId: string;
    at: Date;
  }>,
): OrganizationCohort {
  const name = input.name.trim();
  if (
    !input.id.trim() ||
    !input.organizationId.trim() ||
    !input.createdByUserId.trim() ||
    !name ||
    name.length > 100
  ) {
    throw new Error(
      "A cohort requires a tenant, creator, and name of at most 100 characters.",
    );
  }
  if (Number.isNaN(input.at.getTime()))
    throw new Error("Cohort timestamp must be valid.");
  return Object.freeze({
    id: input.id.trim(),
    organizationId: input.organizationId.trim(),
    name,
    description: input.description?.trim() || null,
    status: "active",
    createdByUserId: input.createdByUserId.trim(),
    createdAt: input.at,
    updatedAt: input.at,
  });
}
