import type { OrganizationRole } from "@/server/modules/organizations";
import {
  assertReportViewAccess,
  ReportAccessDeniedError,
} from "../../domain/report-access/report-access-classification";
import { getReportDefinition } from "../../domain/report-definition/report-definition";
import type { InstitutionReportSource } from "../../ports/institution-report-source";

export type InstitutionLearnerReportResult =
  | Readonly<{
      status: "ok";
      definition: ReturnType<typeof getReportDefinition>;
      generatedAt: Date;
      organizationId: string;
      scope: Readonly<{ cohortId: string | null; learnerId: string | null }>;
      learners: readonly Readonly<{
        learnerUserId: string;
        name: string;
        enrolments: readonly Readonly<{
          enrolmentId: string;
          assignmentId: string | null;
          assignmentTitle: string | null;
          curriculumTitle: string | null;
          curriculumVersion: number;
          status: "active" | "completed" | "withdrawn";
          pastDue: boolean;
          dueAt: Date | null;
          requiredCount: number;
          completedCount: number;
          completedAt: Date | null;
        }>[];
        attempts: readonly Readonly<{
          attemptId: string;
          assignmentId: string | null;
          assignmentTitle: string | null;
          examinationTitle: string;
          examinationVersion: string;
          status: "active" | "submitted" | "expired" | "frozen";
          startedAt: Date;
          submittedAt: Date | null;
          evaluationStatus: "pending" | "released" | "returned" | null;
          correctItems: number | null;
          evaluatedItems: number | null;
        }>[];
      }>[];
    }>
  | Readonly<{ status: "unavailable" }>
  | Readonly<{ status: "denied" }>;

export async function getInstitutionLearnerReport(
  input: Readonly<{
    organizationId: string;
    actorRoles: readonly OrganizationRole[];
    cohortId?: string | null;
    learnerId?: string | null;
    at?: Date;
  }>,
  dependencies: Readonly<{
    source: InstitutionReportSource;
    now?: () => Date;
  }>,
): Promise<InstitutionLearnerReportResult> {
  try {
    assertReportViewAccess(input.actorRoles);
  } catch (error) {
    if (error instanceof ReportAccessDeniedError) {
      return { status: "denied" };
    }
    throw error;
  }
  const at = input.at ?? dependencies.now?.() ?? new Date();
  const [members, enrolments, attempts] = await Promise.all([
    dependencies.source.listAcceptedLearnerMemberIds(input.organizationId),
    dependencies.source.listInstitutionalEnrolments(input.organizationId),
    dependencies.source.listInstitutionalAttempts(input.organizationId),
  ]);
  let allowed = new Set(members);
  if (input.cohortId) {
    const cohortLearners = await dependencies.source.getCohortLearnerIds({
      organizationId: input.organizationId,
      cohortId: input.cohortId,
    });
    if (!cohortLearners) return { status: "unavailable" };
    const cohortSet = new Set(cohortLearners);
    allowed = new Set([...allowed].filter((userId) => cohortSet.has(userId)));
  }
  if (input.learnerId) {
    if (!allowed.has(input.learnerId)) return { status: "unavailable" };
    allowed = new Set([input.learnerId]);
  }
  const learnerIds = [...allowed].sort();
  const names = await dependencies.source.getLearnerDirectoryNames({
    organizationId: input.organizationId,
    learnerUserIds: learnerIds,
  });
  const enrolmentsByLearner = new Map<string, (typeof enrolments)[number][]>();
  for (const row of enrolments) {
    if (!allowed.has(row.learnerUserId)) continue;
    if (row.assignmentId === null) continue;
    const list = enrolmentsByLearner.get(row.learnerUserId) ?? [];
    list.push(row);
    enrolmentsByLearner.set(row.learnerUserId, list);
  }
  const attemptsByLearner = new Map<string, (typeof attempts)[number][]>();
  for (const row of attempts) {
    if (!allowed.has(row.learnerUserId)) continue;
    const list = attemptsByLearner.get(row.learnerUserId) ?? [];
    list.push(row);
    attemptsByLearner.set(row.learnerUserId, list);
  }
  return Object.freeze({
    status: "ok",
    definition: getReportDefinition("institution_learner"),
    generatedAt: at,
    organizationId: input.organizationId,
    scope: Object.freeze({
      cohortId: input.cohortId ?? null,
      learnerId: input.learnerId ?? null,
    }),
    learners: Object.freeze(
      learnerIds.map((learnerUserId) =>
        Object.freeze({
          learnerUserId,
          name: names[learnerUserId] ?? `Learner ${learnerUserId.slice(-6)}`,
          enrolments: Object.freeze(
            (enrolmentsByLearner.get(learnerUserId) ?? []).map((row) =>
              Object.freeze({
                enrolmentId: row.enrolmentId,
                assignmentId: row.assignmentId,
                assignmentTitle: row.assignmentTitle,
                curriculumTitle: row.curriculumTitle,
                curriculumVersion: row.curriculumVersion,
                status: row.status,
                pastDue:
                  row.status === "active" &&
                  row.dueAt !== null &&
                  at.getTime() > row.dueAt.getTime(),
                dueAt: row.dueAt,
                requiredCount: row.requiredCount,
                completedCount: row.completedCount,
                completedAt: row.completedAt,
              }),
            ),
          ),
          attempts: Object.freeze(
            (attemptsByLearner.get(learnerUserId) ?? []).map((row) =>
              Object.freeze({
                attemptId: row.attemptId,
                assignmentId: row.assignmentId,
                assignmentTitle: row.assignmentTitle,
                examinationTitle: row.examinationTitle,
                examinationVersion: row.examinationVersion,
                status: row.status,
                startedAt: row.startedAt,
                submittedAt: row.submittedAt,
                evaluationStatus: row.evaluation?.status ?? null,
                correctItems:
                  row.evaluation?.status === "released"
                    ? row.evaluation.correctItems
                    : null,
                evaluatedItems:
                  row.evaluation?.status === "released"
                    ? row.evaluation.evaluatedItems
                    : null,
              }),
            ),
          ),
        }),
      ),
    ),
  });
}
