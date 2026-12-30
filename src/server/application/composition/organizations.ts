import { queueInstitution } from "@/server/modules/organizations/infrastructure/persistence/mongodb/participation-recovery";
import "server-only";

import { ObjectId } from "mongodb";
import { getCurriculumRuntime } from "@/server/application/composition/curriculum";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import {
  getPublishedCurriculumVersion,
  listPublishedCurricula,
} from "@/server/modules/curriculum";
import { examStore as examinationStore } from "@/server/modules/examinations";
import {
  hasRecordedContentRights,
  isContentVersionPublished,
} from "@/server/modules/governance";
import {
  type AssignableResourceReader,
  type AssignmentAuditRecorder,
  type AssignmentCurriculumProvisioner,
  type AssignmentExaminationProvisioner,
  cancelAssignmentCommand,
  changeMemberRolesCommand,
  createDraftAssignmentCommand,
  editPublishedAssignmentCommand,
  type MemberCommandDependencies,
  type ParticipationDependencies,
  publishAssignmentCommand,
  reconcileLearnerParticipation,
  removeMemberCommand,
  resolveAssignmentAccess,
  updateDraftAssignmentCommand,
} from "@/server/modules/organizations";
import {
  AssignmentMongoRepository,
  CohortMembershipMongoRepository,
  CohortMongoRepository,
  InvitationAcceptanceMongoRepository,
  InvitationMongoRepository,
  MembershipMongoRepository,
  OrganizationMongoRepository,
  OrganizationRegistrationMongoRepository,
} from "@/server/modules/organizations/infrastructure/persistence/mongodb";
import { enqueueParticipation } from "@/server/modules/organizations/infrastructure/persistence/mongodb/participation-recovery";
import {
  createInvitationToken,
  digestInvitationToken,
} from "@/server/modules/organizations/infrastructure/security/invitation-token";
import {
  enqueueAssignment,
  enqueueCohortChange,
} from "../notifications/assignment-outbox";
import { hasSponsoredAccess } from "./sponsorship";

export async function getOrganizationsRuntime() {
  const database = await getDatabase();
  const organizations = new OrganizationMongoRepository(database);
  const cohorts = new CohortMongoRepository(database);
  const cohortMemberships = new CohortMembershipMongoRepository(
    database,
    async (session, input) => {
      await enqueueCohortChange(database, session, input);
      if (input.actorUserId)
        await enqueueParticipation(database, session, {
          ...input,
          actorId: input.actorUserId,
          resourceId: input.cohortId,
          action: input.removed
            ? "organization.cohort.member_removed"
            : "organization.cohort.member_added",
        });
    },
  );
  const assignments = new AssignmentMongoRepository(
    database,
    async (assignment, previous, session) => {
      await enqueueAssignment(database, assignment, previous, session);
      if (assignment.status !== "draft")
        await queueInstitution(
          database,
          session,
          assignment.organizationId,
          assignment.createdByUserId,
          assignment.updatedAt,
        );
    },
  );
  const memberships = new MembershipMongoRepository(database);
  const invitations = new InvitationMongoRepository(database);
  const invitationAcceptance = new InvitationAcceptanceMongoRepository(
    database,
  );
  const registration = new OrganizationRegistrationMongoRepository(database);
  const examinationsStore = examinationStore(database);

  const curricula: AssignmentCurriculumProvisioner = {
    async ensureInstitutionalEnrolment(input) {
      if (
        !(await hasSponsoredAccess(
          database,
          input.organizationId,
          input.learnerUserId,
          "learn",
          input.at,
        ))
      )
        return "existing" as const;
      const learning = await (
        await import("./learning-delivery")
      ).getLearningDeliveryRuntime();
      return learning.provisionInstitutionalEnrolment(input);
    },
    async listProvisionedLearners(input) {
      const learning = await (
        await import("./learning-delivery")
      ).getLearningDeliveryRuntime();
      return learning.listAssignmentEnrolmentLearners(input);
    },
    async revokeAssignmentAccess() {
      // Curriculum access is derived on every request from the published
      // assignment, active membership and live cohort targeting, so there is
      // no persisted grant to revoke.
      return false;
    },
  };

  const examinationProvisioner: AssignmentExaminationProvisioner = {
    async ensureParticipation(input) {
      if (
        !(await hasSponsoredAccess(
          database,
          input.organizationId,
          input.learnerUserId,
          "examinations",
          input.at,
        ))
      )
        return "existing" as const;
      const examinations = await (
        await import("./examinations")
      ).getInstitutionExaminationRuntime();
      return examinations.ensureParticipation({
        learner: input.learnerUserId,
        organizationId: input.organizationId,
        assignmentId: input.assignmentId,
        examId: input.examinationId,
        version: input.examinationVersionId,
        startsAt: input.availableFrom ?? input.at,
        issuedBy: input.actorUserId,
        at: input.at,
      });
    },
    async listParticipatingLearners(input) {
      const examinations = await (
        await import("./examinations")
      ).getInstitutionExaminationRuntime();
      return examinations.listParticipatingLearners(input);
    },
    async revokeParticipation(input) {
      const examinations = await (
        await import("./examinations")
      ).getInstitutionExaminationRuntime();
      return examinations.revokeParticipation({
        learner: input.learnerUserId,
        organizationId: input.organizationId,
        assignmentId: input.assignmentId,
        examId: input.examinationId,
        version: input.examinationVersionId,
        at: input.at,
        actor: input.actorUserId,
        reason: input.reason,
      });
    },
  };

  const participation: ParticipationDependencies = {
    assignments,
    memberships,
    cohortMemberships,
    curricula,
    examinations: examinationProvisioner,
  };

  const audit: AssignmentAuditRecorder = {
    async record(input) {
      await appendAuditRecord(
        {
          actorId: input.actorUserId,
          actorKind: "user",
          action: input.action,
          resourceType: input.resourceType,
          resourceId: input.resourceId,
          outcome: input.outcome,
          reason: `org=${input.organizationId}; ${input.reason}`.slice(0, 500),
        },
        {
          repository: new AuditRecordMongoRepository(
            database,
            new Sha256AuditIntegrityVerifier(),
          ),
        },
      );
    },
  };

  const resources: AssignableResourceReader = {
    async listAssignableResources(input) {
      const [curriculumRuntime, governance, institutionExams] =
        await Promise.all([
          getCurriculumRuntime(),
          getGovernanceRuntime(database),
          Promise.resolve(
            examinationsStore.list({
              kind: "institution",
              id: input.organizationId,
            }),
          ),
        ]);
      const publishedCurricula = await listPublishedCurricula({
        repository: curriculumRuntime.curricula,
      });
      const options: Array<{
        module: "curriculum" | "examinations";
        resourceId: string;
        versionId: string;
        owner: "platform" | "organization";
        title: string;
        detail: string | null;
      }> = [];
      for (const curriculum of publishedCurricula) {
        if (
          curriculum.status !== "published" ||
          curriculum.nodes.every((node) => node.content.length === 0)
        ) {
          continue;
        }
        options.push({
          module: "curriculum",
          resourceId: curriculum.id,
          versionId: String(curriculum.version),
          owner: "platform",
          title: curriculum.name,
          detail: `Version ${curriculum.version}`,
        });
      }
      for (const exam of await examinationsStore.platforms()) {
        if (!exam.active) continue;
        const version = await examinationsStore.version(exam.id, exam.active);
        if (!version || !(await platformVersionApproved(governance, version))) {
          continue;
        }
        options.push({
          module: "examinations",
          resourceId: exam.id,
          versionId: exam.active,
          owner: "platform",
          title: version.definition.title,
          detail: "Platform examination",
        });
      }
      for (const exam of await institutionExams) {
        if (!exam.active || exam.retired) continue;
        const version = await examinationsStore.version(exam.id, exam.active);
        if (!version) continue;
        options.push({
          module: "examinations",
          resourceId: exam.id,
          versionId: exam.active,
          owner: "organization",
          title: version.definition.title,
          detail: "Organization examination",
        });
      }
      return Object.freeze(options);
    },
    async resolveAssignableResource(input) {
      const { resource } = input;
      if (resource.module === "curriculum") {
        if (resource.owner !== "platform") {
          return { available: false, title: null };
        }
        const version = Number(resource.versionId);
        if (!Number.isSafeInteger(version) || version < 1) {
          return { available: false, title: null };
        }
        const curriculumRuntime = await getCurriculumRuntime();
        const curriculum = await getPublishedCurriculumVersion(
          { id: resource.resourceId, version },
          { repository: curriculumRuntime.curricula },
        );
        if (
          !curriculum ||
          curriculum.nodes.every((node) => node.content.length === 0) ||
          curriculum.nodes.some((node) =>
            node.content.some((reference) => reference.module !== "learning"),
          )
        ) {
          return { available: false, title: null };
        }
        return { available: true, title: curriculum.name };
      }
      const exam = await examinationsStore.get(resource.resourceId);
      if (!exam || exam.retired || exam.active !== resource.versionId) {
        return { available: false, title: null };
      }
      const version = await examinationsStore.version(
        resource.resourceId,
        resource.versionId,
      );
      if (!version) return { available: false, title: null };
      if (resource.owner === "organization") {
        if (
          resource.ownerId !== input.organizationId ||
          exam.owner.kind !== "institution" ||
          exam.owner.id !== input.organizationId ||
          version.owner.kind !== "institution" ||
          version.owner.id !== input.organizationId
        ) {
          return { available: false, title: null };
        }
        return { available: true, title: version.definition.title };
      }
      if (exam.owner.kind !== "platform" || version.owner.kind !== "platform") {
        return { available: false, title: null };
      }
      const governance = await getGovernanceRuntime(database);
      if (!(await platformVersionApproved(governance, version))) {
        return { available: false, title: null };
      }
      return { available: true, title: version.definition.title };
    },
  };

  const lifecycleDeps = {
    assignments,
    participation,
    resources,
    audit,
    newId: () => new ObjectId().toHexString(),
  };

  const memberDeps: MemberCommandDependencies = {
    transactionalAudit: true,
    memberships,
    participation,
    audit,
  };

  return {
    database,
    organizations,
    cohorts,
    cohortMemberships,
    assignments,
    memberships,
    invitations,
    invitationAcceptance,
    registration,
    createInvitationToken,
    digestInvitationToken,
    newId: () => new ObjectId().toHexString(),
    participation,
    resources,
    audit,
    resolveAssignmentAccess: async (
      input: Parameters<typeof resolveAssignmentAccess>[0],
    ) => {
      const result = await resolveAssignmentAccess(input, participation);
      if (
        result.access.allowed &&
        !(await hasSponsoredAccess(
          database,
          input.organizationId,
          input.learnerUserId,
          "learn",
          input.at,
        ))
      )
        return {
          assignment: result.assignment,
          access: { allowed: false as const, reason: "not_member" as const },
        };
      return result;
    },
    createDraftAssignment: (
      input: Parameters<typeof createDraftAssignmentCommand>[0],
    ) => createDraftAssignmentCommand(input, lifecycleDeps),
    updateDraftAssignment: (
      input: Parameters<typeof updateDraftAssignmentCommand>[0],
    ) => updateDraftAssignmentCommand(input, lifecycleDeps),
    publishAssignment: (
      input: Parameters<typeof publishAssignmentCommand>[0],
    ) => publishAssignmentCommand(input, lifecycleDeps),
    editPublishedAssignment: (
      input: Parameters<typeof editPublishedAssignmentCommand>[0],
    ) => editPublishedAssignmentCommand(input, lifecycleDeps),
    cancelAssignment: (input: Parameters<typeof cancelAssignmentCommand>[0]) =>
      cancelAssignmentCommand(input, lifecycleDeps),
    changeMemberRoles: (
      input: Parameters<typeof changeMemberRolesCommand>[0],
    ) => changeMemberRolesCommand(input, memberDeps),
    removeMember: (input: Parameters<typeof removeMemberCommand>[0]) =>
      removeMemberCommand(input, memberDeps),
    reconcileLearnerParticipation: (input: {
      organizationId: string;
      learnerUserId: string;
      actorUserId: string | null;
      at: Date;
      reason: string;
    }) => reconcileLearnerParticipation(input, participation),
  } as const;
}

type GovernanceRuntime = Awaited<ReturnType<typeof getGovernanceRuntime>>;

async function platformVersionApproved(
  governance: GovernanceRuntime,
  version: { id: string; version: string },
): Promise<boolean> {
  const reference = {
    module: "examinations",
    contentId: version.id,
    versionId: version.version,
  };
  const review = await governance.reviews.findLatestForVersion({
    contentId: version.id,
    version: reference,
  });
  return (
    review?.decision === "approved" &&
    hasRecordedContentRights(
      await governance.rights.listForContentVersion(version.id, reference),
      reference,
    ) &&
    (await isContentVersionPublished(reference, governance))
  );
}
