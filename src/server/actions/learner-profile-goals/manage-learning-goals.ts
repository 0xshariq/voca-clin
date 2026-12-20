"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearnerProfileGoalsRuntime } from "@/server/application/composition/learner-profile-goals";
import { ApplicationError } from "@/server/application/errors/application-error";
import {
  associateLearningRecordWithGoal,
  changeLearningGoalStatus,
  createLearningGoalForLearner,
  removeLearningRecordGoalAssociation,
  updateLearningGoalForLearner,
} from "@/server/modules/learner-profile-goals";
import {
  changeLearningGoalStatusSchema,
  createLearningGoalSchema,
  goalAssociationSchema,
  parseLearningGoalDate,
  removeGoalAssociationSchema,
  updateLearningGoalSchema,
} from "@/shared/schemas/learner-profile-goals/learning-goals";

const goalPath = "/learn/goals";

export async function createLearningGoalAction(
  formData: FormData,
): Promise<never> {
  const parsed = createLearningGoalSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    targetDate: formData.get("targetDate") ?? "",
  });
  if (!parsed.success) redirect(`${goalPath}?error=invalid`);
  const learner = await getCurrentLearner();
  if (!learner)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(goalPath)}`);
  const runtime = await getLearnerProfileGoalsRuntime();
  await createLearningGoalForLearner(
    {
      learnerUserId: learner.actor.userId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      targetDate: parseLearningGoalDate(parsed.data.targetDate),
    },
    { goals: runtime.goals },
  );
  revalidateGoalPages();
  redirect(`${goalPath}?created=1`);
}

export async function updateLearningGoalAction(
  formData: FormData,
): Promise<never> {
  const parsed = updateLearningGoalSchema.safeParse({
    goalId: formData.get("goalId"),
    expectedRevision: formData.get("expectedRevision"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    targetDate: formData.get("targetDate") ?? "",
  });
  if (!parsed.success) redirect(`${goalPath}?error=invalid`);
  const learner = await getCurrentLearner();
  if (!learner)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(goalPath)}`);
  const runtime = await getLearnerProfileGoalsRuntime();
  try {
    await updateLearningGoalForLearner(
      {
        learnerUserId: learner.actor.userId,
        goalId: parsed.data.goalId,
        expectedRevision: parsed.data.expectedRevision,
        title: parsed.data.title,
        description: parsed.data.description || null,
        targetDate: parseLearningGoalDate(parsed.data.targetDate),
      },
      { goals: runtime.goals },
    );
  } catch (error) {
    redirectGoalError(error);
  }
  revalidateGoalPages();
  redirect(`${goalPath}?saved=1`);
}

export async function changeLearningGoalStatusAction(
  formData: FormData,
): Promise<never> {
  const parsed = changeLearningGoalStatusSchema.safeParse({
    goalId: formData.get("goalId"),
    expectedRevision: formData.get("expectedRevision"),
    action: formData.get("action"),
  });
  if (!parsed.success) redirect(`${goalPath}?error=invalid`);
  const learner = await getCurrentLearner();
  if (!learner)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(goalPath)}`);
  const runtime = await getLearnerProfileGoalsRuntime();
  try {
    await changeLearningGoalStatus(
      {
        learnerUserId: learner.actor.userId,
        ...parsed.data,
      },
      { goals: runtime.goals },
    );
  } catch (error) {
    redirectGoalError(error);
  }
  revalidateGoalPages();
  redirect(`${goalPath}?saved=1`);
}

export async function associateGoalLearningRecordAction(
  formData: FormData,
): Promise<never> {
  const parsed = goalAssociationSchema.safeParse({
    goalId: formData.get("goalId"),
    recordType: formData.get("recordType"),
    recordId: formData.get("recordId"),
  });
  if (!parsed.success) redirect(`${goalPath}?error=invalid`);
  const learner = await getCurrentLearner();
  if (!learner)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(goalPath)}`);
  const runtime = await getLearnerProfileGoalsRuntime();
  try {
    await associateLearningRecordWithGoal(
      {
        learnerUserId: learner.actor.userId,
        goalId: parsed.data.goalId,
        record: { type: parsed.data.recordType, id: parsed.data.recordId },
      },
      {
        goals: runtime.goals,
        associations: runtime.goalAssociations,
        authorizer: runtime.goalAssociationAuthorizer,
      },
    );
  } catch (error) {
    redirectGoalError(error);
  }
  revalidateGoalPages();
  redirect(`${goalPath}?linked=1`);
}

export async function removeGoalLearningRecordAction(
  formData: FormData,
): Promise<never> {
  const parsed = removeGoalAssociationSchema.safeParse({
    goalId: formData.get("goalId"),
    associationId: formData.get("associationId"),
  });
  if (!parsed.success) redirect(`${goalPath}?error=invalid`);
  const learner = await getCurrentLearner();
  if (!learner)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(goalPath)}`);
  const runtime = await getLearnerProfileGoalsRuntime();
  try {
    await removeLearningRecordGoalAssociation(
      {
        learnerUserId: learner.actor.userId,
        ...parsed.data,
      },
      { goals: runtime.goals, associations: runtime.goalAssociations },
    );
  } catch (error) {
    redirectGoalError(error);
  }
  revalidateGoalPages();
  redirect(`${goalPath}?unlinked=1`);
}

function revalidateGoalPages(): void {
  revalidatePath(goalPath);
  revalidatePath("/learn/progress");
  revalidatePath("/learn/learning-path");
}

function redirectGoalError(error: unknown): never {
  if (!(error instanceof ApplicationError)) throw error;
  const status =
    error.code === "CONFLICT"
      ? "conflict"
      : error.code === "FORBIDDEN"
        ? "forbidden"
        : error.code === "NOT_FOUND"
          ? "not-found"
          : error.code === "VALIDATION_ERROR"
            ? "invalid"
            : null;
  if (!status) throw error;
  redirect(`${goalPath}?error=${status}`);
}
