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
  const curriculum = curriculumVersion
    ? await runtime.getPublishedCurriculumForLearner(learner.actor.userId, {
        curriculumId: courseId,
        curriculumVersion,
      })
    : ((
        await runtime.listPublishedCurriculaForLearner(learner.actor.userId)
      ).find((item) => item.id === courseId) ?? null);
  if (!curriculum) notFound();

  const enrolmentsForCourse = await runtime.listEnrolmentsForCourse({
    learnerUserId: learner.actor.userId,
    curriculumId: curriculum.id,
    curriculumVersion: curriculum.version,
  });
  const personalEnrolments = enrolmentsForCourse.filter(
    (entry) => !entry.institutional,
  );
  const enrolment =
    personalEnrolments.find((entry) => entry.enrolment.status === "active")
      ?.enrolment ?? null;
  const completedEnrolment =
    personalEnrolments.find((entry) => entry.enrolment.status === "completed")
      ?.enrolment ?? null;
  const institutionalEnrolments = enrolmentsForCourse
    .filter((entry) => entry.institutional)
    .map((entry) => ({
      enrolmentId: entry.enrolment.id,
      organizationName: entry.organizationName,
      assignmentTitle: entry.assignmentTitle,
      dueAt: entry.dueAt,
      allowed: entry.allowed,
      status: entry.enrolment.status,
    }));
  return (
    <CourseDetailScreen
      completedEnrolment={completedEnrolment}
      courseCompleted={query.completed === "1"}
      curriculum={curriculum}
      enrolment={enrolment}
      institutionalEnrolments={institutionalEnrolments}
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
