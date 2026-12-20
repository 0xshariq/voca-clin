import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LearningPathView } from "@/features/learning-path/components/learning-path-view";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearnerProfileGoalsRuntime } from "@/server/application/composition/learner-profile-goals";
import { getLearningPathRuntime } from "@/server/application/composition/learning-path";
import { listLearningGoalsForLearner } from "@/server/modules/learner-profile-goals";

export const metadata: Metadata = {
  title: "Learning path | VocaClin",
  description: "See explainable learning suggestions for an active goal.",
};

export const instant = false;

export default async function LearnerLearningPathPage({
  searchParams,
}: PageProps<"/learn/learning-path">) {
  const learner = await getCurrentLearner();
  if (!learner) redirect("/sign-in?redirect_url=%2Flearn%2Flearning-path");
  const [query, goalsRuntime, pathRuntime] = await Promise.all([
    searchParams,
    getLearnerProfileGoalsRuntime(),
    getLearningPathRuntime(),
  ]);
  const goals = await listLearningGoalsForLearner(
    { learnerUserId: learner.actor.userId },
    { goals: goalsRuntime.goals },
  );
  const rawGoalId = typeof query.goalId === "string" ? query.goalId : null;
  const selectedGoalId =
    rawGoalId && goals.some((goal) => goal.id === rawGoalId) ? rawGoalId : null;
  const path = selectedGoalId
    ? await pathRuntime.generate({
        learnerUserId: learner.actor.userId,
        goalId: selectedGoalId,
      })
    : null;
  return (
    <LearningPathView
      available={path?.available ?? false}
      hasUnavailableLearning={path?.hasUnavailableLearning ?? false}
      goals={goals}
      reason={path?.reason ?? null}
      recommendations={path?.recommendations ?? []}
      selectedGoalId={selectedGoalId}
    />
  );
}
