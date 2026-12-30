import {
  type AssignmentAccessDecision,
  assignmentTargetsLearner,
  evaluateAssignmentAccess,
  type OrganizationAssignment,
} from "../../domain/assignment/organization-assignment";
import type { OrganizationMembership } from "../../domain/membership/membership";
import type {
  AssignmentCurriculumProvisioner,
  AssignmentExaminationProvisioner,
} from "../../ports/assignment-participation-ports";
import type { AssignmentRepository } from "../../ports/assignment-repository";
import type { CohortMembershipRepository } from "../../ports/cohort-membership-repository";

type MembershipReader = Readonly<{
  listForOrganization(input: {
    organizationId: string;
  }): Promise<readonly OrganizationMembership[]>;
  findActiveInOrganization(input: {
    organizationId: string;
    userId: string;
  }): Promise<OrganizationMembership | null>;
}>;

export type ParticipationDependencies = Readonly<{
  assignments: Pick<
    AssignmentRepository,
    "findByIdForTenant" | "listForTenant"
  >;
  memberships: MembershipReader;
  cohortMemberships: Pick<
    CohortMembershipRepository,
    "listUsersByCohort" | "listCohortsForUser"
  >;
  curricula: AssignmentCurriculumProvisioner;
  examinations: AssignmentExaminationProvisioner;
}>;

export type ParticipationSummary = Readonly<{
  created: number;
  existing: number;
  failed: number;
  revoked: number;
  skipped: "not_published" | "deadline_passed" | null;
}>;

const emptySummary = (
  skipped: ParticipationSummary["skipped"] = null,
): ParticipationSummary =>
  Object.freeze({ created: 0, existing: 0, failed: 0, revoked: 0, skipped });

/**
 * Active learner members in the assignment's targeted cohorts plus explicitly
 * listed learner members, deduplicated across overlapping targeting.
 */
export async function listTargetedLearnerUserIds(
  assignment: Pick<
    OrganizationAssignment,
    "organizationId" | "cohortIds" | "learnerUserIds"
  >,
  deps: Pick<ParticipationDependencies, "memberships" | "cohortMemberships">,
): Promise<readonly string[]> {
  const members = (
    await deps.memberships.listForOrganization({
      organizationId: assignment.organizationId,
    })
  ).filter((member) => member.roles.includes("learner"));
  const activeLearners = new Set(members.map((member) => member.userId));
  const targeted = new Set<string>();
  if (assignment.cohortIds.length) {
    const byCohort = await deps.cohortMemberships.listUsersByCohort({
      organizationId: assignment.organizationId,
      cohortIds: assignment.cohortIds,
    });
    for (const cohortId of assignment.cohortIds) {
      for (const userId of byCohort[cohortId] ?? []) {
        if (activeLearners.has(userId)) targeted.add(userId);
      }
    }
  }
  for (const userId of assignment.learnerUserIds) {
    if (activeLearners.has(userId)) targeted.add(userId);
  }
  return Object.freeze([...targeted].sort());
}

export async function provisionAssignmentParticipation(
  input: Readonly<{
    assignment: OrganizationAssignment;
    actorUserId: string;
    now?: Date;
  }>,
  deps: ParticipationDependencies,
): Promise<ParticipationSummary> {
  const at = input.now ?? new Date();
  const { assignment } = input;
  if (assignment.status !== "published") return emptySummary("not_published");
  if (assignment.dueAt && at.getTime() > assignment.dueAt.getTime()) {
    return emptySummary("deadline_passed");
  }
  const targets = await listTargetedLearnerUserIds(assignment, deps);
  let created = 0;
  let existing = 0;
  let failed = 0;
  for (const learnerUserId of targets) {
    try {
      const outcome =
        assignment.resource.module === "curriculum"
          ? await deps.curricula.ensureInstitutionalEnrolment({
              learnerUserId,
              curriculumId: assignment.resource.resourceId,
              curriculumVersion: Number(assignment.resource.versionId),
              organizationId: assignment.organizationId,
              assignmentId: assignment.id,
              at,
            })
          : await deps.examinations.ensureParticipation({
              learnerUserId,
              organizationId: assignment.organizationId,
              assignmentId: assignment.id,
              examinationId: assignment.resource.resourceId,
              examinationVersionId: assignment.resource.versionId,
              availableFrom: assignment.availableFrom,
              dueAt: assignment.dueAt,
              at,
              actorUserId: input.actorUserId,
            });
      if (outcome === "created") created += 1;
      else existing += 1;
    } catch {
      failed += 1;
    }
  }
  return Object.freeze({
    created,
    existing,
    failed,
    revoked: 0,
    skipped: null,
  });
}

/**
 * Revokes participation for learners that are no longer covered by a valid
 * targeting relationship (removed cohorts, removed members, or cancellation).
 */
export async function reconcileAssignmentParticipation(
  input: Readonly<{
    assignment: OrganizationAssignment;
    actorUserId: string | null;
    at: Date;
    reason: string;
  }>,
  deps: ParticipationDependencies,
): Promise<ParticipationSummary> {
  const { assignment } = input;
  const targeted = new Set(
    assignment.status === "published"
      ? await listTargetedLearnerUserIds(assignment, deps)
      : [],
  );
  const provisioned = new Set<string>();
  if (assignment.resource.module === "curriculum") {
    for (const learnerUserId of await deps.curricula.listProvisionedLearners({
      organizationId: assignment.organizationId,
      assignmentId: assignment.id,
    })) {
      provisioned.add(learnerUserId);
    }
  } else {
    for (const learnerUserId of await deps.examinations.listParticipatingLearners(
      {
        organizationId: assignment.organizationId,
        assignmentId: assignment.id,
      },
    )) {
      provisioned.add(learnerUserId);
    }
  }
  let revoked = 0;
  for (const learnerUserId of provisioned) {
    if (targeted.has(learnerUserId)) continue;
    try {
      const didRevoke =
        assignment.resource.module === "curriculum"
          ? await deps.curricula.revokeAssignmentAccess({
              learnerUserId,
              organizationId: assignment.organizationId,
              assignmentId: assignment.id,
              curriculumId: assignment.resource.resourceId,
              curriculumVersion: Number(assignment.resource.versionId),
              at: input.at,
              reason: input.reason,
            })
          : await deps.examinations.revokeParticipation({
              learnerUserId,
              organizationId: assignment.organizationId,
              assignmentId: assignment.id,
              examinationId: assignment.resource.resourceId,
              examinationVersionId: assignment.resource.versionId,
              at: input.at,
              reason: input.reason,
              actorUserId: input.actorUserId,
            });
      if (didRevoke) revoked += 1;
    } catch {
      // Reconciliation is retried by the next provisioning or revocation pass.
    }
  }
  return Object.freeze({
    created: 0,
    existing: 0,
    failed: 0,
    revoked,
    skipped: null,
  });
}

/**
 * Re-evaluates every published assignment of an organization for one learner.
 * Used after membership removal or cohort membership changes.
 */
export async function reconcileLearnerParticipation(
  input: Readonly<{
    organizationId: string;
    learnerUserId: string;
    actorUserId: string | null;
    at: Date;
    reason: string;
  }>,
  deps: ParticipationDependencies,
): Promise<ParticipationSummary> {
  const assignments = await deps.assignments.listForTenant({
    organizationId: input.organizationId,
  });
  let created = 0;
  let existing = 0;
  let failed = 0;
  let revoked = 0;
  const cohortIdsForLearner = await deps.cohortMemberships.listCohortsForUser({
    organizationId: input.organizationId,
    userId: input.learnerUserId,
  });
  const membership = await deps.memberships.findActiveInOrganization({
    organizationId: input.organizationId,
    userId: input.learnerUserId,
  });
  for (const assignment of assignments) {
    if (assignment.status === "draft") continue;
    const targeted =
      assignment.status === "published" &&
      !!membership &&
      membership.roles.includes("learner") &&
      assignmentTargetsLearner(
        assignment,
        input.learnerUserId,
        cohortIdsForLearner,
      );
    if (targeted) {
      if (assignment.dueAt && input.at.getTime() > assignment.dueAt.getTime()) {
        continue;
      }
      try {
        const outcome =
          assignment.resource.module === "curriculum"
            ? await deps.curricula.ensureInstitutionalEnrolment({
                learnerUserId: input.learnerUserId,
                curriculumId: assignment.resource.resourceId,
                curriculumVersion: Number(assignment.resource.versionId),
                organizationId: assignment.organizationId,
                assignmentId: assignment.id,
                at: input.at,
              })
            : await deps.examinations.ensureParticipation({
                learnerUserId: input.learnerUserId,
                organizationId: assignment.organizationId,
                assignmentId: assignment.id,
                examinationId: assignment.resource.resourceId,
                examinationVersionId: assignment.resource.versionId,
                availableFrom: assignment.availableFrom,
                dueAt: assignment.dueAt,
                at: input.at,
                actorUserId: input.actorUserId ?? "system",
              });
        if (outcome === "created") created += 1;
        else existing += 1;
      } catch {
        failed += 1;
      }
      continue;
    }
    try {
      const didRevoke =
        assignment.resource.module === "curriculum"
          ? await deps.curricula.revokeAssignmentAccess({
              learnerUserId: input.learnerUserId,
              organizationId: assignment.organizationId,
              assignmentId: assignment.id,
              curriculumId: assignment.resource.resourceId,
              curriculumVersion: Number(assignment.resource.versionId),
              at: input.at,
              reason: input.reason,
            })
          : await deps.examinations.revokeParticipation({
              learnerUserId: input.learnerUserId,
              organizationId: assignment.organizationId,
              assignmentId: assignment.id,
              examinationId: assignment.resource.resourceId,
              examinationVersionId: assignment.resource.versionId,
              at: input.at,
              reason: input.reason,
              actorUserId: input.actorUserId,
            });
      if (didRevoke) revoked += 1;
    } catch {
      failed += 1;
    }
  }
  return Object.freeze({
    created,
    existing,
    failed,
    revoked,
    skipped: null,
  });
}

export async function resolveAssignmentAccess(
  input: Readonly<{
    organizationId: string;
    assignmentId: string;
    learnerUserId: string;
    at: Date;
    startedBeforeDeadline: boolean;
  }>,
  deps: Pick<
    ParticipationDependencies,
    "assignments" | "memberships" | "cohortMemberships"
  >,
): Promise<
  Readonly<{
    assignment: OrganizationAssignment | null;
    access: AssignmentAccessDecision;
  }>
> {
  const assignment = await deps.assignments.findByIdForTenant({
    organizationId: input.organizationId,
    assignmentId: input.assignmentId,
  });
  if (!assignment) {
    return Object.freeze({
      assignment: null,
      access: Object.freeze({ allowed: false, reason: "not_published" }),
    });
  }
  const membership = await deps.memberships.findActiveInOrganization({
    organizationId: input.organizationId,
    userId: input.learnerUserId,
  });
  if (!membership) {
    return Object.freeze({
      assignment,
      access: Object.freeze({ allowed: false, reason: "not_member" }),
    });
  }
  const cohortIdsForLearner = await deps.cohortMemberships.listCohortsForUser({
    organizationId: input.organizationId,
    userId: input.learnerUserId,
  });
  const access = evaluateAssignmentAccess({
    assignment,
    learnerUserId: input.learnerUserId,
    cohortIdsForLearner,
    at: input.at,
    startedBeforeDeadline: input.startedBeforeDeadline,
  });
  return Object.freeze({ assignment, access });
}
