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

export default async function LearnerPracticePage({
  searchParams,
}: PageProps<"/learn/practice">) {
  const query = await searchParams;
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect("/sign-in?redirect_url=%2Flearn%2Fpractice");
  }
  const runtime = await getLearningDeliveryRuntime();
  const hasAccess = await runtime.hasPersonalLearningAccess(
    learner.actor.userId,
  );
  const afterActivityId =
    typeof query.after === "string" &&
    query.after.trim().length > 0 &&
    query.after.length <= 128
      ? query.after
      : undefined;
  const page = hasAccess
    ? await runtime.listPublishedActivitiesForLearner(
        learner.actor.userId,
        afterActivityId,
      )
    : { activities: [], nextCursor: null };
  return (
    <PracticeCatalogScreen
      activities={page.activities}
      hasAccess={hasAccess}
      nextCursor={page.nextCursor}
    />
  );
}
