import "server-only";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import { EvaluationMongoRepository } from "@/server/modules/evaluation";
import {
  countExaminationAttempts,
  listAttemptsForLearner,
  listInstitutionAttempts,
} from "@/server/modules/examinations";
import { countOrganizationAggregates } from "@/server/modules/organizations/infrastructure/persistence/mongodb/metrics";
import { ProgressEvidenceMongoRepository } from "@/server/modules/progress-competencies";
import {
  exportAggregatedReport,
  getCohortReport,
  getGoalLearnerReport,
  getInstitutionLearnerReport,
  getLearnerProgressReport,
  getPlatformMetrics,
  type InstitutionReportSource,
  type LearnerReportSource,
  type PlatformAnalyticsAccess,
  type PlatformMetricsSource,
} from "@/server/modules/reporting";
import { getCredentialsRuntime } from "./credentials";
import { getLearnerProfileGoalsRuntime } from "./learner-profile-goals";
import { getLearningDeliveryRuntime } from "./learning-delivery";
import { getOrganizationsRuntime } from "./organizations";

export async function getReportingRuntime() {
  const database = await getDatabase();
  const [learning, organizations, credentials, profiles] = await Promise.all([
    getLearningDeliveryRuntime(),
    getOrganizationsRuntime(),
    getCredentialsRuntime(),
    getLearnerProfileGoalsRuntime(),
  ]);
  const evaluations = new EvaluationMongoRepository(database);
  const evidence = new ProgressEvidenceMongoRepository(database);

  async function organizationName(organizationId: string) {
    const organization = await organizations.organizations.findByIdForTenant({
      organizationId,
    });
    return organization?.name ?? null;
  }

  async function assignmentLookup(organizationId: string) {
    const assignments = await organizations.assignments.listForTenant({
      organizationId,
    });
    const map = new Map(assignments.map((entry) => [entry.id, entry]));
    const resourceTitles = new Map(
      (
        await organizations.resources.listAssignableResources({
          organizationId,
        })
      ).map((option) => [
        `${option.module}:${option.resourceId}:${option.versionId}`,
        option.title,
      ]),
    );
    return { assignments, map, resourceTitles };
  }

  const learnerSource: LearnerReportSource = {
    async listEnrolments(learnerUserId) {
      const enrolments = await learning.listLearnerEnrolments(learnerUserId);
      return Promise.all(
        enrolments.map(async (enrolment) => {
          const progress = await learning.describeEnrolmentProgress({
            learnerUserId,
            enrolment,
          });
          let organizationNameValue: string | null = null;
          let assignmentTitle: string | null = null;
          let dueAt: Date | null = null;
          if (enrolment.context.kind === "institutional") {
            organizationNameValue = await organizationName(
              enrolment.context.organizationId,
            );
            if (enrolment.context.assignmentId) {
              const assignment =
                await organizations.assignments.findByIdForTenant({
                  organizationId: enrolment.context.organizationId,
                  assignmentId: enrolment.context.assignmentId,
                });
              assignmentTitle = assignment?.title || null;
              dueAt = assignment?.dueAt ?? null;
            }
          }
          return {
            enrolmentId: enrolment.id,
            curriculumId: enrolment.curriculumId,
            curriculumVersion: enrolment.curriculumVersion,
            curriculumTitle: progress.curriculumTitle,
            context:
              enrolment.context.kind === "institutional"
                ? ("institution" as const)
                : ("personal" as const),
            organizationId:
              enrolment.context.kind === "institutional"
                ? enrolment.context.organizationId
                : null,
            organizationName: organizationNameValue,
            assignmentId:
              enrolment.context.kind === "institutional"
                ? enrolment.context.assignmentId
                : null,
            assignmentTitle,
            dueAt,
            status: enrolment.status,
            enrolledAt: enrolment.enrolledAt,
            completedAt: enrolment.completedAt,
            requiredCount: progress.requiredCount,
            completedCount: progress.completedCount,
          };
        }),
      );
    },
    async listAttempts(learnerUserId) {
      const attempts = await listAttemptsForLearner(database, learnerUserId);
      return Promise.all(
        attempts.map(async (attempt) => {
          const institutional = attempt.context.startsWith("institution:");
          const result = await evaluations.getForLearner(
            learnerUserId,
            attempt.id,
          );
          return {
            attemptId: attempt.id,
            examinationId: attempt.examId,
            examinationTitle: attempt.title,
            examinationVersion: attempt.version,
            context: institutional
              ? ("institution" as const)
              : ("personal" as const),
            organizationName: institutional
              ? await organizationName(
                  attempt.context.slice("institution:".length),
                )
              : null,
            assignmentId: attempt.assignmentId ?? null,
            status: attempt.status,
            startedAt: new Date(attempt.started),
            submittedAt: attempt.submitted ? new Date(attempt.submitted) : null,
            evaluation: result
              ? {
                  status: result.status,
                  correctItems:
                    result.status === "released" ? result.correctItems : null,
                  evaluatedItems:
                    result.status === "released" ? result.evaluatedItems : null,
                }
              : null,
          };
        }),
      );
    },
    async listCompletionRecords(learnerUserId) {
      const records =
        await credentials.credentials.listForLearner(learnerUserId);
      return records.map((record) => ({
        credentialId: record.id,
        displayTitle: record.displayTitle,
        status: record.status,
        issuedAt: record.issuedAt,
      }));
    },
    async listGoals(learnerUserId) {
      const goals = await profiles.goals.listForLearner({ learnerUserId });
      return goals.map((goal) => ({ id: goal.id, title: goal.title }));
    },
    async getGoalScope({ learnerUserId, goalId }) {
      const goal = await profiles.goals.findByIdForLearner({
        goalId,
        learnerUserId,
      });
      if (!goal) return null;
      const associations = (
        await profiles.goalAssociations.listForGoal({
          goalId,
          learnerUserId,
        })
      ).filter((association) => association.revokedAt === null);
      const linkedEnrolmentIds = new Set(
        associations
          .filter((association) => association.resourceType === "enrolment")
          .map((association) => association.resourceId),
      );
      const enrolments = await learning.listLearnerEnrolments(learnerUserId);
      for (const enrolment of enrolments) {
        if (enrolment.learningGoalId === goalId) {
          linkedEnrolmentIds.add(enrolment.id);
        }
      }
      const goalEvidence = [];
      for (const association of associations.filter(
        (entry) => entry.resourceType === "progress_evidence",
      )) {
        const record = await evidence.findByIdForLearner({
          evidenceId: association.resourceId,
          learnerUserId,
        });
        if (record) {
          goalEvidence.push({
            id: record.id,
            label: record.activityType.replaceAll("_", " "),
            evidenceType: record.classification,
            occurredAt: record.occurredAt,
          });
        }
      }
      return {
        goal: { id: goal.id, title: goal.title },
        linkedEnrolmentIds: [...linkedEnrolmentIds],
        evidence: goalEvidence,
      };
    },
  };

  const institutionSource: InstitutionReportSource = {
    async listAssignments(organizationId) {
      const { assignments, resourceTitles } =
        await assignmentLookup(organizationId);
      return assignments.map((assignment) => ({
        id: assignment.id,
        title: assignment.title,
        resourceModule: assignment.resource.module,
        resourceId: assignment.resource.resourceId,
        versionId: assignment.resource.versionId,
        resourceTitle:
          resourceTitles.get(
            `${assignment.resource.module}:${assignment.resource.resourceId}:${assignment.resource.versionId}`,
          ) ?? null,
        status: assignment.status,
        availableFrom: assignment.availableFrom,
        dueAt: assignment.dueAt,
        attemptLimit: assignment.attemptLimit,
        cohortIds: assignment.cohortIds,
        learnerUserIds: assignment.learnerUserIds,
      }));
    },
    async listAcceptedLearnerMemberIds(organizationId) {
      const members = await organizations.memberships.listForOrganization({
        organizationId,
      });
      return members
        .filter((member) => member.roles.includes("learner"))
        .map((member) => member.userId);
    },
    async getCohortLearnerIds({ organizationId, cohortId }) {
      const cohort = await organizations.cohorts.findByIdForTenant({
        organizationId,
        cohortId,
      });
      if (!cohort) return null;
      const accepted = new Set(
        (
          await organizations.memberships.listForOrganization({
            organizationId,
          })
        )
          .filter((member) => member.roles.includes("learner"))
          .map((member) => member.userId),
      );
      const learners = await organizations.cohortMemberships.listUsers({
        organizationId,
        cohortId,
      });
      return learners.filter((userId) => accepted.has(userId));
    },
    async listCohortSummaries(organizationId) {
      return (await organizations.cohorts.listForTenant({ organizationId }))
        .filter((cohort) => cohort.status === "active")
        .map((cohort) => ({ id: cohort.id, name: cohort.name }));
    },
    async getCohortName({ organizationId, cohortId }) {
      const cohort = await organizations.cohorts.findByIdForTenant({
        organizationId,
        cohortId,
      });
      return cohort ? cohort.name : null;
    },
    async listInstitutionalEnrolments(organizationId) {
      const [enrolments, assignmentData] = await Promise.all([
        learning.listOrganizationInstitutionalEnrolments(organizationId),
        assignmentLookup(organizationId),
      ]);
      return Promise.all(
        enrolments.map(async (enrolment) => {
          const progress = await learning.describeEnrolmentProgress({
            learnerUserId: enrolment.learnerUserId,
            enrolment,
          });
          const assignmentId =
            enrolment.context.kind === "institutional"
              ? enrolment.context.assignmentId
              : null;
          const assignment = assignmentId
            ? assignmentData.map.get(assignmentId)
            : undefined;
          return {
            enrolmentId: enrolment.id,
            learnerUserId: enrolment.learnerUserId,
            assignmentId,
            assignmentTitle: assignment?.title || null,
            curriculumId: enrolment.curriculumId,
            curriculumVersion: enrolment.curriculumVersion,
            curriculumTitle: progress.curriculumTitle,
            status: enrolment.status,
            enrolledAt: enrolment.enrolledAt,
            completedAt: enrolment.completedAt,
            dueAt: assignment?.dueAt ?? null,
            requiredCount: progress.requiredCount,
            completedCount: progress.completedCount,
          };
        }),
      );
    },
    async listInstitutionalAttempts(organizationId) {
      const [attempts, assignmentData] = await Promise.all([
        listInstitutionAttempts(database, organizationId),
        assignmentLookup(organizationId),
      ]);
      return Promise.all(
        attempts.map(async (attempt) => {
          const result = await evaluations.getForLearner(
            attempt.learner,
            attempt.id,
          );
          const assignmentId = attempt.assignmentId ?? null;
          return {
            attemptId: attempt.id,
            learnerUserId: attempt.learner,
            assignmentId,
            assignmentTitle: assignmentId
              ? (assignmentData.map.get(assignmentId)?.title ?? null)
              : null,
            examinationId: attempt.examId,
            examinationVersion: attempt.version,
            examinationTitle: attempt.title,
            status: attempt.status,
            startedAt: new Date(attempt.started),
            submittedAt: attempt.submitted ? new Date(attempt.submitted) : null,
            evaluation: result
              ? {
                  status: result.status,
                  correctItems:
                    result.status === "released" ? result.correctItems : null,
                  evaluatedItems:
                    result.status === "released" ? result.evaluatedItems : null,
                }
              : null,
          };
        }),
      );
    },
    async getLearnerDirectoryNames() {
      // No organization-visible name directory exists in Release 1; reports use
      // neutral, non-identifying learner references.
      return {};
    },
  };

  const platformSource: PlatformMetricsSource = {
    async getPlatformMetrics() {
      const [organizationCounts, institutional, attempts, issues] =
        await Promise.all([
          countOrganizationAggregates(database),
          learning.countInstitutionalEnrolments(),
          countExaminationAttempts(database),
          credentials.credentials.countIssued(),
        ]);
      return Object.freeze({
        organizations: organizationCounts.organizations,
        acceptedMemberships: organizationCounts.acceptedMemberships,
        cohorts: organizationCounts.cohorts,
        assignments: organizationCounts.assignments,
        institutionalEnrolments: institutional.total,
        institutionalCompletions: institutional.completed,
        examinationAttempts: attempts,
        vocaclinCredentialsIssued: issues,
      });
    },
  };

  const platformAccess: PlatformAnalyticsAccess = {
    async authorize() {
      return Object.freeze({
        allowed: false,
        reason:
          "Platform staff analytics access is not authorized in this release.",
      });
    },
  };

  return {
    sources: {
      learner: learnerSource,
      institution: institutionSource,
      platform: platformSource,
    },
    getLearnerProgressReport: (learnerUserId: string) =>
      getLearnerProgressReport({ learnerUserId }, { source: learnerSource }),
    getGoalReport: (input: { learnerUserId: string; goalId: string }) =>
      getGoalLearnerReport(input, { source: learnerSource }),
    listGoals: (learnerUserId: string) =>
      learnerSource.listGoals(learnerUserId),
    getInstitutionLearnerReport: (input: {
      organizationId: string;
      actorRoles: Parameters<
        typeof getInstitutionLearnerReport
      >[0]["actorRoles"];
      cohortId?: string | null;
      learnerId?: string | null;
    }) => getInstitutionLearnerReport(input, { source: institutionSource }),
    listCohorts: (organizationId: string) =>
      institutionSource.listCohortSummaries(organizationId),
    listAcceptedLearners: (organizationId: string) =>
      institutionSource.listAcceptedLearnerMemberIds(organizationId),
    listAssignments: (organizationId: string) =>
      institutionSource.listAssignments(organizationId),
    getCohortReport: (input: {
      organizationId: string;
      actorRoles: Parameters<typeof getCohortReport>[0]["actorRoles"];
      cohortId: string;
    }) => getCohortReport(input, { source: institutionSource }),
    getPlatformMetrics: (actorUserId: string) =>
      getPlatformMetrics(
        { actorUserId },
        { source: platformSource, access: platformAccess },
      ),
    exportAggregatedReport: (
      input: Parameters<typeof exportAggregatedReport>[0],
    ) =>
      exportAggregatedReport(input, {
        audit: {
          async record(entry) {
            await appendAuditRecord(
              {
                actorId: entry.actorUserId,
                actorKind: "user",
                action: `report.${entry.operation}.attempted`,
                resourceType: `report:${entry.reportKind}`,
                resourceId: `${entry.organizationId}:${entry.operation}`,
                outcome: entry.allowed ? "success" : "denied",
                reason: `Report ${entry.operation} attempted for ${entry.reportKind}; allowed=${entry.allowed}`,
              },
              {
                repository: new AuditRecordMongoRepository(
                  database,
                  new Sha256AuditIntegrityVerifier(),
                ),
              },
            );
          },
        },
      }),
  } as const;
}

export type ReportingRuntime = Awaited<ReturnType<typeof getReportingRuntime>>;
