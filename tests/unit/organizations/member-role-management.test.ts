import { describe, expect, it, vi } from "vitest";
import {
  canManageOrganizationMemberRoles,
  canRemoveOrganizationMember,
  changeMemberRolesCommand,
  changeOrganizationMembershipRoles,
  LastOrganizationOwnerError,
  MembershipRoleAuthorizationError,
  removeMemberCommand,
  requiresPrivilegedRoleConfirmation,
} from "@/server/modules/organizations";
import {
  createOrganizationMembership,
  type OrganizationMembership,
} from "@/server/modules/organizations/domain/membership/membership";
import {
  type OrganizationRole,
  organizationRoles,
  roleHasOrganizationPermission,
} from "@/server/modules/organizations/domain/membership/organization-role";

const at = new Date("2026-12-27T06:00:00.000Z");

function member(
  id: string,
  userId: string,
  roles: readonly OrganizationRole[],
  organizationId = "org-1",
): OrganizationMembership {
  return createOrganizationMembership({
    id,
    organizationId,
    userId,
    roles,
    joinedAt: at,
  });
}

describe("organization capability matrix", () => {
  it("grants institutional authoring to owner, admin and coordinator only", () => {
    for (const role of ["owner", "admin", "coordinator"] as const) {
      expect(roleHasOrganizationPermission(role, "examinations:author")).toBe(
        true,
      );
    }
    expect(
      roleHasOrganizationPermission("teacher", "examinations:author"),
    ).toBe(false);
    expect(
      roleHasOrganizationPermission("evaluator", "examinations:author"),
    ).toBe(false);
    expect(
      roleHasOrganizationPermission("learner", "examinations:author"),
    ).toBe(false);
    expect(
      roleHasOrganizationPermission("teacher", "question-banks:read"),
    ).toBe(true);
  });

  it("grants report viewing to owner, admin, coordinator and teacher only", () => {
    for (const role of ["owner", "admin", "coordinator", "teacher"] as const) {
      expect(roleHasOrganizationPermission(role, "reports:view")).toBe(true);
    }
    expect(roleHasOrganizationPermission("evaluator", "reports:view")).toBe(
      false,
    );
    expect(roleHasOrganizationPermission("learner", "reports:view")).toBe(
      false,
    );
    for (const role of organizationRoles) {
      for (const restricted of [
        "reports:download",
        "reports:export",
        "reports:share",
      ] as const) {
        expect(roleHasOrganizationPermission(role, restricted)).toBe(false);
      }
    }
  });

  it("keeps evaluator permissions minimal", () => {
    expect(
      roleHasOrganizationPermission("evaluator", "organization:read"),
    ).toBe(true);
    for (const restricted of [
      "cohorts:read",
      "assignments:read",
      "reports:view",
      "members:manage",
      "examinations:read",
    ] as const) {
      expect(roleHasOrganizationPermission("evaluator", restricted)).toBe(
        false,
      );
    }
  });
});

describe("member role management boundaries", () => {
  const owner = member("m-owner", "owner-1", ["owner"]);
  const admin = member("m-admin", "admin-1", ["admin"]);
  const learner = member("m-learner", "learner-1", ["learner"]);
  const otherOwner = member("m-owner-2", "owner-2", ["owner"]);

  it("allows owners to manage every role and admins to manage ordinary roles only", () => {
    expect(
      canManageOrganizationMemberRoles(owner, admin, ["coordinator"]),
    ).toBe(true);
    expect(canManageOrganizationMemberRoles(owner, learner, ["admin"])).toBe(
      true,
    );
    expect(canManageOrganizationMemberRoles(admin, learner, ["teacher"])).toBe(
      true,
    );
    expect(canManageOrganizationMemberRoles(admin, learner, ["admin"])).toBe(
      false,
    );
    expect(canManageOrganizationMemberRoles(admin, learner, ["owner"])).toBe(
      false,
    );
    expect(canManageOrganizationMemberRoles(admin, otherOwner, ["admin"])).toBe(
      false,
    );
    expect(canManageOrganizationMemberRoles(admin, admin, ["learner"])).toBe(
      false,
    );
    expect(canManageOrganizationMemberRoles(learner, owner, ["learner"])).toBe(
      false,
    );
  });

  it("prevents self-elevation and requires a valid role set", () => {
    expect(
      canManageOrganizationMemberRoles(owner, owner, ["owner", "admin"]),
    ).toBe(false);
    expect(canManageOrganizationMemberRoles(owner, learner, [])).toBe(false);
    expect(
      canManageOrganizationMemberRoles(owner, learner, ["learner", "learner"]),
    ).toBe(false);
  });

  it("requires confirmation for privileged role changes only", () => {
    expect(requiresPrivilegedRoleConfirmation(["learner"], ["teacher"])).toBe(
      false,
    );
    expect(requiresPrivilegedRoleConfirmation(["learner"], ["admin"])).toBe(
      true,
    );
    expect(requiresPrivilegedRoleConfirmation(["admin"], ["teacher"])).toBe(
      true,
    );
    expect(requiresPrivilegedRoleConfirmation(["owner"], ["owner"])).toBe(
      false,
    );
  });

  it("restricts member removal by target privilege", () => {
    expect(canRemoveOrganizationMember(owner, admin)).toBe(true);
    expect(canRemoveOrganizationMember(owner, otherOwner)).toBe(true);
    expect(canRemoveOrganizationMember(admin, learner)).toBe(true);
    expect(canRemoveOrganizationMember(admin, owner)).toBe(false);
    expect(canRemoveOrganizationMember(admin, otherOwner)).toBe(false);
    expect(canRemoveOrganizationMember(admin, admin)).toBe(false);
    expect(canRemoveOrganizationMember(learner, learner)).toBe(false);
  });

  it("produces an updated membership or throws an authorization error", () => {
    const updated = changeOrganizationMembershipRoles(learner, {
      actor: owner,
      nextRoles: ["teacher", "learner"],
      at,
    });
    expect(updated.roles).toEqual(["teacher", "learner"]);
    expect(() =>
      changeOrganizationMembershipRoles(learner, {
        actor: admin,
        nextRoles: ["admin"],
        at,
      }),
    ).toThrow(MembershipRoleAuthorizationError);
  });
});

function commandDependencies(options: {
  target: OrganizationMembership;
  lastOwnerFailure?: boolean;
}) {
  const memberships = {
    findActiveInOrganization: vi.fn(async () => options.target),
    listForOrganization: vi.fn(async () => [options.target]),
    changeRoles: vi.fn(
      async (input: {
        organizationId: string;
        userId: string;
        nextRoles: readonly OrganizationRole[];
        at: Date;
      }) => {
        if (options.lastOwnerFailure) throw new LastOrganizationOwnerError();
        return {
          ...options.target,
          roles: input.nextRoles,
          updatedAt: input.at,
        };
      },
    ),
    removeFromOrganization: vi.fn(async () => !options.lastOwnerFailure),
  };
  const audit = { record: vi.fn(async () => undefined) };
  return {
    deps: {
      memberships,
      participation: {
        assignments: {
          findByIdForTenant: vi.fn(async () => null),
          listForTenant: vi.fn(async () => []),
        },
        memberships,
        cohortMemberships: {
          listUsersByCohort: vi.fn(async () => ({})),
          listCohortsForUser: vi.fn(async () => []),
        },
        curricula: {
          ensureInstitutionalEnrolment: vi.fn(async () => "existing" as const),
          listProvisionedLearners: vi.fn(async () => []),
          revokeAssignmentAccess: vi.fn(async () => false),
        },
        examinations: {
          ensureParticipation: vi.fn(async () => "existing" as const),
          listParticipatingLearners: vi.fn(async () => []),
          revokeParticipation: vi.fn(async () => false),
        },
      },
      audit,
      now: () => at,
    },
    memberships,
    audit,
  };
}

describe("member management commands", () => {
  const owner = member("m-owner", "owner-1", ["owner"]);
  const admin = member("m-admin", "admin-1", ["admin"]);
  const learner = member("m-learner", "learner-1", ["learner"]);

  it("requires explicit confirmation for privileged role changes", async () => {
    const { deps } = commandDependencies({ target: learner });
    const unconfirmed = await changeMemberRolesCommand(
      {
        organizationId: "org-1",
        actorUserId: "owner-1",
        actor: owner,
        targetUserId: "learner-1",
        nextRoles: ["admin"],
        confirmed: false,
      },
      deps,
    );
    expect(unconfirmed).toEqual({ ok: false, error: "confirmation_required" });
    const confirmed = await changeMemberRolesCommand(
      {
        organizationId: "org-1",
        actorUserId: "owner-1",
        actor: owner,
        targetUserId: "learner-1",
        nextRoles: ["admin"],
        confirmed: true,
      },
      deps,
    );
    expect(confirmed.ok).toBe(true);
  });

  it("denies an admin granting admin authority and audits the denial", async () => {
    const { deps, audit } = commandDependencies({ target: learner });
    const result = await changeMemberRolesCommand(
      {
        organizationId: "org-1",
        actorUserId: "admin-1",
        actor: admin,
        targetUserId: "learner-1",
        nextRoles: ["admin"],
        confirmed: true,
      },
      deps,
    );
    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: "denied",
        action: "organization.member.role_change_denied",
      }),
    );
  });

  it("protects the last active owner under concurrency", async () => {
    const coOwner = member("m-owner-2", "owner-2", ["owner"]);
    const { deps } = commandDependencies({
      target: coOwner,
      lastOwnerFailure: true,
    });
    const result = await changeMemberRolesCommand(
      {
        organizationId: "org-1",
        actorUserId: "owner-1",
        actor: owner,
        targetUserId: "owner-2",
        nextRoles: ["admin"],
        confirmed: true,
      },
      deps,
    );
    expect(result).toEqual({ ok: false, error: "last_owner" });
  });

  it("requires confirmation and audits member removal", async () => {
    const { deps, audit } = commandDependencies({ target: learner });
    const unconfirmed = await removeMemberCommand(
      {
        organizationId: "org-1",
        actorUserId: "admin-1",
        actor: admin,
        targetUserId: "learner-1",
        confirmed: false,
      },
      deps,
    );
    expect(unconfirmed).toEqual({ ok: false, error: "confirmation_required" });
    const removed = await removeMemberCommand(
      {
        organizationId: "org-1",
        actorUserId: "admin-1",
        actor: admin,
        targetUserId: "learner-1",
        confirmed: true,
      },
      deps,
    );
    expect(removed.ok).toBe(true);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "organization.member.removed",
        outcome: "success",
      }),
    );
  });
});
