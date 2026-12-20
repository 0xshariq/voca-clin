import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  archiveLearningGoal,
  type LearningGoal,
  LearningGoalConflictError,
  LearningGoalInvariantError,
  pauseLearningGoal,
  resumeLearningGoal,
  updateLearningGoal as updateDomainGoal,
} from "../../domain/goals/learning-goal";
import type { LearningGoalRepository } from "../../ports/learning-goal-repository";

export async function updateLearningGoalForLearner(
  input: Readonly<{
    learnerUserId: string;
    goalId: string;
    title: string;
    description?: string | null;
    targetDate?: Date | null;
    expectedRevision: number;
  }>,
  dependencies: Readonly<{
    goals: LearningGoalRepository;
    now?: () => Date;
  }>,
): Promise<LearningGoal> {
  const current = await requireGoal(input, dependencies.goals);
  let updated: LearningGoal;
  try {
    updated = updateDomainGoal(current, {
      title: input.title,
      description: input.description,
      targetDate: input.targetDate,
      expectedRevision: input.expectedRevision,
      at: dependencies.now?.() ?? new Date(),
    });
  } catch (error) {
    throw mapGoalError(error);
  }
  if (
    !(await dependencies.goals.updateIfRevision({
      goal: updated,
      expectedRevision: input.expectedRevision,
    }))
  ) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The learning goal has changed. Reload and retry.",
    );
  }
  return updated;
}

export async function changeLearningGoalStatus(
  input: Readonly<{
    learnerUserId: string;
    goalId: string;
    expectedRevision: number;
    action: "pause" | "resume" | "archive";
  }>,
  dependencies: Readonly<{
    goals: LearningGoalRepository;
    now?: () => Date;
  }>,
): Promise<LearningGoal> {
  const current = await requireGoal(input, dependencies.goals);
  let updated: LearningGoal;
  try {
    const at = dependencies.now?.() ?? new Date();
    switch (input.action) {
      case "pause":
        updated = pauseLearningGoal(current, input.expectedRevision, at);
        break;
      case "resume":
        updated = resumeLearningGoal(current, input.expectedRevision, at);
        break;
      case "archive":
        updated = archiveLearningGoal(current, input.expectedRevision, at);
        break;
    }
  } catch (error) {
    throw mapGoalError(error);
  }
  if (
    !(await dependencies.goals.updateIfRevision({
      goal: updated,
      expectedRevision: input.expectedRevision,
    }))
  ) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The learning goal has changed. Reload and retry.",
    );
  }
  return updated;
}

async function requireGoal(
  input: Readonly<{ learnerUserId: string; goalId: string }>,
  goals: LearningGoalRepository,
): Promise<LearningGoal> {
  const goal = await goals.findByIdForLearner(input);
  if (!goal) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The learning goal was not found.",
    );
  }
  return goal;
}

function mapGoalError(error: unknown): ApplicationError {
  if (error instanceof LearningGoalConflictError) {
    return new ApplicationError(applicationErrorCodes.conflict, error.message);
  }
  if (error instanceof LearningGoalInvariantError) {
    return new ApplicationError(
      applicationErrorCodes.validation,
      error.message,
    );
  }
  if (error instanceof Error) throw error;
  throw new Error("The learning goal could not be updated.");
}
