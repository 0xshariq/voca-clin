export type CohortMembership = Readonly<{
  id: string;
  organizationId: string;
  cohortId: string;
  userId: string;
  enrolledAt: Date;
  removedAt: Date | null;
}>;

export function createCohortMembership(
  input: Readonly<{
    id: string;
    organizationId: string;
    cohortId: string;
    userId: string;
    at: Date;
  }>,
): CohortMembership {
  if (
    !input.id.trim() ||
    !input.organizationId.trim() ||
    !input.cohortId.trim() ||
    !input.userId.trim()
  ) {
    throw new Error(
      "Cohort membership must be scoped to a cohort, organization, and user.",
    );
  }
  if (Number.isNaN(input.at.getTime()))
    throw new Error("Enrollment timestamp must be valid.");
  return Object.freeze({
    id: input.id.trim(),
    organizationId: input.organizationId.trim(),
    cohortId: input.cohortId.trim(),
    userId: input.userId.trim(),
    enrolledAt: input.at,
    removedAt: null,
  });
}
