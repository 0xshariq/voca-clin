import type { LearningGoal } from "../../domain/goals/learning-goal";
import type { LearningGoalRepository } from "../../ports/learning-goal-repository";

export function listLearningGoalsForLearner(
  input: Readonly<{
    learnerUserId: string;
    includeArchived?: boolean;
  }>,
  dependencies: Readonly<{ goals: LearningGoalRepository }>,
): Promise<readonly LearningGoal[]> {
  return dependencies.goals.listForLearner(input);
}
