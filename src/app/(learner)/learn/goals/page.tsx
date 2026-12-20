import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LearningGoalsScreen } from "@/features/progress/components/learning-goals-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearnerProfileGoalsRuntime } from "@/server/application/composition/learner-profile-goals";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { getProgressCompetenciesRuntime } from "@/server/application/composition/progress-competencies";
import {
  listGoalLearningAssociations,
  listLearningGoalsForLearner,
} from "@/server/modules/learner-profile-goals";
import { listLearnerProgress } from "@/server/modules/progress-competencies";

export const metadata: Metadata = {
  title: "Learning goals | VocaClin",
  description: "Manage personal learning goals and linked learning records.",
};

export const instant = false;

export default async function LearningGoalsPage({
  searchParams,
}: PageProps<"/learn/goals">) {
  const learner = await getCurrentLearner();
  if (!learner) redirect("/sign-in?redirect_url=%2Flearn%2Fgoals");
  const [query, goalsRuntime, learningRuntime, progressRuntime] =
    await Promise.all([
      searchParams,
      getLearnerProfileGoalsRuntime(),
      getLearningDeliveryRuntime(),
      getProgressCompetenciesRuntime(),
    ]);
  const goals = await listLearningGoalsForLearner(
    { learnerUserId: learner.actor.userId, includeArchived: true },
    { goals: goalsRuntime.goals },
  );
  const [associationEntries, enrolments, progress] = await Promise.all([
    Promise.all(
      goals.map(
        async (goal) =>
          [
            goal.id,
            await listGoalLearningAssociations(
              { learnerUserId: learner.actor.userId, goalId: goal.id },
              {
                goals: goalsRuntime.goals,
                associations: goalsRuntime.goalAssociations,
              },
            ),
          ] as const,
      ),
    ),
    learningRuntime.listActivePersonalEnrolments(learner.actor.userId),
    listLearnerProgress(
      { learnerUserId: learner.actor.userId, limit: 100 },
      {
        evidence: progressRuntime.evidence,
        competencies: progressRuntime.competencies,
      },
    ),
  ]);
  const notice =
    query.created === "1"
      ? "Your goal was created."
      : query.saved === "1"
        ? "Your goal was updated."
        : query.linked === "1"
          ? "The learning record is linked."
          : query.unlinked === "1"
            ? "The learning record was unlinked. Its history is retained."
            : undefined;
  return (
    <LearningGoalsScreen
      associationsByGoal={new Map(associationEntries)}
      enrolments={enrolments}
      error={typeof query.error === "string" ? query.error : undefined}
      evidence={progress.evidence}
      goals={goals}
      notice={notice}
    />
  );
}
