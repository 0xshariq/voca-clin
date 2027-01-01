import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { CourseLessonScreen } from "@/features/learning/components/learning-activity-screens";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { ApplicationError } from "@/server/application/errors/application-error";

export const metadata: Metadata = {
  title: "Lesson | VocaClin",
  description: "Learn through approved course activities.",
};

export const instant = false;

export default async function LearnerCourseLessonPage({
  params,
  searchParams,
}: PageProps<"/learn/courses/[courseId]/lessons/[lessonId]">) {
  await connection();
  const [{ courseId, lessonId }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  const curriculumVersion =
    typeof query.version === "string" && /^\d+$/.test(query.version)
      ? Number(query.version)
      : null;
  if (!curriculumVersion || curriculumVersion < 1) {
    redirect(`/learn/courses/${encodeURIComponent(courseId)}`);
  }

  const learner = await getCurrentLearner();
  if (!learner) {
    const path = `/learn/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}?version=${curriculumVersion}`;
    redirect(`/sign-in?redirect_url=${encodeURIComponent(path)}`);
  }

  const runtime = await getLearningDeliveryRuntime();
  const curriculum = await runtime.getPublishedCurriculumForLearner(
    learner.actor.userId,
    { curriculumId: courseId, curriculumVersion },
  );
  if (!curriculum) notFound();

  const requestedEnrolmentId =
    typeof query.enrolment === "string" && query.enrolment.trim()
      ? query.enrolment.trim()
      : null;
  let enrolment = null;
  let institutional = false;
  if (requestedEnrolmentId) {
    const candidate = await runtime.enrolments.findByIdForLearner({
      enrolmentId: requestedEnrolmentId,
      learnerUserId: learner.actor.userId,
    });
    if (
      !candidate ||
      candidate.curriculumId !== curriculum.id ||
      candidate.curriculumVersion !== curriculum.version ||
      candidate.status !== "active" ||
      candidate.context.kind !== "institutional" ||
      !candidate.context.assignmentId
    ) {
      notFound();
    }
    const access = await runtime.resolveInstitutionalActivityAccess({
      learnerUserId: learner.actor.userId,
      learningEnrolmentId: candidate.id,
      at: new Date(),
    });
    if (!access.allowed) notFound();
    enrolment = candidate;
    institutional = true;
  } else {
    enrolment = await runtime.enrolments.findActiveByIdentity({
      learnerUserId: learner.actor.userId,
      curriculumId: curriculum.id,
      curriculumVersion: curriculum.version,
      context: { kind: "personal" },
    });
    if (!enrolment) {
      const forCourse = await runtime.listEnrolmentsForCourse({
        learnerUserId: learner.actor.userId,
        curriculumId: curriculum.id,
        curriculumVersion: curriculum.version,
      });
      const allowed = forCourse.find(
        (entry) =>
          entry.institutional &&
          entry.enrolment.status === "active" &&
          entry.allowed,
      );
      if (allowed) {
        enrolment = allowed.enrolment;
        institutional = true;
      }
    }
    if (!enrolment) notFound();
  }
  const organizationAssignmentId =
    institutional && enrolment.context.kind === "institutional"
      ? enrolment.context.assignmentId
      : null;

  const lessons = [...curriculum.nodes].sort(
    (first, second) => first.sortOrder - second.sortOrder,
  );
  const lessonIndex = lessons.findIndex((lesson) => lesson.id === lessonId);
  if (lessonIndex < 0) notFound();
  const lesson = lessons[lessonIndex];
  if (!lesson) notFound();

  const activities = await Promise.all(
    lesson.content.map(async (reference) => {
      if (reference.module !== "learning") {
        notFound();
      }
      let activity: Awaited<ReturnType<typeof runtime.getActivity>>;
      try {
        activity = await runtime.getActivity({
          learnerUserId: learner.actor.userId,
          activityId: reference.contentId,
          publishedVersionId: reference.versionId,
          learningEnrolmentId: enrolment.id,
          organizationAssignmentId,
        });
      } catch (error) {
        if (error instanceof ApplicationError && error.code === "NOT_FOUND") {
          notFound();
        }
        throw error;
      }
      const attempt = await runtime.activityAttempts.findLatestForActivity({
        learnerUserId: learner.actor.userId,
        activityId: activity.id,
        activityVersion: activity.version,
        publishedVersionId: reference.versionId,
        learningEnrolmentId: enrolment.id,
        organizationAssignmentId,
      });
      const resumed = attempt
        ? await runtime.resumeAttempt({
            learnerUserId: learner.actor.userId,
            attemptId: attempt.id,
          })
        : null;
      return {
        activity,
        publishedVersionId: reference.versionId,
        attempt: resumed?.attempt ?? null,
        feedback: resumed?.feedback ?? null,
        idempotencyKey: randomUUID(),
      };
    }),
  );

  const queryError =
    query.error === "access" ||
    query.error === "unavailable" ||
    query.error === "conflict" ||
    query.error === "start" ||
    query.error === "complete";
  return (
    <CourseLessonScreen
      activities={activities}
      mediaUnavailable={query.error === "media-unavailable"}
      completed={query.completed === "1"}
      courseId={curriculum.id}
      curriculumVersion={curriculum.version}
      enrolmentId={enrolment.id}
      organizationAssignmentId={organizationAssignmentId}
      contextLabel={
        institutional
          ? "You are completing this lesson through a mandatory institution assignment. Progress counts toward your organization's completion record."
          : null
      }
      error={queryError}
      lessonCount={lessons.length}
      lessonId={lesson.id}
      lessonIndex={lessonIndex}
      lessonLabel={lesson.label}
      nextLesson={
        lessons[lessonIndex + 1]
          ? {
              id: lessons[lessonIndex + 1].id,
              label: lessons[lessonIndex + 1].label,
            }
          : null
      }
      previousLesson={
        lessons[lessonIndex - 1]
          ? {
              id: lessons[lessonIndex - 1].id,
              label: lessons[lessonIndex - 1].label,
            }
          : null
      }
    />
  );
}
