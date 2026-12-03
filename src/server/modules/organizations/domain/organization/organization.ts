export const organizationStatuses = ["active", "suspended", "closed"] as const;
export type OrganizationStatus = (typeof organizationStatuses)[number];

export type Organization = Readonly<{
  id: string;
  name: string;
  legalName: string | null;
  status: OrganizationStatus;
  verifiedAt: null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}>;

export class OrganizationInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrganizationInvariantError";
  }
}

export function createOrganization(
  input: Readonly<{
    id: string;
    name: string;
    legalName?: string | null;
    status?: OrganizationStatus;
    createdByUserId: string;
    createdAt: Date;
  }>,
): Organization {
  const id = input.id.trim();
  const name = input.name.trim();
  const createdByUserId = input.createdByUserId.trim();
  if (!id || !createdByUserId || !name || name.length > 120) {
    throw new OrganizationInvariantError(
      "Organization identity and a name of at most 120 characters are required.",
    );
  }
  if (Number.isNaN(input.createdAt.getTime())) {
    throw new OrganizationInvariantError(
      "Organization creation time must be valid.",
    );
  }
  return Object.freeze({
    id,
    name,
    legalName: input.legalName?.trim() || null,
    status: input.status ?? "active",
    verifiedAt: null,
    createdByUserId,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  });
}
