import { randomUUID } from "node:crypto";
import {
  createLearningGoal,
  type LearningGoal,
} from "../../domain/goals/learning-goal";
import type { LearningGoalRepository } from "../../ports/learning-goal-repository";

export async function createLearningGoalForLearner(
  input: Readonly<{
    learnerUserId: string;
    title: string;
    description?: string | null;
    targetDate?: Date | null;
  }>,
  dependencies: Readonly<{
    goals: LearningGoalRepository;
    now?: () => Date;
    createId?: () => string;
  }>,
): Promise<LearningGoal> {
  const goal = createLearningGoal({
    ...input,
    id: dependencies.createId?.() ?? randomUUID(),
    at: dependencies.now?.() ?? new Date(),
  });
  await dependencies.goals.create(goal);
  return goal;
}
