import "server-only";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  GoalLearningAssociationMongoRepository,
  LearningGoalMongoRepository,
} from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb";
import { generateLearningPath } from "@/server/modules/learning";
import { getLearningDeliveryRuntime } from "./learning-delivery";

export async function getLearningPathRuntime() {
  const [database, learning] = await Promise.all([
    getDatabase(),
    getLearningDeliveryRuntime(),
  ]);
  const goals = new LearningGoalMongoRepository(database);
  const associations = new GoalLearningAssociationMongoRepository(database);
  return {
    async generate(input: { learnerUserId: string; goalId: string }) {
      return generateLearningPath(input, {
        goals: {
          async findForLearner({ learnerUserId, goalId }) {
            const goal = await goals.findByIdForLearner({
              goalId,
              learnerUserId,
            });
            if (!goal) return null;
            const linked = await associations.listForGoal({
              goalId,
              learnerUserId,
            });
            return {
              id: goal.id,
              status: goal.status,
              enrollmentIds: [
                ...new Set(
                  linked
                    .filter(
                      (association) =>
                        association.revokedAt === null &&
                        association.resourceType === "enrolment",
                    )
                    .map((association) => association.resourceId),
                ),
              ],
            };
          },
        },
        candidates: {
          listForGoal({ learnerUserId, goal }) {
            return learning.listPathCandidates({
              learnerUserId,
              enrolmentIds: goal.enrollmentIds,
            });
          },
        },
      });
    },
  } as const;
}
