export type AssignmentResource = Readonly<{
  module: "curriculum" | "examinations";
  resourceId: string;
  owner: "platform" | "organization";
  ownerId: string | null;
  versionId: string;
}>;

export type AssignmentStatus = "draft" | "published" | "cancelled";

export type OrganizationAssignment = Readonly<{
  id: string;
  organizationId: string;
  title: string;
  description: string;
  resource: AssignmentResource;
  cohortIds: readonly string[];
  learnerUserIds: readonly string[];
  availableFrom: Date | null;
  dueAt: Date | null;
  attemptLimit: number | null;
  status: AssignmentStatus;
  revision: number;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  deadlineSetAt?: Date | null;
  cancelledAt: Date | null;
}>;

export type AssignmentSchedule = Readonly<{
  availableFrom: Date | null;
  dueAt: Date | null;
  attemptLimit: number | null;
}>;

export const assignmentTitleMaxLength = 160;
export const assignmentDescriptionMaxLength = 2000;
export const assignmentAttemptLimitMax = 50;

export class AssignmentInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssignmentInvariantError";
  }
}

export function createOrganizationAssignment(
  input: Readonly<{
    id: string;
    organizationId: string;
    title?: string;
    description?: string;
    resource: AssignmentResource;
    cohortIds?: readonly string[];
    learnerUserIds?: readonly string[];
    availableFrom?: Date | null;
    dueAt?: Date | null;
    attemptLimit?: number | null;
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
    throw new AssignmentInvariantError(
      "Assignment must reference an owned, versioned resource and an organization.",
    );
  }
  if (
    input.resource.owner === "organization" &&
    input.resource.ownerId?.trim() !== input.organizationId.trim()
  ) {
    throw new AssignmentInvariantError(
      "An organization assignment cannot reference another tenant's resource.",
    );
  }
  if (input.resource.owner === "platform" && input.resource.ownerId !== null) {
    throw new AssignmentInvariantError(
      "Platform-owned resources cannot carry an organization owner ID.",
    );
  }
  if (Number.isNaN(input.at.getTime())) {
    throw new AssignmentInvariantError("Assignment timestamp must be valid.");
  }
  const schedule = validateSchedule(
    {
      availableFrom: input.availableFrom ?? null,
      dueAt: input.dueAt ?? null,
      attemptLimit: input.attemptLimit ?? null,
    },
    input.resource,
  );
  return Object.freeze({
    id: input.id.trim(),
    organizationId: input.organizationId.trim(),
    title: normalizeTitle(input.title ?? ""),
    description: normalizeDescription(input.description ?? ""),
    resource: Object.freeze({
      ...input.resource,
      ...(input.resource.owner === "organization"
        ? { ownerId: input.resource.ownerId?.trim() ?? null }
        : {}),
    }),
    cohortIds: normalizeIdentifiers(input.cohortIds ?? []),
    learnerUserIds: normalizeIdentifiers(input.learnerUserIds ?? []),
    availableFrom: schedule.availableFrom,
    dueAt: schedule.dueAt,
    attemptLimit: schedule.attemptLimit,
    status: "draft",
    revision: 0,
    createdByUserId: input.createdByUserId.trim(),
    createdAt: input.at,
    updatedAt: input.at,
    publishedAt: null,
    cancelledAt: null,
  });
}

export function updateOrganizationAssignmentDraft(
  assignment: OrganizationAssignment,
  input: Readonly<{
    title: string;
    description: string;
    resource: AssignmentResource;
    cohortIds: readonly string[];
    learnerUserIds: readonly string[];
    availableFrom: Date | null;
    dueAt: Date | null;
    attemptLimit: number | null;
    at: Date;
  }>,
): OrganizationAssignment {
  if (assignment.status !== "draft") {
    throw new AssignmentInvariantError(
      "Only draft assignments can change their resource and targets freely.",
    );
  }
  assertDate(input.at);
  const resource = normalizeResource(input.resource, assignment.organizationId);
  const schedule = validateSchedule(input, resource);
  return Object.freeze({
    ...assignment,
    title: normalizeTitle(input.title),
    description: normalizeDescription(input.description),
    resource,
    cohortIds: normalizeIdentifiers(input.cohortIds),
    learnerUserIds: normalizeIdentifiers(input.learnerUserIds),
    ...schedule,
    revision: assignment.revision + 1,
    updatedAt: input.at,
  });
}

export type PublishedAssignmentEdit = Readonly<{
  title?: string;
  description?: string;
  cohortIds?: readonly string[];
  availableFrom?: Date | null;
  dueAt?: Date | null;
  attemptLimit?: number | null;
  at: Date;
}>;

export function updatePublishedOrganizationAssignment(
  assignment: OrganizationAssignment,
  edit: PublishedAssignmentEdit,
): Readonly<{ assignment: OrganizationAssignment; changed: boolean }> {
  if (assignment.status !== "published") {
    throw new AssignmentInvariantError(
      "Only published assignments accept published edits.",
    );
  }
  assertDate(edit.at);
  const title =
    edit.title === undefined ? assignment.title : normalizeTitle(edit.title);
  const description =
    edit.description === undefined
      ? assignment.description
      : normalizeDescription(edit.description);
  const cohortIds =
    edit.cohortIds === undefined
      ? assignment.cohortIds
      : normalizeIdentifiers(edit.cohortIds);
  const availableFrom =
    edit.availableFrom === undefined
      ? assignment.availableFrom
      : edit.availableFrom;
  const dueAt = edit.dueAt === undefined ? assignment.dueAt : edit.dueAt;
  const attemptLimit =
    edit.attemptLimit === undefined
      ? assignment.attemptLimit
      : edit.attemptLimit;
  const schedule = validateSchedule(
    { availableFrom, dueAt, attemptLimit },
    assignment.resource,
  );
  const unchanged =
    title === assignment.title &&
    description === assignment.description &&
    sameList(cohortIds, assignment.cohortIds) &&
    sameTime(schedule.availableFrom, assignment.availableFrom) &&
    sameTime(schedule.dueAt, assignment.dueAt) &&
    schedule.attemptLimit === assignment.attemptLimit;
  if (unchanged) {
    return Object.freeze({ assignment, changed: false });
  }
  return Object.freeze({
    changed: true,
    assignment: Object.freeze({
      ...assignment,
      title,
      description,
      cohortIds,
      ...schedule,
      deadlineSetAt: sameTime(schedule.dueAt, assignment.dueAt)
        ? assignment.deadlineSetAt
        : edit.at,
      revision: assignment.revision + 1,
      updatedAt: edit.at,
    }),
  });
}

export function publishOrganizationAssignment(
  assignment: OrganizationAssignment,
  at: Date,
): Readonly<{ assignment: OrganizationAssignment; changed: boolean }> {
  assertDate(at);
  if (assignment.status === "published") {
    return Object.freeze({ assignment, changed: false });
  }
  if (assignment.status !== "draft") {
    throw new AssignmentInvariantError(
      "A cancelled assignment cannot be republished.",
    );
  }
  if (!assignment.title.trim()) {
    throw new AssignmentInvariantError(
      "Add a title before publishing this assignment.",
    );
  }
  if (
    assignment.cohortIds.length === 0 &&
    assignment.learnerUserIds.length === 0
  ) {
    throw new AssignmentInvariantError(
      "Choose at least one cohort before publishing this assignment.",
    );
  }
  if (assignment.dueAt && assignment.dueAt.getTime() <= at.getTime()) {
    throw new AssignmentInvariantError(
      "The deadline has already passed. Choose a future deadline before publishing.",
    );
  }
  return Object.freeze({
    changed: true,
    assignment: Object.freeze({
      ...assignment,
      status: "published",
      revision: assignment.revision + 1,
      publishedAt: at,
      updatedAt: at,
    }),
  });
}

export function cancelOrganizationAssignment(
  assignment: OrganizationAssignment,
  at: Date,
): Readonly<{ assignment: OrganizationAssignment; changed: boolean }> {
  assertDate(at);
  if (assignment.status === "cancelled") {
    return Object.freeze({ assignment, changed: false });
  }
  return Object.freeze({
    changed: true,
    assignment: Object.freeze({
      ...assignment,
      status: "cancelled",
      revision: assignment.revision + 1,
      cancelledAt: at,
      updatedAt: at,
    }),
  });
}

export type AssignmentTimeliness =
  | "draft"
  | "cancelled"
  | "scheduled"
  | "open"
  | "past_due";

export function classifyAssignmentTimeliness(
  assignment: OrganizationAssignment,
  at: Date,
): AssignmentTimeliness {
  if (assignment.status === "draft") return "draft";
  if (assignment.status === "cancelled") return "cancelled";
  if (
    assignment.availableFrom &&
    at.getTime() < assignment.availableFrom.getTime()
  )
    return "scheduled";
  if (assignment.dueAt && at.getTime() > assignment.dueAt.getTime())
    return "past_due";
  return "open";
}

export function assignmentTargetsLearner(
  assignment: Pick<OrganizationAssignment, "cohortIds" | "learnerUserIds">,
  learnerUserId: string,
  cohortIdsForLearner: readonly string[],
): boolean {
  return (
    assignment.learnerUserIds.includes(learnerUserId) ||
    assignment.cohortIds.some((cohortId) =>
      cohortIdsForLearner.includes(cohortId),
    )
  );
}

export type AssignmentAccessReason =
  | "allowed"
  | "not_published"
  | "not_member"
  | "not_targeted"
  | "not_available_yet"
  | "past_deadline";

export type AssignmentAccessDecision = Readonly<{
  allowed: boolean;
  reason: AssignmentAccessReason;
}>;

/**
 * Assignment-derived authorization only. Callers remain responsible for
 * verifying that the learner's membership is active, the organization is
 * eligible, the exact resource version is still deliverable and that no
 * suspension, revocation or access restriction applies.
 */
export function evaluateAssignmentAccess(
  input: Readonly<{
    assignment: Pick<
      OrganizationAssignment,
      "status" | "cohortIds" | "learnerUserIds" | "availableFrom" | "dueAt"
    >;
    learnerUserId: string;
    cohortIdsForLearner: readonly string[];
    at: Date;
    startedBeforeDeadline?: boolean;
  }>,
): AssignmentAccessDecision {
  const decision = (
    allowed: boolean,
    reason: AssignmentAccessReason,
  ): AssignmentAccessDecision => Object.freeze({ allowed, reason });
  if (input.assignment.status !== "published") {
    return decision(false, "not_published");
  }
  if (
    !assignmentTargetsLearner(
      input.assignment,
      input.learnerUserId,
      input.cohortIdsForLearner,
    )
  ) {
    return decision(false, "not_targeted");
  }
  if (
    input.assignment.availableFrom &&
    input.at.getTime() < input.assignment.availableFrom.getTime()
  ) {
    return decision(false, "not_available_yet");
  }
  if (
    input.assignment.dueAt &&
    input.at.getTime() > input.assignment.dueAt.getTime() &&
    !input.startedBeforeDeadline
  ) {
    return decision(false, "past_deadline");
  }
  return decision(true, "allowed");
}

function validateSchedule(
  schedule: AssignmentSchedule,
  resource: AssignmentResource,
): AssignmentSchedule {
  const { availableFrom, dueAt, attemptLimit } = schedule;
  if (availableFrom !== null) assertDate(availableFrom);
  if (dueAt !== null) assertDate(dueAt);
  if (availableFrom && dueAt && dueAt.getTime() <= availableFrom.getTime()) {
    throw new AssignmentInvariantError(
      "The deadline must be after the assignment becomes available.",
    );
  }
  if (attemptLimit !== null) {
    if (resource.module !== "examinations") {
      throw new AssignmentInvariantError(
        "Attempt limits apply to examination assignments only.",
      );
    }
    if (
      !Number.isSafeInteger(attemptLimit) ||
      attemptLimit < 1 ||
      attemptLimit > assignmentAttemptLimitMax
    ) {
      throw new AssignmentInvariantError(
        `Attempt limits must be whole numbers between 1 and ${assignmentAttemptLimitMax}.`,
      );
    }
  }
  return Object.freeze({
    availableFrom: availableFrom ? new Date(availableFrom.getTime()) : null,
    dueAt: dueAt ? new Date(dueAt.getTime()) : null,
    attemptLimit,
  });
}

function normalizeResource(
  resource: AssignmentResource,
  organizationId: string,
): AssignmentResource {
  if (
    !resource.resourceId.trim() ||
    !resource.versionId.trim() ||
    (resource.module !== "curriculum" && resource.module !== "examinations")
  ) {
    throw new AssignmentInvariantError(
      "The assignment resource reference is invalid.",
    );
  }
  if (
    resource.owner === "organization" &&
    resource.ownerId?.trim() !== organizationId.trim()
  ) {
    throw new AssignmentInvariantError(
      "An organization assignment cannot reference another tenant's resource.",
    );
  }
  if (resource.owner === "platform" && resource.ownerId !== null) {
    throw new AssignmentInvariantError(
      "Platform-owned resources cannot carry an organization owner ID.",
    );
  }
  return Object.freeze({
    ...resource,
    ownerId:
      resource.owner === "organization"
        ? (resource.ownerId?.trim() ?? null)
        : null,
  });
}

function normalizeTitle(title: string): string {
  const value = title.trim();
  if (value.length > assignmentTitleMaxLength) {
    throw new AssignmentInvariantError(
      `Assignment titles must be at most ${assignmentTitleMaxLength} characters.`,
    );
  }
  return value;
}

function normalizeDescription(description: string): string {
  const value = description.trim();
  if (value.length > assignmentDescriptionMaxLength) {
    throw new AssignmentInvariantError(
      `Assignment descriptions must be at most ${assignmentDescriptionMaxLength} characters.`,
    );
  }
  return value;
}

function normalizeIdentifiers(values: readonly string[]): readonly string[] {
  return Object.freeze([...new Set(values.map((value) => value.trim()))]);
}

function sameList(
  first: readonly string[],
  second: readonly string[],
): boolean {
  return (
    first.length === second.length &&
    first.every((value, index) => value === second[index])
  );
}

function sameTime(first: Date | null, second: Date | null): boolean {
  return (
    (first === null && second === null) ||
    (first !== null && second !== null && first.getTime() === second.getTime())
  );
}

function assertDate(date: Date): void {
  if (Number.isNaN(date.getTime())) {
    throw new AssignmentInvariantError("Assignment date must be valid.");
  }
}
