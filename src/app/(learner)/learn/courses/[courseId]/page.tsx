import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CourseDetailScreen } from "@/features/learning/components/course-detail-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";

export const metadata: Metadata = {
  title: "Course | VocaClin",
  description: "View course lessons and enrollment information.",
};

export const instant = false;

export default async function LearnerCourseDetailPage({
  params,
  searchParams,
}: PageProps<"/learn/courses/[courseId]">) {
  const [{ courseId }, query] = await Promise.all([params, searchParams]);
  const rawVersion = query.version;
  const curriculumVersion =
    typeof rawVersion === "string" && /^\d+$/.test(rawVersion)
      ? Number(rawVersion)
      : undefined;
  if (
    rawVersion !== undefined &&
    (!curriculumVersion || curriculumVersion < 1)
  ) {
    notFound();
  }

  const learner = await getCurrentLearner();
  if (!learner) {
    const returnTo = `/learn/courses/${encodeURIComponent(courseId)}${curriculumVersion ? `?version=${curriculumVersion}` : ""}`;
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  }

  const runtime = await getLearningDeliveryRuntime();
  if (!(await runtime.hasPersonalLearningAccess(learner.actor.userId))) {
    redirect("/learn/courses");
  }

  const curriculum = curriculumVersion
    ? await runtime.getPublishedCurriculumForLearner(learner.actor.userId, {
        curriculumId: courseId,
        curriculumVersion,
      })
    : ((
        await runtime.listPublishedCurriculaForLearner(learner.actor.userId)
      ).find((item) => item.id === courseId) ?? null);
  if (!curriculum) notFound();

  const identity = {
    learnerUserId: learner.actor.userId,
    curriculumId: curriculum.id,
    curriculumVersion: curriculum.version,
    context: { kind: "personal" as const },
  };
  const [enrolment, completedEnrolment] = await Promise.all([
    runtime.enrolments.findActiveByIdentity(identity),
    runtime.enrolments.findCompletedByIdentity(identity),
  ]);
  return (
    <CourseDetailScreen
      completedEnrolment={completedEnrolment}
      courseCompleted={query.completed === "1"}
      curriculum={curriculum}
      enrolment={enrolment}
      enrolmentError={
        query.error === "access" ||
        query.error === "unavailable" ||
        query.error === "conflict" ||
        query.error === "invalid"
      }
      withdrawalError={
        query.error === "withdrawal" || query.error === "withdrawal-conflict"
      }
      withdrawn={query.withdrawn === "1"}
    />
  );
}
