import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { goalLearningAssociationsCollectionName } from "./goal-learning-association-mongo-repository";
import { learningGoalsCollectionName } from "./learning-goal-mongo-repository";

export const learningGoalMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-19-learning-goals-001",
    description:
      "Add owner-scoped generic learner goals and explicit learning associations",
    async up(database) {
      await database
        .collection(learningGoalsCollectionName)
        .createIndex(
          { id: 1 },
          { unique: true, name: "unique_learning_goal_id" },
        );
      await database
        .collection(learningGoalsCollectionName)
        .createIndex(
          { learnerUserId: 1, status: 1, createdAt: -1, _id: -1 },
          { name: "learning_goals_by_owner" },
        );
      await database
        .collection(goalLearningAssociationsCollectionName)
        .createIndex(
          {
            learnerUserId: 1,
            goalId: 1,
            resourceType: 1,
            resourceId: 1,
          },
          {
            unique: true,
            partialFilterExpression: { revokedAt: null },
            name: "unique_goal_learning_association",
          },
        );
      await database
        .collection(goalLearningAssociationsCollectionName)
        .createIndex(
          { learnerUserId: 1, goalId: 1, createdAt: -1, _id: -1 },
          { name: "goal_learning_associations_by_goal" },
        );
    },
  },
];
