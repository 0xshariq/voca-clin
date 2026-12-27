import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CourseCatalogScreen } from "@/features/learning/components/course-catalog-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";

export const metadata: Metadata = {
  title: "Courses | VocaClin",
  description: "Access published learning resources available to your account.",
};

export const instant = false;

export default async function LearnerCoursesPage() {
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect("/sign-in?redirect_url=%2Flearn%2Fcourses");
  }

  const runtime = await getLearningDeliveryRuntime();
  const hasPersonalAccess = await runtime.hasPersonalLearningAccess(
    learner.actor.userId,
  );
  const curricula = await runtime.listPublishedCurriculaForLearner(
    learner.actor.userId,
  );
  return (
    <CourseCatalogScreen
      curricula={curricula}
      hasAccess={hasPersonalAccess || curricula.length > 0}
    />
  );
}
