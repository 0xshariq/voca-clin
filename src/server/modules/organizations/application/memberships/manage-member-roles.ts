import {
  canRemoveOrganizationMember,
  changeOrganizationMembershipRoles,
  LastOrganizationOwnerError,
  MembershipRoleAuthorizationError,
  type OrganizationMembership,
  requiresPrivilegedRoleConfirmation,
} from "../../domain/membership/membership";
import {
  type OrganizationRole,
  roleHasOrganizationPermission,
} from "../../domain/membership/organization-role";
import type { AssignmentAuditRecorder } from "../../ports/assignment-participation-ports";
import {
  type ParticipationDependencies,
  reconcileLearnerParticipation,
} from "../assignments/assignment-participation";

export type MemberCommandError =
  | "forbidden"
  | "not_found"
  | "confirmation_required"
  | "last_owner"
  | "invalid";

type MembershipPort = Readonly<{
  findActiveInOrganization(input: {
    organizationId: string;
    userId: string;
  }): Promise<OrganizationMembership | null>;
  changeRoles(input: {
    organizationId: string;
    userId: string;
    actorUserId?: string;
    nextRoles: readonly OrganizationRole[];
    at: Date;
  }): Promise<OrganizationMembership | null>;
  removeFromOrganization(input: {
    actorUserId?: string;
    organizationId: string;
    userId: string;
    at: Date;
  }): Promise<boolean>;
}>;

export type MemberCommandDependencies = Readonly<{
  memberships: MembershipPort;
  participation: ParticipationDependencies;
  audit: AssignmentAuditRecorder;
  transactionalAudit?: boolean;
  now?: () => Date;
}>;

export type MemberCommandResult =
  | Readonly<{ ok: true; member: OrganizationMembership | null }>
  | Readonly<{ ok: false; error: MemberCommandError }>;

export async function changeMemberRolesCommand(
  input: Readonly<{
    organizationId: string;
    actorUserId: string;
    actor: OrganizationMembership;
    targetUserId: string;
    nextRoles: readonly OrganizationRole[];
    confirmed: boolean;
  }>,
  deps: MemberCommandDependencies,
): Promise<MemberCommandResult> {
  const at = deps.now?.() ?? new Date();
  if (
    input.actorUserId === input.targetUserId ||
    !input.actor.roles.some((role) =>
      roleHasOrganizationPermission(role, "members:manage"),
    )
  ) {
    await recordDenied(deps, input, "Role change denied by actor permissions");
    return { ok: false, error: "forbidden" };
  }
  const target = await deps.memberships.findActiveInOrganization({
    organizationId: input.organizationId,
    userId: input.targetUserId,
  });
  if (!target) return { ok: false, error: "not_found" };
  let next: OrganizationMembership;
  try {
    next = changeOrganizationMembershipRoles(target, {
      actor: input.actor,
      nextRoles: input.nextRoles,
      at,
    });
  } catch (error) {
    if (error instanceof MembershipRoleAuthorizationError) {
      await recordDenied(deps, input, "Role change denied by role boundary");
      return { ok: false, error: "forbidden" };
    }
    return { ok: false, error: "invalid" };
  }
  const requiresConfirmation = requiresPrivilegedRoleConfirmation(
    target.roles,
    next.roles,
  );
  if (requiresConfirmation && !input.confirmed) {
    return { ok: false, error: "confirmation_required" };
  }
  let updated: OrganizationMembership | null;
  try {
    updated = await deps.memberships.changeRoles({
      actorUserId: input.actorUserId,
      organizationId: input.organizationId,
      userId: input.targetUserId,
      nextRoles: next.roles,
      at,
    });
  } catch (error) {
    if (error instanceof LastOrganizationOwnerError) {
      return { ok: false, error: "last_owner" };
    }
    throw error;
  }
  if (!updated) return { ok: false, error: "not_found" };
  if (!deps.transactionalAudit)
    await recordAudit(deps, {
      actorUserId: input.actorUserId,
      organizationId: input.organizationId,
      action: "organization.member.roles_changed",
      resourceType: "organization-membership",
      resourceId: updated.id,
      outcome: "success",
      reason: `Roles ${target.roles.join(",")} -> ${updated.roles.join(",")} for user=${input.targetUserId}`,
    });
  await revokeLostAccess(
    input.organizationId,
    input.actorUserId,
    input.targetUserId,
    updated,
    at,
    deps,
  );
  return { ok: true, member: updated };
}

export async function removeMemberCommand(
  input: Readonly<{
    organizationId: string;
    actorUserId: string;
    actor: OrganizationMembership;
    targetUserId: string;
    confirmed: boolean;
  }>,
  deps: MemberCommandDependencies,
): Promise<MemberCommandResult> {
  const at = deps.now?.() ?? new Date();
  if (input.actorUserId === input.targetUserId) {
    return { ok: false, error: "forbidden" };
  }
  if (
    !input.actor.roles.some((role) =>
      roleHasOrganizationPermission(role, "members:manage"),
    )
  ) {
    await recordDenied(
      deps,
      input,
      "Member removal denied by actor permissions",
    );
    return { ok: false, error: "forbidden" };
  }
  const target = await deps.memberships.findActiveInOrganization({
    organizationId: input.organizationId,
    userId: input.targetUserId,
  });
  if (!target) return { ok: false, error: "not_found" };
  if (!canRemoveOrganizationMember(input.actor, target)) {
    await recordDenied(deps, input, "Member removal denied by role boundary");
    return { ok: false, error: "forbidden" };
  }
  if (!input.confirmed) {
    return { ok: false, error: "confirmation_required" };
  }
  let removed: boolean;
  try {
    removed = await deps.memberships.removeFromOrganization({
      actorUserId: input.actorUserId,
      organizationId: input.organizationId,
      userId: input.targetUserId,
      at,
    });
  } catch (error) {
    if (error instanceof LastOrganizationOwnerError) {
      return { ok: false, error: "last_owner" };
    }
    throw error;
  }
  if (!removed) return { ok: false, error: "not_found" };
  if (!deps.transactionalAudit)
    await recordAudit(deps, {
      actorUserId: input.actorUserId,
      organizationId: input.organizationId,
      action: "organization.member.removed",
      resourceType: "organization-membership",
      resourceId: target.id,
      outcome: "success",
      reason: `Membership removed for user=${input.targetUserId}; roles=${target.roles.join(",")}`,
    });
  await revokeLostAccess(
    input.organizationId,
    input.actorUserId,
    input.targetUserId,
    null,
    at,
    deps,
  );
  return { ok: true, member: null };
}

async function revokeLostAccess(
  organizationId: string,
  actorUserId: string,
  learnerUserId: string,
  updated: OrganizationMembership | null,
  at: Date,
  deps: MemberCommandDependencies,
): Promise<void> {
  // A member that is still an active learner keeps assignment access; a removed
  // member or one whose learner role was withdrawn loses it immediately.
  if (updated?.roles.includes("learner")) {
    const summary = await reconcileLearnerParticipation(
      {
        organizationId,
        learnerUserId,
        actorUserId,
        at,
        reason: "Membership roles changed",
      },
      deps.participation,
    );
    if (summary.revoked > 0) {
      await recordAudit(deps, {
        actorUserId,
        organizationId,
        action: "organization.participation.revoked",
        resourceType: "organization-membership",
        resourceId: `${organizationId}:${learnerUserId}`,
        outcome: "success",
        reason: `Access revoked after role change; revoked=${summary.revoked}`,
      });
    }
    return;
  }
  const summary = await reconcileLearnerParticipation(
    {
      organizationId,
      learnerUserId,
      actorUserId,
      at,
      reason: updated
        ? "Learner role removed from membership"
        : "Organization membership removed",
    },
    deps.participation,
  );
  if (summary.revoked > 0) {
    await recordAudit(deps, {
      actorUserId,
      organizationId,
      action: "organization.participation.revoked",
      resourceType: "organization-membership",
      resourceId: `${organizationId}:${learnerUserId}`,
      outcome: "success",
      reason: `Access revoked; revoked=${summary.revoked}`,
    });
  }
}

async function recordDenied(
  deps: MemberCommandDependencies,
  input: Readonly<{
    organizationId: string;
    actorUserId: string;
    targetUserId: string;
  }>,
  reason: string,
): Promise<void> {
  await recordAudit(deps, {
    actorUserId: input.actorUserId,
    organizationId: input.organizationId,
    action: "organization.member.role_change_denied",
    resourceType: "organization-membership",
    resourceId: `${input.organizationId}:${input.targetUserId}`,
    outcome: "denied",
    reason,
  });
}

async function recordAudit(
  deps: MemberCommandDependencies,
  input: Parameters<AssignmentAuditRecorder["record"]>[0],
): Promise<void> {
  try {
    await deps.audit.record(input);
  } catch {
    // Audit failure does not roll back a completed membership operation.
  }
}
