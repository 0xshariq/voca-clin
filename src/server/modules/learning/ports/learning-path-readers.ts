import type { LearningPathCandidate } from "../domain/learning-path/learning-path-recommendation";

export type GoalLearningPathContext = Readonly<{
  id: string;
  status: "active" | "paused" | "completed" | "archived";
  enrollmentIds: readonly string[];
}>;

export interface LearningPathGoalReader {
  findForLearner(input: {
    learnerUserId: string;
    goalId: string;
  }): Promise<GoalLearningPathContext | null>;
}

export type LearningPathCandidates = Readonly<{
  candidates: readonly LearningPathCandidate[];
  hasUnavailableLearning: boolean;
}>;

export interface LearningPathCandidateReader {
  listForGoal(input: {
    learnerUserId: string;
    goal: GoalLearningPathContext;
  }): Promise<LearningPathCandidates>;
}
