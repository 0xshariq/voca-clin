import { expect, vi } from "vitest";
import {
  cancelAssignmentCommand,
  createDraftAssignmentCommand as createDraftCommand,
  createOrganizationMembership,
  type OrganizationAssignment,
  type OrganizationMembership,
  type OrganizationRole,
  publishAssignmentCommand,
  reconcileLearnerParticipation,
  removeMemberCommand,
  resolveAssignmentAccess,
} from "@/server/modules/organizations";

const at = new Date("2026-12-27T06:00:00.000Z");

export function publishingAudit() {
  return vi.fn(async (_entry: { action: string }) => undefined);
}

export async function createDraftAssignmentCommand(input: {
  title: string;
  kind: "curriculum" | "examinations";
  cohortIds?: readonly string[];
}) {
  const organizationId = "org-1";
  const assignmentId = "assignment-id";
  const audits: Array<{
    actorUserId: string;
    organizationId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    outcome: "success" | "denied" | "failure";
    reason: string;
  }> = [];

  const ownerMembership = createOrganizationMembership({
    id: "member-owner",
    organizationId,
    userId: "owner-1",
    roles: ["owner"],
    joinedAt: at,
  });
  const memberships = new Map<string, OrganizationMembership>([
    ["owner-1", ownerMembership],
    ...[
      ["learner-1", "member-1"],
      ["learner-2", "member-2"],
      ["learner-3", "member-3"],
    ].map(
      ([userId, id]) =>
        [
          userId,
          createOrganizationMembership({
            id,
            organizationId,
            userId,
            roles: ["learner"],
            joinedAt: at,
          }),
        ] as const,
    ),
  ]);
  const cohortMembers = new Map<string, Set<string>>([
    ["cohort-1", new Set(["learner-1", "learner-2"])],
    ["cohort-2", new Set()],
  ]);
  const enrolmentKeys = new Set<string>();
  const examParticipation = new Set<string>();
  let current: OrganizationAssignment;

  const assignments = {
    create: vi.fn(async (assignment: OrganizationAssignment) => {
      current = assignment;
    }),
    findByIdForTenant: vi.fn(async () => current),
    listForTenant: vi.fn(async () => [current]),
    updateForTenant: vi.fn(
      async (input: {
        assignment: OrganizationAssignment;
        expectedRevision: number;
        requiredStatus?: string;
      }) => {
        if (current.revision !== input.expectedRevision) return false;
        current = input.assignment;
        return true;
      },
    ),
    cancelForTenant: vi.fn(async () => false),
  };

  const membershipsPort = {
    findActiveInOrganization: vi.fn(
      async ({ userId }: { organizationId: string; userId: string }) => {
        const membership = memberships.get(userId);
        return membership && membership.status === "active" ? membership : null;
      },
    ),
    listForOrganization: vi.fn(async () =>
      [...memberships.values()].filter(
        (membership) => membership.status === "active",
      ),
    ),
    changeRoles: vi.fn(async () => null),
    removeFromOrganization: vi.fn(
      async ({
        userId,
      }: {
        organizationId: string;
        userId: string;
        at: Date;
      }) => {
        const membership = memberships.get(userId);
        if (!membership || membership.status !== "active") return false;
        memberships.set(userId, { ...membership, status: "removed" });
        for (const members of cohortMembers.values()) members.delete(userId);
        return true;
      },
    ),
  };

  const cohortMemberships = {
    listUsersByCohort: vi.fn(
      async ({
        cohortIds,
      }: {
        organizationId: string;
        cohortIds: readonly string[];
      }) => {
        const result: Record<string, string[]> = {};
        for (const cohortId of cohortIds) {
          result[cohortId] = [...(cohortMembers.get(cohortId) ?? [])];
        }
        return result;
      },
    ),
    listCohortsForUser: vi.fn(
      async ({ userId }: { organizationId: string; userId: string }) =>
        [...cohortMembers.entries()]
          .filter(([, members]) => members.has(userId))
          .map(([cohortId]) => cohortId),
    ),
  };

  const curricula = {
    ensureInstitutionalEnrolment: vi.fn(
      async (input: {
        learnerUserId: string;
        organizationId: string;
        assignmentId: string;
      }) => {
        const key = `${input.assignmentId}:${input.learnerUserId}:${input.organizationId}`;
        if (enrolmentKeys.has(key)) return "existing" as const;
        enrolmentKeys.add(key);
        return "created" as const;
      },
    ),
    listProvisionedLearners: vi.fn(async (input: { assignmentId: string }) =>
      [...enrolmentKeys]
        .filter((key) => key.startsWith(`${input.assignmentId}:`))
        .map((key) => key.split(":")[1]),
    ),
    revokeAssignmentAccess: vi.fn(
      async (input: { assignmentId: string; learnerUserId: string }) => {
        const key = `${input.assignmentId}:${input.learnerUserId}:org-1`;
        if (!enrolmentKeys.has(key)) return false;
        enrolmentKeys.delete(key);
        return true;
      },
    ),
  };

  const examinations = {
    ensureParticipation: vi.fn(
      async (input: { assignmentId: string; learnerUserId: string }) => {
        const key = `${input.assignmentId}:${input.learnerUserId}`;
        if (examParticipation.has(key)) return "existing" as const;
        examParticipation.add(key);
        return "created" as const;
      },
    ),
    listParticipatingLearners: vi.fn(async (input: { assignmentId: string }) =>
      [...examParticipation]
        .filter((key) => key.startsWith(`${input.assignmentId}:`))
        .map((key) => key.split(":")[1]),
    ),
    revokeParticipation: vi.fn(
      async (input: { assignmentId: string; learnerUserId: string }) => {
        const key = `${input.assignmentId}:${input.learnerUserId}`;
        if (!examParticipation.has(key)) return false;
        examParticipation.delete(key);
        return true;
      },
    ),
  };

  const participation = {
    assignments,
    memberships: membershipsPort,
    cohortMemberships,
    curricula,
    examinations,
  };

  const audit = {
    record: vi.fn(async (entry: (typeof audits)[number]) => {
      audits.push(entry);
    }),
  };

  const draftDeps = {
    assignments,
    participation,
    resources: {
      listAssignableResources: vi.fn(async () => []),
      resolveAssignableResource: vi.fn(async () => ({
        available: true,
        title: "Resource",
      })),
    },
    audit,
    newId: () => assignmentId,
    now: () => at,
  };

  const created = await createDraftCommand(
    {
      organizationId,
      actorUserId: "owner-1",
      actor: ownerMembership,
      draft: {
        title: input.title,
        description: "",
        resource:
          input.kind === "curriculum"
            ? {
                module: "curriculum",
                resourceId: "course-1",
                owner: "platform",
                ownerId: null,
                versionId: "2",
              }
            : {
                module: "examinations",
                resourceId: "exam-1",
                owner: "platform",
                ownerId: null,
                versionId: "version-1",
              },
        cohortIds: input.cohortIds ?? ["cohort-1"],
        availableFrom: null,
        dueAt: null,
        attemptLimit: input.kind === "examinations" ? 2 : null,
      },
    },
    draftDeps,
  );
  if (!created.ok) throw new Error("Draft creation failed in fixture");

  const actorFor = (roles: readonly OrganizationRole[]) =>
    createOrganizationMembership({
      id: `actor-${roles.join("-")}`,
      organizationId,
      userId: "actor",
      roles,
      joinedAt: at,
    });

  const memberDeps = {
    memberships: membershipsPort,
    participation,
    audit,
    now: () => at,
  };

  return {
    publish: () =>
      publishAssignmentCommand(
        {
          organizationId,
          assignmentId,
          actorUserId: "owner-1",
          actor: ownerMembership,
        },
        draftDeps,
      ),
    publishAs: (roles: readonly OrganizationRole[]) =>
      publishAssignmentCommand(
        {
          organizationId,
          assignmentId,
          actorUserId: "actor",
          actor: actorFor(roles),
        },
        draftDeps,
      ),
    cancel: () =>
      cancelAssignmentCommand(
        {
          organizationId,
          assignmentId,
          actorUserId: "owner-1",
          actor: ownerMembership,
        },
        draftDeps,
      ),
    reconcileLearner: (userId: string, reason: string) =>
      reconcileLearnerParticipation(
        {
          organizationId,
          learnerUserId: userId,
          actorUserId: "owner-1",
          at,
          reason,
        },
        participation,
      ),
    removeMember: (userId: string) =>
      removeMemberCommand(
        {
          organizationId,
          actorUserId: "owner-1",
          actor: ownerMembership,
          targetUserId: userId,
          confirmed: true,
        },
        memberDeps,
      ),
    addToCohort: (userId: string, cohortId: string) => {
      cohortMembers.get(cohortId)?.add(userId);
    },
    removeFromCohort: (userId: string, cohortId: string) => {
      cohortMembers.get(cohortId)?.delete(userId);
    },
    enrolmentKeys: () => [...enrolmentKeys].sort(),
    examParticipation: () => [...examParticipation].sort(),
    auditRecords: () => audits,
    currentAssignment: () => current,
    isTargeted: (userId: string) => {
      if (current.status !== "published") return false;
      const inCohorts = [...cohortMembers.entries()].some(
        ([cohortId, members]) =>
          current.cohortIds.includes(cohortId) && members.has(userId),
      );
      return inCohorts || current.learnerUserIds.includes(userId);
    },
    assertAccessDenied: async (userId: string) => {
      const result = await resolveAssignmentAccess(
        {
          organizationId,
          assignmentId,
          learnerUserId: userId,
          at,
          startedBeforeDeadline: false,
        },
        participation,
      );
      expect(result.access.allowed).toBe(false);
    },
  };
}
