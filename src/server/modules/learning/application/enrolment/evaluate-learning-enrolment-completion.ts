import {
  completeLearningEnrolment,
  type LearningEnrolment,
  LearningEnrolmentInvariantError,
} from "../../domain/enrolment/learning-enrolment";
import type {
  ActivityAttemptRepository,
  CompletedActivityAttempt,
} from "../../ports/activity-attempt-repository";
import type {
  CompletionCurriculumReader,
  RequiredLearningActivity,
} from "../../ports/completion-curriculum-reader";
import type { LearningRepository } from "../../ports/learning-repository";

export type LearningCompletionReason =
  | "completed"
  | "already-completed"
  | "not-completed"
  | "withdrawn"
  | "missing-activities"
  | "version-unavailable"
  | "ineligible";

export type LearningCompletionEvaluation = Readonly<{
  status: "completed" | "already-completed" | "not-completed";
  reason: LearningCompletionReason;
  enrolmentId: string;
  requiredCount: number;
  completedCount: number;
}>;

export function countCompletedRequiredActivities(
  required: readonly RequiredLearningActivity[],
  completed: readonly CompletedActivityAttempt[],
  assignmentAuthority: string | null = null,
): number {
  return required.filter((requirement) =>
    completed.some(
      (attempt) =>
        attempt.organizationAssignmentId === assignmentAuthority &&
        attempt.activityId === requirement.activityId &&
        attempt.activityVersion === requirement.activityVersion &&
        attempt.publishedVersionId === requirement.publishedVersionId,
    ),
  ).length;
}

function completionAuthority(
  enrolment: LearningEnrolment,
): Readonly<{ eligible: boolean; assignmentId: string | null }> {
  if (enrolment.context.kind === "personal") {
    return { eligible: true, assignmentId: null };
  }
  return {
    eligible: enrolment.context.assignmentId !== null,
    assignmentId: enrolment.context.assignmentId,
  };
}

export async function evaluateLearningEnrolmentCompletion(
  input: Readonly<{ learnerUserId: string; learningEnrolmentId: string }>,
  dependencies: Readonly<{
    enrolments: Pick<
      LearningRepository,
      "findByIdForLearner" | "updateLifecycle"
    >;
    curricula: CompletionCurriculumReader;
    attempts: Pick<ActivityAttemptRepository, "listCompletedForEnrolment">;
    now?: () => Date;
  }>,
): Promise<LearningCompletionEvaluation> {
  const outcome = (
    status: LearningCompletionEvaluation["status"],
    reason: LearningCompletionReason,
    enrolmentId: string,
    requiredCount = 0,
    completedCount = 0,
  ): LearningCompletionEvaluation =>
    Object.freeze({
      status,
      reason,
      enrolmentId,
      requiredCount,
      completedCount,
    });

  let enrolment = await dependencies.enrolments.findByIdForLearner({
    enrolmentId: input.learningEnrolmentId,
    learnerUserId: input.learnerUserId,
  });
  if (!enrolment) {
    return outcome("not-completed", "ineligible", input.learningEnrolmentId);
  }
  if (!completionAuthority(enrolment).eligible) {
    return outcome("not-completed", "ineligible", enrolment.id);
  }
  if (enrolment.status === "withdrawn") {
    return outcome("not-completed", "withdrawn", enrolment.id);
  }
  if (enrolment.status === "completed") {
    return outcome("already-completed", "already-completed", enrolment.id);
  }

  const curriculum = await dependencies.curricula.getPublishedForCompletion({
    curriculumId: enrolment.curriculumId,
    curriculumVersion: enrolment.curriculumVersion,
  });
  if (!curriculum) {
    return outcome("not-completed", "version-unavailable", enrolment.id);
  }
  const requiredCount = curriculum.requiredActivities.length;
  if (requiredCount === 0) {
    return outcome("not-completed", "missing-activities", enrolment.id);
  }
  const completed = await dependencies.attempts.listCompletedForEnrolment({
    learnerUserId: input.learnerUserId,
    learningEnrolmentId: enrolment.id,
  });
  const completedCount = countCompletedRequiredActivities(
    curriculum.requiredActivities,
    completed,
    completionAuthority(enrolment).assignmentId,
  );
  if (completedCount < requiredCount) {
    return outcome(
      "not-completed",
      "not-completed",
      enrolment.id,
      requiredCount,
      completedCount,
    );
  }

  const at = dependencies.now?.() ?? new Date();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let next: LearningEnrolment;
    try {
      next = completeLearningEnrolment(enrolment, { at });
    } catch (error) {
      if (error instanceof LearningEnrolmentInvariantError) {
        return outcome(
          "not-completed",
          "ineligible",
          enrolment.id,
          requiredCount,
          completedCount,
        );
      }
      throw error;
    }
    const updated = await dependencies.enrolments.updateLifecycle({
      enrolment: next,
      expectedRevision: enrolment.revision,
    });
    if (updated) {
      return outcome(
        "completed",
        "completed",
        enrolment.id,
        requiredCount,
        completedCount,
      );
    }
    const latest = await dependencies.enrolments.findByIdForLearner({
      enrolmentId: input.learningEnrolmentId,
      learnerUserId: input.learnerUserId,
    });
    if (!latest) {
      return outcome("not-completed", "ineligible", input.learningEnrolmentId);
    }
    if (latest.status === "completed") {
      return outcome(
        "already-completed",
        "already-completed",
        latest.id,
        requiredCount,
        completedCount,
      );
    }
    if (latest.status !== "active" || !completionAuthority(latest).eligible) {
      return outcome(
        "not-completed",
        latest.status === "withdrawn" ? "withdrawn" : "ineligible",
        latest.id,
        requiredCount,
        completedCount,
      );
    }
    enrolment = latest;
  }

  return outcome(
    "not-completed",
    "not-completed",
    enrolment.id,
    requiredCount,
    completedCount,
  );
}
