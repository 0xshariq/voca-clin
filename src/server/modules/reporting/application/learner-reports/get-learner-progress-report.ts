import { getReportDefinition } from "../../domain/report-definition/report-definition";
import type { LearnerReportSource } from "../../ports/learner-report-source";

export async function getLearnerProgressReport(
  input: Readonly<{ learnerUserId: string }>,
  dependencies: Readonly<{
    source: LearnerReportSource;
    now?: () => Date;
  }>,
) {
  const learnerUserId = input.learnerUserId.trim();
  if (!learnerUserId) throw new Error("An authenticated learner is required.");
  const [enrolments, attempts, completionRecords] = await Promise.all([
    dependencies.source.listEnrolments(learnerUserId),
    dependencies.source.listAttempts(learnerUserId),
    dependencies.source.listCompletionRecords(learnerUserId),
  ]);
  return Object.freeze({
    definition: getReportDefinition("learner_progress"),
    generatedAt: dependencies.now?.() ?? new Date(),
    learnerUserId,
    enrolments,
    attempts,
    completionRecords,
    summary: Object.freeze({
      totalEnrolments: enrolments.length,
      activeEnrolments: enrolments.filter((row) => row.status === "active")
        .length,
      completedEnrolments: enrolments.filter(
        (row) => row.status === "completed",
      ).length,
      requiredActivitiesCompleted: enrolments.reduce(
        (total, row) => total + row.completedCount,
        0,
      ),
      requiredActivitiesTotal: enrolments.reduce(
        (total, row) => total + row.requiredCount,
        0,
      ),
    }),
  });
}
