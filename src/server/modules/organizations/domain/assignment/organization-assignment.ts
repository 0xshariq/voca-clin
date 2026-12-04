export type AssignmentResource = Readonly<{
  module: "curriculum" | "examinations";
  resourceId: string;
  owner: "platform" | "organization";
  ownerId: string | null;
  versionId: string;
}>;

export type OrganizationAssignment = Readonly<{
  id: string;
  organizationId: string;
  resource: AssignmentResource;
  cohortIds: readonly string[];
  learnerUserIds: readonly string[];
  createdByUserId: string;
  status: "active" | "cancelled";
  createdAt: Date;
  updatedAt: Date;
}>;

export function createOrganizationAssignment(
  input: Readonly<{
    id: string;
    organizationId: string;
    resource: AssignmentResource;
    cohortIds?: readonly string[];
    learnerUserIds?: readonly string[];
    createdByUserId: string;
    at: Date;
  }>,
): OrganizationAssignment {
  if (
    !input.id.trim() ||
    !input.organizationId.trim() ||
    !input.createdByUserId.trim() ||
    !input.resource.resourceId.trim() ||
    !input.resource.versionId.trim()
  ) {
    throw new Error(
      "Assignment must reference an owned, versioned resource and an organization.",
    );
  }
  if (
    input.resource.owner === "organization" &&
    input.resource.ownerId?.trim() !== input.organizationId.trim()
  ) {
    throw new Error(
      "An organization assignment cannot reference another tenant's resource.",
    );
  }
  if (input.resource.owner === "platform" && input.resource.ownerId !== null) {
    throw new Error(
      "Platform-owned resources cannot carry an organization owner ID.",
    );
  }
  if (Number.isNaN(input.at.getTime()))
    throw new Error("Assignment timestamp must be valid.");
  return Object.freeze({
    id: input.id.trim(),
    organizationId: input.organizationId.trim(),
    resource: Object.freeze({
      ...input.resource,
      ...(input.resource.owner === "organization"
        ? { ownerId: input.resource.ownerId?.trim() ?? null }
        : {}),
    }),
    cohortIds: Object.freeze([...new Set(input.cohortIds ?? [])]),
    learnerUserIds: Object.freeze([...new Set(input.learnerUserIds ?? [])]),
    createdByUserId: input.createdByUserId.trim(),
    status: "active",
    createdAt: input.at,
    updatedAt: input.at,
  });
}
