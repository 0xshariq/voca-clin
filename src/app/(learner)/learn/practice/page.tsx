import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PracticeCatalogScreen } from "@/features/learning/components/practice-catalog-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";

export const metadata: Metadata = {
  title: "Practice | VocaClin",
  description: "Practice with approved communication learning activities.",
};

export const instant = false;

export default async function LearnerPracticePage() {
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect("/sign-in?redirect_url=%2Flearn%2Fpractice");
  }
  const runtime = await getLearningDeliveryRuntime();
  const hasAccess = await runtime.hasPersonalLearningAccess(
    learner.actor.userId,
  );
  const activities = hasAccess
    ? await runtime.listPublishedActivitiesForLearner(learner.actor.userId)
    : [];
  return (
    <PracticeCatalogScreen activities={activities} hasAccess={hasAccess} />
  );
}
