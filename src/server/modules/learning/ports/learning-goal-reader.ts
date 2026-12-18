export interface LearningGoalReader {
  isOwnedByLearner(input: {
    learningGoalId: string;
    learnerUserId: string;
  }): Promise<boolean>;
}
