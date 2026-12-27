import {
  AssignmentInvariantError,
  cancelOrganizationAssignment,
  createOrganizationAssignment,
  type OrganizationAssignment,
  publishOrganizationAssignment,
  updateOrganizationAssignmentDraft,
  updatePublishedOrganizationAssignment,
} from "../../domain/assignment/organization-assignment";
import {
  membershipHasPermission,
  type OrganizationMembership,
} from "../../domain/membership/membership";
import type {
  AssignableResourceReader,
  AssignmentAuditRecorder,
} from "../../ports/assignment-participation-ports";
import type { AssignmentRepository } from "../../ports/assignment-repository";
import {
  type ParticipationDependencies,
  provisionAssignmentParticipation,
  reconcileAssignmentParticipation,
} from "./assignment-participation";

export type AssignmentCommandError =
  | "forbidden"
  | "not_found"
  | "invalid"
  | "conflict"
  | "unavailable_resource";

export type AssignmentCommandDependencies = Readonly<{
  assignments: Pick<
    AssignmentRepository,
    "create" | "findByIdForTenant" | "updateForTenant"
  > & { findByIdForTenant: AssignmentRepository["findByIdForTenant"] };
  participation: ParticipationDependencies;
  resources: AssignableResourceReader;
  audit: AssignmentAuditRecorder;
  newId: () => string;
  now?: () => Date;
}>;

export type AssignmentDraftInput = Readonly<{
  title: string;
  description: string;
  resource: OrganizationAssignment["resource"];
  cohortIds: readonly string[];
  learnerUserIds?: readonly string[];
  availableFrom: Date | null;
  dueAt: Date | null;
  attemptLimit: number | null;
}>;

export type AssignmentCommandResult =
  | Readonly<{ ok: true; assignment: OrganizationAssignment; changed: boolean }>
  | Readonly<{ ok: false; error: AssignmentCommandError }>;

function authorize(
  actor: OrganizationMembership,
  organizationId: string,
): boolean {
  return membershipHasPermission(actor, organizationId, "assignments:manage");
}

function describe(assignment: OrganizationAssignment): string {
  return `org=${assignment.organizationId}; status=${assignment.status}; revision=${assignment.revision}; cohorts=${assignment.cohortIds.length}; dueAt=${assignment.dueAt?.toISOString() ?? "none"}; attemptLimit=${assignment.attemptLimit ?? "none"}`;
}

async function audit(
  deps: AssignmentCommandDependencies,
  input: Parameters<AssignmentAuditRecorder["record"]>[0],
): Promise<void> {
  try {
    await deps.audit.record(input);
  } catch {
    // Audit infrastructure failure never rewrites the completed business operation.
  }
}

export async function createDraftAssignmentCommand(
  input: Readonly<{
    organizationId: string;
    actorUserId: string;
    actor: OrganizationMembership;
    draft: AssignmentDraftInput;
  }>,
  deps: AssignmentCommandDependencies,
): Promise<AssignmentCommandResult> {
  if (!authorize(input.actor, input.organizationId)) {
    return { ok: false, error: "forbidden" };
  }
  const resourceCheck = await deps.resources.resolveAssignableResource({
    organizationId: input.organizationId,
    resource: input.draft.resource,
  });
  if (!resourceCheck.available) {
    return { ok: false, error: "unavailable_resource" };
  }
  let assignment: OrganizationAssignment;
  try {
    assignment = createOrganizationAssignment({
      id: deps.newId(),
      organizationId: input.organizationId,
      title: input.draft.title,
      description: input.draft.description,
      resource: input.draft.resource,
      cohortIds: input.draft.cohortIds,
      learnerUserIds: input.draft.learnerUserIds ?? [],
      availableFrom: input.draft.availableFrom,
      dueAt: input.draft.dueAt,
      attemptLimit: input.draft.attemptLimit,
      createdByUserId: input.actorUserId,
      at: deps.now?.() ?? new Date(),
    });
  } catch (error) {
    if (error instanceof AssignmentInvariantError) {
      return { ok: false, error: "invalid" };
    }
    throw error;
  }
  try {
    await deps.assignments.create(assignment);
  } catch {
    return { ok: false, error: "invalid" };
  }
  await audit(deps, {
    actorUserId: input.actorUserId,
    organizationId: input.organizationId,
    action: "organization.assignment.created",
    resourceType: "organization-assignment",
    resourceId: assignment.id,
    outcome: "success",
    reason: `Draft created; ${describe(assignment)}`,
  });
  return { ok: true, assignment, changed: true };
}

export async function updateDraftAssignmentCommand(
  input: Readonly<{
    organizationId: string;
    assignmentId: string;
    expectedRevision: number;
    actorUserId: string;
    actor: OrganizationMembership;
    draft: AssignmentDraftInput;
  }>,
  deps: AssignmentCommandDependencies,
): Promise<AssignmentCommandResult> {
  if (!authorize(input.actor, input.organizationId)) {
    return { ok: false, error: "forbidden" };
  }
  const existing = await deps.assignments.findByIdForTenant({
    organizationId: input.organizationId,
    assignmentId: input.assignmentId,
  });
  if (!existing) return { ok: false, error: "not_found" };
  if (
    existing.status !== "draft" ||
    existing.revision !== input.expectedRevision
  ) {
    return { ok: false, error: "conflict" };
  }
  const resourceCheck = await deps.resources.resolveAssignableResource({
    organizationId: input.organizationId,
    resource: input.draft.resource,
  });
  if (!resourceCheck.available) {
    return { ok: false, error: "unavailable_resource" };
  }
  let next: OrganizationAssignment;
  try {
    next = updateOrganizationAssignmentDraft(existing, {
      title: input.draft.title,
      description: input.draft.description,
      resource: input.draft.resource,
      cohortIds: input.draft.cohortIds,
      learnerUserIds: input.draft.learnerUserIds ?? existing.learnerUserIds,
      availableFrom: input.draft.availableFrom,
      dueAt: input.draft.dueAt,
      attemptLimit: input.draft.attemptLimit,
      at: deps.now?.() ?? new Date(),
    });
  } catch (error) {
    if (error instanceof AssignmentInvariantError) {
      return { ok: false, error: "invalid" };
    }
    throw error;
  }
  const updated = await deps.assignments.updateForTenant({
    assignment: next,
    expectedRevision: input.expectedRevision,
    requiredStatus: "draft",
  });
  if (!updated) return { ok: false, error: "conflict" };
  await audit(deps, {
    actorUserId: input.actorUserId,
    organizationId: input.organizationId,
    action: "organization.assignment.updated",
    resourceType: "organization-assignment",
    resourceId: next.id,
    outcome: "success",
    reason: `Draft updated; ${describe(next)}`,
  });
  return { ok: true, assignment: next, changed: true };
}

export async function publishAssignmentCommand(
  input: Readonly<{
    organizationId: string;
    assignmentId: string;
    actorUserId: string;
    actor: OrganizationMembership;
  }>,
  deps: AssignmentCommandDependencies,
): Promise<AssignmentCommandResult> {
  if (!authorize(input.actor, input.organizationId)) {
    return { ok: false, error: "forbidden" };
  }
  const existing = await deps.assignments.findByIdForTenant({
    organizationId: input.organizationId,
    assignmentId: input.assignmentId,
  });
  if (!existing) return { ok: false, error: "not_found" };
  const at = deps.now?.() ?? new Date();
  if (existing.status === "published") {
    const summary = await provisionAssignmentParticipation(
      { assignment: existing, actorUserId: input.actorUserId, now: at },
      deps.participation,
    );
    return { ok: true, assignment: existing, changed: summary.created > 0 };
  }
  const resourceCheck = await deps.resources.resolveAssignableResource({
    organizationId: input.organizationId,
    resource: existing.resource,
  });
  if (!resourceCheck.available) {
    return { ok: false, error: "unavailable_resource" };
  }
  let published: Readonly<{
    assignment: OrganizationAssignment;
    changed: boolean;
  }>;
  try {
    published = publishOrganizationAssignment(existing, at);
  } catch (error) {
    if (error instanceof AssignmentInvariantError) {
      return { ok: false, error: "invalid" };
    }
    throw error;
  }
  const stored = await deps.assignments.updateForTenant({
    assignment: published.assignment,
    expectedRevision: existing.revision,
    requiredStatus: "draft",
  });
  if (!stored) return { ok: false, error: "conflict" };
  const summary = await provisionAssignmentParticipation(
    {
      assignment: published.assignment,
      actorUserId: input.actorUserId,
      now: at,
    },
    deps.participation,
  );
  await audit(deps, {
    actorUserId: input.actorUserId,
    organizationId: input.organizationId,
    action: "organization.assignment.published",
    resourceType: "organization-assignment",
    resourceId: published.assignment.id,
    outcome: summary.failed > 0 ? "failure" : "success",
    reason: `Published; provisioned created=${summary.created}; existing=${summary.existing}; failed=${summary.failed}; ${describe(published.assignment)}`,
  });
  return {
    ok: true,
    assignment: published.assignment,
    changed: published.changed,
  };
}

export async function editPublishedAssignmentCommand(
  input: Readonly<{
    organizationId: string;
    assignmentId: string;
    expectedRevision: number;
    actorUserId: string;
    actor: OrganizationMembership;
    edit: Readonly<{
      title?: string;
      description?: string;
      cohortIds?: readonly string[];
      availableFrom?: Date | null;
      dueAt?: Date | null;
      attemptLimit?: number | null;
    }>;
  }>,
  deps: AssignmentCommandDependencies,
): Promise<AssignmentCommandResult> {
  if (!authorize(input.actor, input.organizationId)) {
    return { ok: false, error: "forbidden" };
  }
  const existing = await deps.assignments.findByIdForTenant({
    organizationId: input.organizationId,
    assignmentId: input.assignmentId,
  });
  if (!existing) return { ok: false, error: "not_found" };
  if (
    existing.status !== "published" ||
    existing.revision !== input.expectedRevision
  ) {
    return { ok: false, error: "conflict" };
  }
  const at = deps.now?.() ?? new Date();
  let update: ReturnType<typeof updatePublishedOrganizationAssignment>;
  try {
    update = updatePublishedOrganizationAssignment(existing, {
      ...input.edit,
      at,
    });
  } catch (error) {
    if (error instanceof AssignmentInvariantError) {
      return { ok: false, error: "invalid" };
    }
    throw error;
  }
  if (!update.changed) {
    return { ok: true, assignment: existing, changed: false };
  }
  const stored = await deps.assignments.updateForTenant({
    assignment: update.assignment,
    expectedRevision: input.expectedRevision,
    requiredStatus: "published",
  });
  if (!stored) return { ok: false, error: "conflict" };
  const provisioned = await provisionAssignmentParticipation(
    { assignment: update.assignment, actorUserId: input.actorUserId, now: at },
    deps.participation,
  );
  const reconciled = await reconcileAssignmentParticipation(
    {
      assignment: update.assignment,
      actorUserId: input.actorUserId,
      at,
      reason: "Assignment targeting changed",
    },
    deps.participation,
  );
  await audit(deps, {
    actorUserId: input.actorUserId,
    organizationId: input.organizationId,
    action: "organization.assignment.modified",
    resourceType: "organization-assignment",
    resourceId: update.assignment.id,
    outcome: "success",
    reason: `Published edit; provisioned created=${provisioned.created}; revoked=${reconciled.revoked}; ${describe(update.assignment)}`,
  });
  return { ok: true, assignment: update.assignment, changed: true };
}

export async function cancelAssignmentCommand(
  input: Readonly<{
    organizationId: string;
    assignmentId: string;
    actorUserId: string;
    actor: OrganizationMembership;
  }>,
  deps: AssignmentCommandDependencies,
): Promise<AssignmentCommandResult> {
  if (!authorize(input.actor, input.organizationId)) {
    return { ok: false, error: "forbidden" };
  }
  const existing = await deps.assignments.findByIdForTenant({
    organizationId: input.organizationId,
    assignmentId: input.assignmentId,
  });
  if (!existing) return { ok: false, error: "not_found" };
  const at = deps.now?.() ?? new Date();
  const cancelled = cancelOrganizationAssignment(existing, at);
  if (cancelled.changed) {
    const stored = await deps.assignments.updateForTenant({
      assignment: cancelled.assignment,
      expectedRevision: existing.revision,
    });
    if (!stored) return { ok: false, error: "conflict" };
  }
  const reconciled = await reconcileAssignmentParticipation(
    {
      assignment: cancelled.assignment,
      actorUserId: input.actorUserId,
      at,
      reason: "Assignment cancelled",
    },
    deps.participation,
  );
  if (cancelled.changed || reconciled.revoked > 0) {
    await audit(deps, {
      actorUserId: input.actorUserId,
      organizationId: input.organizationId,
      action: "organization.assignment.cancelled",
      resourceType: "organization-assignment",
      resourceId: cancelled.assignment.id,
      outcome: "success",
      reason: `Cancelled; revoked=${reconciled.revoked}; ${describe(cancelled.assignment)}`,
    });
  }
  return {
    ok: true,
    assignment: cancelled.assignment,
    changed: cancelled.changed,
  };
}
