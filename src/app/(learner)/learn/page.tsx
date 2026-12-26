import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LearnerDashboardScreen } from "@/features/dashboard/components/learner-dashboard-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { getLearnerProfileGoalsRuntime } from "@/server/application/composition/learner-profile-goals";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { listLearningGoalsForLearner } from "@/server/modules/learner-profile-goals";

export const metadata: Metadata = {
  title: "Dashboard | VocaClin",
  description: "Your learning goals, recorded activity and recent progress.",
};

export const instant = false;

export default async function LearnerDashboardPage() {
  const learner = await getCurrentLearner();
  if (!learner) redirect("/sign-in?redirect_url=%2Flearn");

  const [learningRuntime, goalsRuntime, credentialsRuntime] = await Promise.all(
    [
      getLearningDeliveryRuntime(),
      getLearnerProfileGoalsRuntime(),
      getCredentialsRuntime(),
    ],
  );
  const learnerUserId = learner.actor.userId;
  const [
    goals,
    summary,
    activeEnrolments,
    hasPersonalLearningAccess,
    credentials,
    eligibilities,
  ] = await Promise.all([
    listLearningGoalsForLearner(
      { learnerUserId, includeArchived: false },
      { goals: goalsRuntime.goals },
    ),
    learningRuntime.getLearnerSummary({ learnerUserId }),
    learningRuntime.listActivePersonalEnrolments(learnerUserId),
    learningRuntime.hasPersonalLearningAccess(learnerUserId),
    credentialsRuntime.listLearnerCredentials(learnerUserId),
    credentialsRuntime.listEligibilities(learnerUserId),
  ]);

  return (
    <LearnerDashboardScreen
      activeEnrolments={activeEnrolments}
      credentials={{
        activeRecordCount: credentials.filter(
          (credential) => credential.status === "active",
        ).length,
        readyToRecordCount: eligibilities.filter(
          (eligibility) => eligibility.reason === "eligible",
        ).length,
      }}
      firstName={learner.user.firstName?.trim() || null}
      goals={goals
        .filter((goal) => goal.status === "active" || goal.status === "paused")
        .slice(0, 3)
        .map((goal) => ({ id: goal.id, title: goal.title }))}
      hasPersonalLearningAccess={hasPersonalLearningAccess}
      summary={{
        totalCompletedActivities: summary.totalCompletedActivities,
        readingParticipationCount: summary.readingParticipationCount,
        days: summary.days,
        recent: summary.recent,
      }}
    />
  );
}
