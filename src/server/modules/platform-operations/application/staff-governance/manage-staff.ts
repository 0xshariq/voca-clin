import { createHash, randomBytes, randomUUID } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  createStaffIndividualGrant,
  createStaffIndividualRestriction,
  IndividualGrantInvariantError,
  liftStaffIndividualRestriction,
  revokeStaffIndividualGrant,
  type StaffIndividualGrant,
  type StaffIndividualRestriction,
} from "../../domain/staff-governance/individual-grant";
import {
  isGrantablePermission,
  isStaffPermissionCode,
} from "../../domain/staff-governance/permission-catalog";
import {
  assertCompatibleRoleCombination,
  hasPrivilegedStaffRole,
} from "../../domain/staff-governance/role-combinations";
import {
  acceptStaffInvitation,
  createStaffInvitation,
  evaluateStaffInvitationAcceptance,
  revokeStaffInvitation,
  type StaffInvitation,
  StaffInvitationInvariantError,
  staffInvitationLifetimeMs,
} from "../../domain/staff-governance/staff-invitation";
import {
  createStaffMember,
  type StaffMember,
} from "../../domain/staff-governance/staff-member";
import {
  isStaffRole,
  type StaffRole,
} from "../../domain/staff-governance/staff-role";
import type { ApprovalRepository } from "../../ports/approval-repository";
import type { StaffGovernanceRepository } from "../../ports/staff-governance-repository";
import type { StaffPermissionCatalog } from "../../ports/staff-permission-policy";
import type { StaffSessionRevoker } from "../../ports/staff-session-revoker";
import {
  type ApprovalDependencies,
  mapApprovalError,
  markApprovalExecutedRecord,
  requireApprovedExecution,
} from "../approvals/manage-approvals";
import { resolveStaffCapabilities } from "./staff-capabilities";

export type StaffGovernanceDependencies = Readonly<{
  repository: StaffGovernanceRepository;
  catalog: StaffPermissionCatalog;
  approvals?: ApprovalRepository;
  sessionRevoker?: StaffSessionRevoker;
  now?: () => Date;
}>;

function nowOf(dependencies: { now?: () => Date }): Date {
  return dependencies.now?.() ?? new Date();
}

export function createStaffInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashStaffInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function validation(message: string): never {
  throw new ApplicationError(applicationErrorCodes.validation, message);
}
function forbidden(message: string): never {
  throw new ApplicationError(applicationErrorCodes.forbidden, message);
}
function conflict(message: string): never {
  throw new ApplicationError(applicationErrorCodes.conflict, message);
}
function notFound(message: string): never {
  throw new ApplicationError(applicationErrorCodes.notFound, message);
}

function validateRoles(roles: readonly string[]): readonly StaffRole[] {
  if (!Array.isArray(roles) || roles.length === 0) {
    validation("At least one approved staff role is required.");
  }
  if (roles.some((role) => !isStaffRole(role))) {
    validation("The staff role is not approved.");
  }
  const unique = [...new Set(roles)] as StaffRole[];
  try {
    assertCompatibleRoleCombination(unique);
  } catch (error) {
    validation(
      error instanceof Error ? error.message : "Invalid role combination.",
    );
  }
  return unique;
}

async function dependenciesForApproval(
  dependencies: StaffGovernanceDependencies,
): Promise<ApprovalDependencies> {
  if (!dependencies.approvals) {
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "Approvals are not configured for this operation.",
    );
  }
  return {
    approvals: dependencies.approvals,
    staff: dependencies.repository,
    catalog: dependencies.catalog,
    now: dependencies.now,
  };
}

async function authorizeStaffOperation(
  input: Readonly<{
    actorUserId: string;
    requiredCapability: string;
  }>,
  dependencies: StaffGovernanceDependencies,
): Promise<readonly string[]> {
  const resolved = await resolveStaffCapabilities(input.actorUserId, {
    staff: dependencies.repository,
    catalog: dependencies.catalog,
    at: nowOf(dependencies),
  });
  if (!resolved.capabilityCodes.includes(input.requiredCapability)) {
    forbidden(
      "The actor is not authorized for this staff governance operation.",
    );
  }
  return resolved.capabilityCodes;
}

export async function createStaffInvitationForTarget(
  input: Readonly<{
    intendedUserId?: string;
    intendedEmail: string;
    roles: readonly StaffRole[];
    reason: string;
    actorUserId: string;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  await authorizeStaffOperation(
    { actorUserId: input.actorUserId, requiredCapability: "staff.manage" },
    dependencies,
  );
  const roles = validateRoles(input.roles);
  if (hasPrivilegedStaffRole(roles))
    forbidden(
      "Invite an ordinary role first. Protected roles require independent approval.",
    );
  const now = nowOf(dependencies);
  const token = createStaffInvitationToken();
  let invitation: StaffInvitation;
  try {
    invitation = createStaffInvitation({
      id: randomUUID(),
      intendedUserId: input.intendedUserId,
      intendedEmail: input.intendedEmail,
      roles,
      reason: input.reason,
      invitedByUserId: input.actorUserId,
      tokenHash: hashStaffInvitationToken(token),
      createdAt: now,
      expiresAt: new Date(now.getTime() + staffInvitationLifetimeMs),
    });
  } catch (error) {
    if (error instanceof StaffInvitationInvariantError)
      validation(error.message);
    throw error;
  }
  await dependencies.repository.insertInvitation(invitation);
  return { invitation, token };
}

export async function revokeStaffInvitationById(
  input: Readonly<{
    invitationId: string;
    reason: string;
    actorUserId: string;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  const actorCapabilities = await authorizeStaffOperation(
    { actorUserId: input.actorUserId, requiredCapability: "staff.manage" },
    dependencies,
  );
  const invitation = await dependencies.repository.findInvitationById(
    input.invitationId,
  );
  if (!invitation) notFound("The staff invitation was not found.");
  if (
    hasPrivilegedStaffRole(invitation.roles) &&
    !actorCapabilities.includes("staff.owner_manage")
  ) {
    forbidden(
      "Only a Platform Owner may revoke a privileged staff invitation.",
    );
  }
  let revoked: StaffInvitation;
  try {
    revoked = revokeStaffInvitation(invitation, {
      at: nowOf(dependencies),
      revokedByUserId: input.actorUserId,
      reason: input.reason,
    });
  } catch (error) {
    if (error instanceof StaffInvitationInvariantError) conflict(error.message);
    throw error;
  }
  const saved = await dependencies.repository.updateInvitation(
    revoked,
    invitation.revision,
  );
  if (!saved)
    conflict("The staff invitation changed and could not be revoked.");
  return revoked;
}

/**
 * Activation binds the invitation to the intended verified identity. Possessing
 * the link never grants authority: the verified email must match, the
 * invitation must be pending, unexpired and unrevoked, and roles must still be
 * compatible.
 */
export async function acceptStaffInvitationByToken(
  input: Readonly<{
    token: string;
    verifiedEmail: string | null | undefined;
    userId: string;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  const invitation = await dependencies.repository.findInvitationByTokenHash(
    hashStaffInvitationToken(input.token),
  );
  if (!invitation) notFound("The staff invitation was not found.");
  const now = nowOf(dependencies);
  const acceptance = evaluateStaffInvitationAcceptance(invitation, {
    now,
    verifiedEmail: input.verifiedEmail,
  });
  if (!acceptance.eligible) {
    if (
      acceptance.reason === "identity-mismatch" ||
      acceptance.reason === "verified-email-required"
    ) {
      forbidden(
        "The signed-in verified identity does not match the intended staff recipient.",
      );
    }
    conflict(`The staff invitation cannot be accepted: ${acceptance.reason}.`);
  }
  const roles = validateRoles(invitation.roles);
  if (hasPrivilegedStaffRole(roles))
    forbidden(
      "Protected roles require independent approval through staff role assignment.",
    );
  const existing = await dependencies.repository.findByUserId(input.userId);
  if (existing && existing.status !== "pending") {
    conflict(
      "A staff record already exists for this identity; an administrator must update it.",
    );
  }
  const accepted = acceptStaffInvitation(invitation, {
    at: now,
    acceptedByUserId: input.userId,
    verifiedEmail: input.verifiedEmail ?? "",
  });

  let staffMember: StaffMember;
  let rollbackStaff: () => Promise<void>;
  if (existing) {
    const activated = createStaffMember({
      ...existing,
      status: "active",
      roles,
      updatedAt: now,
    });
    const updated = await dependencies.repository.updateStaffMember(
      activated,
      existing.updatedAt,
    );
    if (!updated) conflict("The staff record changed during activation.");
    staffMember = activated;
    rollbackStaff = async () => {
      await dependencies.repository.updateStaffMember(
        existing,
        activated.updatedAt,
      );
    };
  } else {
    const member = createStaffMember({
      id: randomUUID(),
      userId: input.userId,
      status: "active",
      roles,
      createdAt: now,
      updatedAt: now,
    });
    await dependencies.repository.insertStaffMember(member);
    staffMember = member;
    rollbackStaff = async () => {
      await dependencies.repository.deleteStaffMember(member.id);
    };
  }

  // The invitation becomes single-use only after the staff record is committed.
  // A failed activation restores the record so the recipient can retry with the
  // same invitation link instead of being left without the intended roles.
  let saved: boolean;
  try {
    saved = await dependencies.repository.updateInvitation(
      accepted,
      invitation.revision,
    );
  } catch (error) {
    await rollbackStaff();
    throw error;
  }
  if (!saved) {
    await rollbackStaff();
    conflict(
      "The staff invitation was already used or changed during activation.",
    );
  }
  return { invitation: accepted, staffMember };
}

export async function assignStaffRoles(
  input: Readonly<{
    staffId: string;
    roles: readonly StaffRole[];
    reason: string;
    actorUserId: string;
    approvalRequestId?: string | null;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  const actorCapabilities = await authorizeStaffOperation(
    { actorUserId: input.actorUserId, requiredCapability: "staff.manage" },
    dependencies,
  );
  const staff = await dependencies.repository.findStaffById(input.staffId);
  if (!staff) notFound("The staff record was not found.");
  if (staff.userId === input.actorUserId) {
    forbidden("Nobody may change their own staff roles.");
  }
  const roles = validateRoles(input.roles);
  const privilegedChange =
    hasPrivilegedStaffRole(staff.roles) || hasPrivilegedStaffRole(roles);
  const removingLastOwner =
    staff.status === "active" &&
    staff.roles.includes("platform_owner") &&
    !roles.includes("platform_owner");
  if (removingLastOwner) {
    const owners =
      await dependencies.repository.countActiveStaffWithRole("platform_owner");
    if (owners <= 1) {
      conflict("The last active Platform Owner cannot be removed.");
    }
  }

  const now = nowOf(dependencies);
  let executedApproval: Awaited<
    ReturnType<typeof requireApprovedExecution>
  > | null = null;
  if (privilegedChange) {
    if (!actorCapabilities.includes("staff.owner_manage")) {
      forbidden(
        "Only a Platform Owner may grant, modify or remove Platform Owner or Platform Admin authority.",
      );
    }
    if (!input.approvalRequestId) {
      validation(
        "Platform Owner or Platform Admin changes require an independent approval request.",
      );
    }
    const approvalDependencies = await dependenciesForApproval(dependencies);
    try {
      executedApproval = await requireApprovedExecution(
        {
          approvalRequestId: input.approvalRequestId,
          executorUserId: input.actorUserId,
          actionType: "staff_owner_admin_change",
          targetType: "staff_member",
          targetId: staff.id,
          targetVersion: null,
          scope: "staff-roles",
          payload: {
            staffId: staff.id,
            staffUserId: staff.userId,
            previousRoles: [...staff.roles].sort(),
            nextRoles: [...roles].sort(),
            reason: input.reason,
          },
        },
        approvalDependencies,
      );
    } catch (error) {
      mapApprovalError(error);
    }
  }

  const updated = createStaffMember({
    ...staff,
    roles,
    updatedAt: now,
  });
  const saved = await dependencies.repository.updateStaffMember(
    updated,
    staff.updatedAt,
  );
  if (!saved) conflict("The staff record changed while roles were updated.");

  if (executedApproval) {
    await markApprovalExecutedRecord(
      executedApproval,
      { executedByUserId: input.actorUserId },
      await dependenciesForApproval(dependencies),
    );
  }
  return updated;
}

export async function setStaffMemberStatus(
  input: Readonly<{
    staffId: string;
    status: "active" | "suspended";
    reason: string;
    actorUserId: string;
    approvalRequestId?: string | null;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  const actorCapabilities = await authorizeStaffOperation(
    { actorUserId: input.actorUserId, requiredCapability: "staff.manage" },
    dependencies,
  );
  const staff = await dependencies.repository.findStaffById(input.staffId);
  if (!staff) notFound("The staff record was not found.");
  if (staff.userId === input.actorUserId) {
    forbidden("Nobody may suspend or reactivate their own staff record.");
  }
  if (staff.status === input.status) {
    conflict(`The staff record is already ${input.status}.`);
  }
  if (staff.status === "revoked") {
    conflict("An offboarded staff record cannot be reactivated.");
  }
  if (!input.reason.trim()) {
    validation("A documented reason is required.");
  }
  const privilegedTarget = hasPrivilegedStaffRole(staff.roles);
  if (
    input.status === "suspended" &&
    staff.status === "active" &&
    staff.roles.includes("platform_owner")
  ) {
    const owners =
      await dependencies.repository.countActiveStaffWithRole("platform_owner");
    if (owners <= 1) {
      conflict("The last active Platform Owner cannot be suspended.");
    }
  }
  if (
    input.status === "active" &&
    (staff.roles.length === 0 || !validateRolesSafe(staff.roles))
  ) {
    validation("Reactivating staff requires a compatible approved role set.");
  }

  const now = nowOf(dependencies);
  let executedApproval: Awaited<
    ReturnType<typeof requireApprovedExecution>
  > | null = null;
  if (privilegedTarget) {
    if (!actorCapabilities.includes("staff.owner_manage")) {
      forbidden("Only a Platform Owner may change a privileged staff record.");
    }
    if (!input.approvalRequestId) {
      validation(
        "Changes to a Platform Owner or Platform Admin record require an independent approval request.",
      );
    }
    const approvalDependencies = await dependenciesForApproval(dependencies);
    try {
      executedApproval = await requireApprovedExecution(
        {
          approvalRequestId: input.approvalRequestId,
          executorUserId: input.actorUserId,
          actionType: "staff_owner_admin_change",
          targetType: "staff_member",
          targetId: staff.id,
          targetVersion: null,
          scope: "staff-status",
          payload: {
            staffId: staff.id,
            staffUserId: staff.userId,
            status: input.status,
            reason: input.reason,
          },
        },
        approvalDependencies,
      );
    } catch (error) {
      mapApprovalError(error);
    }
  }

  const updated = createStaffMember({
    ...staff,
    status: input.status,
    updatedAt: now,
  });
  const saved = await dependencies.repository.updateStaffMember(
    updated,
    staff.updatedAt,
  );
  if (!saved)
    conflict("The staff record changed while its status was updated.");
  if (executedApproval) {
    await markApprovalExecutedRecord(
      executedApproval,
      { executedByUserId: input.actorUserId },
      await dependenciesForApproval(dependencies),
    );
  }
  return updated;
}

function validateRolesSafe(roles: readonly StaffRole[]): boolean {
  try {
    validateRoles(roles);
    return true;
  } catch {
    return false;
  }
}

/**
 * Staff offboarding revokes staff status, removes active role assignments,
 * terminates individual grants and revokes provider sessions where supported.
 * Historical records are preserved and the personal learner account is never
 * disabled by staff offboarding.
 */
export async function offboardStaffMember(
  input: Readonly<{
    staffId: string;
    reason: string;
    actorUserId: string;
    approvalRequestId?: string | null;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  const actorCapabilities = await authorizeStaffOperation(
    { actorUserId: input.actorUserId, requiredCapability: "staff.manage" },
    dependencies,
  );
  const staff = await dependencies.repository.findStaffById(input.staffId);
  if (!staff) notFound("The staff record was not found.");
  if (staff.userId === input.actorUserId) {
    forbidden("Nobody may offboard their own staff record.");
  }
  if (!input.reason.trim()) validation("A documented reason is required.");
  if (staff.status === "revoked")
    conflict("The staff record is already offboarded.");
  if (staff.status === "active" && staff.roles.includes("platform_owner")) {
    const owners =
      await dependencies.repository.countActiveStaffWithRole("platform_owner");
    if (owners <= 1) {
      conflict("The last active Platform Owner cannot be offboarded.");
    }
  }
  const privilegedTarget = hasPrivilegedStaffRole(staff.roles);
  const now = nowOf(dependencies);
  let executedApproval: Awaited<
    ReturnType<typeof requireApprovedExecution>
  > | null = null;
  if (privilegedTarget) {
    if (!actorCapabilities.includes("staff.owner_manage")) {
      forbidden(
        "Only a Platform Owner may offboard a privileged staff record.",
      );
    }
    if (!input.approvalRequestId) {
      validation(
        "Offboarding a Platform Owner or Platform Admin requires an independent approval request.",
      );
    }
    const approvalDependencies = await dependenciesForApproval(dependencies);
    try {
      executedApproval = await requireApprovedExecution(
        {
          approvalRequestId: input.approvalRequestId,
          executorUserId: input.actorUserId,
          actionType: "staff_owner_admin_change",
          targetType: "staff_member",
          targetId: staff.id,
          targetVersion: null,
          scope: "staff-offboarding",
          payload: {
            staffId: staff.id,
            staffUserId: staff.userId,
            reason: input.reason,
          },
        },
        approvalDependencies,
      );
    } catch (error) {
      mapApprovalError(error);
    }
  }

  const offboarded = createStaffMember({
    ...staff,
    status: "revoked",
    roles: [],
    updatedAt: now,
  });
  const saved = await dependencies.repository.updateStaffMember(
    offboarded,
    staff.updatedAt,
  );
  if (!saved) conflict("The staff record changed during offboarding.");

  const revokedGrants: string[] = [];
  const grants = await dependencies.repository.listAllGrants();
  for (const grant of grants) {
    if (grant.userId !== staff.userId || grant.revokedAt) continue;
    const revoked = revokeStaffIndividualGrant(grant, {
      at: now,
      revokedByUserId: input.actorUserId,
      reason: `Staff offboarding: ${input.reason}`,
    });
    const ok = await dependencies.repository.revokeGrant(revoked, {
      revokedAt: null,
    });
    if (ok) revokedGrants.push(grant.id);
  }

  const sessionRevocation = dependencies.sessionRevoker
    ? await dependencies.sessionRevoker
        .revokeAllForStaff(staff.userId)
        .catch(() => "unavailable" as const)
    : ("unavailable" as const);

  if (executedApproval) {
    await markApprovalExecutedRecord(
      executedApproval,
      { executedByUserId: input.actorUserId },
      await dependenciesForApproval(dependencies),
    );
  }
  return { staffMember: offboarded, revokedGrants, sessionRevocation };
}

export async function grantIndividualCapability(
  input: Readonly<{
    targetUserId: string;
    code: string;
    scope: string;
    reason: string;
    expiresAt: Date;
    actorUserId: string;
    approvalRequestId?: string | null;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  await authorizeStaffOperation(
    { actorUserId: input.actorUserId, requiredCapability: "staff.manage" },
    dependencies,
  );
  if (input.targetUserId === input.actorUserId) {
    forbidden("Nobody may grant additional authority to themselves.");
  }
  if (
    !isStaffPermissionCode(input.code) ||
    !isGrantablePermission(input.code)
  ) {
    forbidden(
      "Individual grants cannot assign protected roles or security-sensitive capabilities.",
    );
  }
  const target = await dependencies.repository.findByUserId(input.targetUserId);
  if (!target || target.status !== "active") {
    validation("Individual grants require an active staff recipient.");
  }
  if (
    input.code === "reviewer_qualifications.manage" &&
    (!hasPrivilegedStaffRole(target.roles) || input.scope !== "platform")
  )
    forbidden(
      "Reviewer designation requires an eligible platform role and platform scope.",
    );
  const now = nowOf(dependencies);
  let grant: StaffIndividualGrant;
  try {
    grant = createStaffIndividualGrant({
      id: randomUUID(),
      userId: input.targetUserId,
      code: input.code,
      scope: input.scope,
      reason: input.reason,
      grantedByUserId: input.actorUserId,
      createdAt: now,
      expiresAt: input.expiresAt,
    });
  } catch (error) {
    if (error instanceof IndividualGrantInvariantError) {
      if (error.message.includes("themselves")) forbidden(error.message);
      validation(error.message);
    }
    throw error;
  }

  let executedApproval: Awaited<
    ReturnType<typeof requireApprovedExecution>
  > | null = null;
  if (hasPrivilegedStaffRole(target.roles)) {
    if (!input.approvalRequestId) {
      validation(
        "Grants affecting Platform Owner or Platform Admin staff require an independent approval request.",
      );
    }
    const approvalDependencies = await dependenciesForApproval(dependencies);
    try {
      executedApproval = await requireApprovedExecution(
        {
          approvalRequestId: input.approvalRequestId,
          executorUserId: input.actorUserId,
          actionType: "staff_high_impact_grant_or_restriction",
          targetType: "staff_grant",
          targetId: `${input.targetUserId}:${input.code}`,
          targetVersion: null,
          scope: grant.scope,
          payload: {
            targetUserId: input.targetUserId,
            code: grant.code,
            capability: grant.capability,
            scope: grant.scope,
            expiresAt: grant.expiresAt.toISOString(),
            reason: grant.reason,
          },
        },
        approvalDependencies,
      );
    } catch (error) {
      mapApprovalError(error);
    }
  }
  if (
    input.code === "reviewer_qualifications.manage" &&
    (!executedApproval ||
      executedApproval.requesterUserId !== input.actorUserId ||
      !executedApproval.subjectUserIds.includes(input.targetUserId) ||
      executedApproval.decidedByUserId === input.targetUserId)
  )
    forbidden("Independent designation approval is required.");
  await dependencies.repository.insertGrant(grant);
  if (executedApproval) {
    await markApprovalExecutedRecord(
      executedApproval,
      { executedByUserId: input.actorUserId },
      await dependenciesForApproval(dependencies),
    );
  }
  return grant;
}

export async function revokeGrantById(
  input: Readonly<{
    grantId: string;
    reason: string;
    actorUserId: string;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  await authorizeStaffOperation(
    { actorUserId: input.actorUserId, requiredCapability: "staff.manage" },
    dependencies,
  );
  const grants = await dependencies.repository.listAllGrants();
  const grant = grants.find((entry) => entry.id === input.grantId);
  if (!grant) notFound("The individual grant was not found.");
  if (grant.userId === input.actorUserId) {
    forbidden("Nobody may revoke their own grant to bypass controls.");
  }
  let revoked: StaffIndividualGrant;
  try {
    revoked = revokeStaffIndividualGrant(grant, {
      at: nowOf(dependencies),
      revokedByUserId: input.actorUserId,
      reason: input.reason,
    });
  } catch (error) {
    if (error instanceof IndividualGrantInvariantError) conflict(error.message);
    throw error;
  }
  const saved = await dependencies.repository.revokeGrant(revoked, {
    revokedAt: null,
  });
  if (!saved) conflict("The grant changed and could not be revoked.");
  return revoked;
}

export async function restrictIndividualCapability(
  input: Readonly<{
    targetUserId: string;
    code: string;
    scope: string;
    reason: string;
    expiresAt: Date | null;
    actorUserId: string;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  const actorCapabilities = await authorizeStaffOperation(
    { actorUserId: input.actorUserId, requiredCapability: "staff.manage" },
    dependencies,
  );
  if (input.targetUserId === input.actorUserId) {
    forbidden("Nobody may record a restriction on their own authority.");
  }
  if (!isStaffPermissionCode(input.code)) {
    validation("Individual restrictions require an approved capability.");
  }
  const securitySensitive = !isGrantablePermission(input.code);
  if (securitySensitive && !actorCapabilities.includes("staff.owner_manage")) {
    forbidden(
      "Only a Platform Owner may restrict security-sensitive capabilities.",
    );
  }
  let restriction: StaffIndividualRestriction;
  try {
    restriction = createStaffIndividualRestriction({
      id: randomUUID(),
      userId: input.targetUserId,
      code: input.code,
      scope: input.scope,
      reason: input.reason,
      restrictedByUserId: input.actorUserId,
      createdAt: nowOf(dependencies),
      expiresAt: input.expiresAt,
    });
  } catch (error) {
    if (error instanceof IndividualGrantInvariantError)
      validation(error.message);
    throw error;
  }
  await dependencies.repository.insertRestriction(restriction);
  return restriction;
}

export async function liftRestrictionById(
  input: Readonly<{
    restrictionId: string;
    actorUserId: string;
  }>,
  dependencies: StaffGovernanceDependencies,
) {
  const actorCapabilities = await authorizeStaffOperation(
    { actorUserId: input.actorUserId, requiredCapability: "staff.manage" },
    dependencies,
  );
  const restrictions = await dependencies.repository.listAllRestrictions();
  const restriction = restrictions.find(
    (entry) => entry.id === input.restrictionId,
  );
  if (!restriction) notFound("The individual restriction was not found.");
  if (restriction.userId === input.actorUserId) {
    forbidden("Nobody may lift a restriction on their own authority.");
  }
  if (
    !isGrantablePermission(restriction.code) &&
    !actorCapabilities.includes("staff.owner_manage")
  ) {
    forbidden(
      "Only a Platform Owner may lift a security-sensitive restriction.",
    );
  }
  const lifted = liftStaffIndividualRestriction(restriction, {
    at: nowOf(dependencies),
    liftedByUserId: input.actorUserId,
  });
  const saved = await dependencies.repository.liftRestriction(lifted, {
    liftedAt: null,
  });
  if (!saved) conflict("The restriction changed and could not be lifted.");
  return lifted;
}
