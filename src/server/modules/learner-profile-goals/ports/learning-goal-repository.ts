import type { LearningGoal } from "../domain/goals/learning-goal";

export interface LearningGoalRepository {
  create(goal: LearningGoal): Promise<void>;
  findByIdForLearner(input: {
    goalId: string;
    learnerUserId: string;
  }): Promise<LearningGoal | null>;
  listForLearner(input: {
    learnerUserId: string;
    includeArchived?: boolean;
  }): Promise<readonly LearningGoal[]>;
  updateIfRevision(input: {
    goal: LearningGoal;
    expectedRevision: number;
  }): Promise<boolean>;
}
