import type { LearningGoal } from "../../domain/goals/learning-goal";
import type { LearningGoalRepository } from "../../ports/learning-goal-repository";

export function getLearningGoalForLearner(
  input: Readonly<{ learnerUserId: string; goalId: string }>,
  dependencies: Readonly<{ goals: LearningGoalRepository }>,
): Promise<LearningGoal | null> {
  return dependencies.goals.findByIdForLearner(input);
}
