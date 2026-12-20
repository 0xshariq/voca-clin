import { randomUUID } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import type { GoalLearningAssociation } from "../../domain/goals/goal-learning-association";
import type { GoalAssociationAuthorizer } from "../../ports/goal-association-authorizer";
import type { GoalLearningAssociationRepository } from "../../ports/goal-learning-association-repository";
import type { LearningGoalRepository } from "../../ports/learning-goal-repository";

export async function associateLearningRecordWithGoal(
  input: Readonly<{
    learnerUserId: string;
    goalId: string;
    record: Readonly<{
      type: "enrolment" | "progress_evidence";
      id: string;
    }>;
  }>,
  dependencies: Readonly<{
    goals: LearningGoalRepository;
    associations: GoalLearningAssociationRepository;
    authorizer: GoalAssociationAuthorizer;
    now?: () => Date;
    createId?: () => string;
  }>,
): Promise<
  Readonly<{ association: GoalLearningAssociation; created: boolean }>
> {
  const goal = await dependencies.goals.findByIdForLearner(input);
  if (!goal || goal.status !== "active") {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "An active learning goal was not found.",
    );
  }
  if (
    !(await dependencies.authorizer.canAssociate({
      learnerUserId: input.learnerUserId,
      record: input.record,
    }))
  ) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "This learning record cannot be associated with the goal.",
    );
  }
  const association = {
    id: dependencies.createId?.() ?? randomUUID(),
    learnerUserId: input.learnerUserId,
    goalId: goal.id,
    resourceType: input.record.type,
    resourceId: input.record.id,
    createdAt: dependencies.now?.() ?? new Date(),
    revokedAt: null,
  };
  return dependencies.associations.createOrGet(association);
}

export function listGoalLearningAssociations(
  input: Readonly<{ learnerUserId: string; goalId: string }>,
  dependencies: Readonly<{
    goals: LearningGoalRepository;
    associations: GoalLearningAssociationRepository;
  }>,
): Promise<readonly GoalLearningAssociation[]> {
  return dependencies.goals
    .findByIdForLearner(input)
    .then((goal) =>
      goal
        ? dependencies.associations.listForGoal(input)
        : Promise.reject(
            new ApplicationError(
              applicationErrorCodes.notFound,
              "The learning goal was not found.",
            ),
          ),
    );
}

export async function removeLearningRecordGoalAssociation(
  input: Readonly<{
    learnerUserId: string;
    goalId: string;
    associationId: string;
  }>,
  dependencies: Readonly<{
    goals: LearningGoalRepository;
    associations: GoalLearningAssociationRepository;
    now?: () => Date;
  }>,
): Promise<boolean> {
  const goal = await dependencies.goals.findByIdForLearner(input);
  if (!goal) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The learning goal was not found.",
    );
  }
  return dependencies.associations.revoke({
    ...input,
    at: dependencies.now?.() ?? new Date(),
  });
}
