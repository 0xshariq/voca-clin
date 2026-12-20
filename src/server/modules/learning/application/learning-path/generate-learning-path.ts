import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  generateLearningPathRecommendations,
  type LearningPathRecommendation,
} from "../../domain/learning-path/learning-path-recommendation";
import type {
  LearningPathCandidateReader,
  LearningPathGoalReader,
} from "../../ports/learning-path-readers";

export async function generateLearningPath(
  input: Readonly<{ learnerUserId: string; goalId: string }>,
  dependencies: Readonly<{
    goals: LearningPathGoalReader;
    candidates: LearningPathCandidateReader;
  }>,
): Promise<
  Readonly<{
    available: boolean;
    hasUnavailableLearning: boolean;
    reason:
      | "goal_unavailable"
      | "goal_not_active"
      | "no_linked_learning"
      | "no_eligible_next_activity"
      | null;
    recommendations: readonly LearningPathRecommendation[];
  }>
> {
  const goal = await dependencies.goals.findForLearner(input);
  if (!goal) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The learning goal was not found.",
    );
  }
  if (goal.status !== "active") {
    return Object.freeze({
      available: false,
      hasUnavailableLearning: false,
      reason: "goal_not_active",
      recommendations: Object.freeze([]),
    });
  }
  if (goal.enrollmentIds.length === 0) {
    return Object.freeze({
      available: false,
      hasUnavailableLearning: false,
      reason: "no_linked_learning",
      recommendations: Object.freeze([]),
    });
  }
  const { candidates, hasUnavailableLearning } =
    await dependencies.candidates.listForGoal({
      ...input,
      goal,
    });
  const recommendations = generateLearningPathRecommendations(candidates);
  return Object.freeze({
    available: recommendations.length > 0,
    hasUnavailableLearning,
    reason: recommendations.length === 0 ? "no_eligible_next_activity" : null,
    recommendations,
  });
}
