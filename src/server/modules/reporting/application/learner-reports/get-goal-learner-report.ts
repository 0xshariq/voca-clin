import { getReportDefinition } from "../../domain/report-definition/report-definition";
import type { LearnerReportSource } from "../../ports/learner-report-source";

/**
 * Private, learner-owned report filtered by one of that learner's existing
 * learning goals. Institution ownership of goals does not exist.
 */
export async function getGoalLearnerReport(
  input: Readonly<{ learnerUserId: string; goalId: string }>,
  dependencies: Readonly<{
    source: LearnerReportSource;
    now?: () => Date;
  }>,
) {
  const learnerUserId = input.learnerUserId.trim();
  if (!learnerUserId) throw new Error("An authenticated learner is required.");
  const scope = await dependencies.source.getGoalScope({
    learnerUserId,
    goalId: input.goalId,
  });
  if (!scope) return null;
  const enrolments = (
    await dependencies.source.listEnrolments(learnerUserId)
  ).filter((row) => scope.linkedEnrolmentIds.includes(row.enrolmentId));
  return Object.freeze({
    definition: getReportDefinition("goal_learner"),
    generatedAt: dependencies.now?.() ?? new Date(),
    goal: scope.goal,
    enrolments,
    evidence: scope.evidence,
  });
}
