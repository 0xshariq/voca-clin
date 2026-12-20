import type { GoalLearningAssociation } from "../domain/goals/goal-learning-association";

export interface GoalLearningAssociationRepository {
  createOrGet(
    association: GoalLearningAssociation,
  ): Promise<
    Readonly<{ association: GoalLearningAssociation; created: boolean }>
  >;
  listForGoal(input: {
    goalId: string;
    learnerUserId: string;
  }): Promise<readonly GoalLearningAssociation[]>;
  revoke(input: {
    goalId: string;
    learnerUserId: string;
    associationId: string;
    at: Date;
  }): Promise<boolean>;
}
