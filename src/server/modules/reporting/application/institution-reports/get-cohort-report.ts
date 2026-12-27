import type { OrganizationRole } from "@/server/modules/organizations";
import {
  assertReportViewAccess,
  ReportAccessDeniedError,
} from "../../domain/report-access/report-access-classification";
import {
  formatCountRatio,
  type ReportMetricId,
} from "../../domain/report-definition/metric-definition";
import { getReportDefinition } from "../../domain/report-definition/report-definition";
import type { InstitutionReportSource } from "../../ports/institution-report-source";

export type CohortReportResult =
  | Readonly<{
      status: "ok";
      definition: ReturnType<typeof getReportDefinition>;
      generatedAt: Date;
      organizationId: string;
      cohort: Readonly<{
        id: string;
        name: string;
        acceptedMembers: number;
        assignedLearners: number;
        enrolledLearners: number;
        completedEnrolments: number;
        inProgressEnrolments: number;
        pastDueEnrolments: number;
        submittedAttempts: number;
        deadlineSubmittedAttempts: number;
        frozenAttempts: number;
        pendingEvaluations: number;
        releasedEvaluations: number;
      }>;
      ratios: Readonly<Partial<Record<ReportMetricId, string>>>;
      assignments: readonly Readonly<{
        id: string;
        title: string;
        resourceModule: "curriculum" | "examinations";
        resourceTitle: string | null;
        versionId: string;
        status: "draft" | "published" | "cancelled";
        dueAt: Date | null;
        targetedLearners: number;
      }>[];
    }>
  | Readonly<{ status: "unavailable" }>
  | Readonly<{ status: "denied" }>;

export async function getCohortReport(
  input: Readonly<{
    organizationId: string;
    actorRoles: readonly OrganizationRole[];
    cohortId: string;
    at?: Date;
  }>,
  dependencies: Readonly<{
    source: InstitutionReportSource;
    now?: () => Date;
  }>,
): Promise<CohortReportResult> {
  try {
    assertReportViewAccess(input.actorRoles);
  } catch (error) {
    if (error instanceof ReportAccessDeniedError) return { status: "denied" };
    throw error;
  }
  const at = input.at ?? dependencies.now?.() ?? new Date();
  const [cohortName, cohortLearners, assignments, enrolments, attempts] =
    await Promise.all([
      dependencies.source.getCohortName({
        organizationId: input.organizationId,
        cohortId: input.cohortId,
      }),
      dependencies.source.getCohortLearnerIds({
        organizationId: input.organizationId,
        cohortId: input.cohortId,
      }),
      dependencies.source.listAssignments(input.organizationId),
      dependencies.source.listInstitutionalEnrolments(input.organizationId),
      dependencies.source.listInstitutionalAttempts(input.organizationId),
    ]);
  if (cohortName === null || cohortLearners === null) {
    return { status: "unavailable" };
  }
  const cohortMemberSet = new Set(cohortLearners);
  const cohortAssignments = assignments.filter((assignment) =>
    assignment.cohortIds.includes(input.cohortId),
  );
  const publishedTargeting = cohortAssignments.filter(
    (assignment) => assignment.status === "published",
  );
  const targetedByAssignment = (assignment: (typeof assignments)[number]) =>
    new Set(
      cohortLearners.filter(
        (userId) =>
          assignment.cohortIds.includes(input.cohortId) ||
          assignment.learnerUserIds.includes(userId),
      ),
    );
  const assignedLearners = new Set<string>();
  for (const assignment of publishedTargeting) {
    for (const userId of targetedByAssignment(assignment)) {
      assignedLearners.add(userId);
    }
  }
  const publishedIds = new Set(
    publishedTargeting.map((assignment) => assignment.id),
  );
  const publishedModules = new Map(
    publishedTargeting.map((assignment) => [
      assignment.id,
      assignment.resourceModule,
    ]),
  );
  const cohortEnrolments = enrolments.filter(
    (row) =>
      row.assignmentId !== null &&
      publishedIds.has(row.assignmentId) &&
      publishedModules.get(row.assignmentId) === "curriculum" &&
      cohortMemberSet.has(row.learnerUserId),
  );
  const cohortAttempts = attempts.filter(
    (row) =>
      row.assignmentId !== null &&
      publishedIds.has(row.assignmentId) &&
      publishedModules.get(row.assignmentId) === "examinations" &&
      cohortMemberSet.has(row.learnerUserId),
  );
  const completedEnrolments = cohortEnrolments.filter(
    (row) => row.status === "completed",
  ).length;
  const pastDueEnrolments = cohortEnrolments.filter(
    (row) =>
      row.status === "active" &&
      row.dueAt !== null &&
      at.getTime() > row.dueAt.getTime(),
  ).length;
  const inProgressEnrolments = cohortEnrolments.filter(
    (row) =>
      row.status === "active" &&
      (row.dueAt === null || at.getTime() <= row.dueAt.getTime()),
  ).length;
  const deadlineSubmittedAttempts = cohortAttempts.filter(
    (row) => row.status === "expired",
  ).length;
  const submittedAttempts = cohortAttempts.filter(
    (row) => row.status === "submitted" || row.status === "expired",
  ).length;
  const frozenAttempts = cohortAttempts.filter(
    (row) => row.status === "frozen",
  ).length;
  const pendingEvaluations = cohortAttempts.filter(
    (row) => row.evaluation?.status === "pending",
  ).length;
  const releasedEvaluations = cohortAttempts.filter(
    (row) => row.evaluation?.status === "released",
  ).length;
  const enrolledLearners = new Set(
    cohortEnrolments.map((row) => row.learnerUserId),
  ).size;
  const cohort = Object.freeze({
    id: input.cohortId,
    name: cohortName,
    acceptedMembers: cohortLearners.length,
    assignedLearners: assignedLearners.size,
    enrolledLearners,
    completedEnrolments,
    inProgressEnrolments,
    pastDueEnrolments,
    submittedAttempts,
    deadlineSubmittedAttempts,
    frozenAttempts,
    pendingEvaluations,
    releasedEvaluations,
  });
  return Object.freeze({
    status: "ok",
    definition: getReportDefinition("cohort"),
    generatedAt: at,
    organizationId: input.organizationId,
    cohort,
    ratios: Object.freeze({
      "institution.assigned_learners": formatCountRatio(
        cohort.assignedLearners,
        cohort.acceptedMembers,
      ),
      "institution.enrolled_learners": formatCountRatio(
        cohort.enrolledLearners,
        cohort.acceptedMembers,
      ),
      "institution.completed_enrolments": formatCountRatio(
        cohort.completedEnrolments,
        cohortEnrolments.length,
      ),
      "institution.submitted_attempts": formatCountRatio(
        submittedAttempts,
        cohortAttempts.length,
      ),
    }),
    assignments: Object.freeze(
      [...cohortAssignments]
        .sort((first, second) => first.title.localeCompare(second.title))
        .map((assignment) =>
          Object.freeze({
            id: assignment.id,
            title: assignment.title,
            resourceModule: assignment.resourceModule,
            resourceTitle: assignment.resourceTitle,
            versionId: assignment.versionId,
            status: assignment.status,
            dueAt: assignment.dueAt,
            targetedLearners: targetedByAssignment(assignment).size,
          }),
        ),
    ),
  });
}
