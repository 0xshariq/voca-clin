import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PracticeActivityScreen } from "@/features/learning/components/learning-activity-screens";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { ApplicationError } from "@/server/application/errors/application-error";

export const metadata: Metadata = {
  title: "Practice activity | VocaClin",
  description: "Complete a published learning activity.",
};

export const instant = false;

export default async function LearnerPracticeActivityPage({
  params,
  searchParams,
}: PageProps<"/learn/practice/[activityId]">) {
  const [{ activityId }, query] = await Promise.all([params, searchParams]);
  const publishedVersionId =
    typeof query.versionId === "string" &&
    query.versionId.trim().length > 0 &&
    query.versionId.trim().length <= 128
      ? query.versionId.trim()
      : null;
  if (!publishedVersionId) notFound();

  const learner = await getCurrentLearner();
  if (!learner) {
    const path = `/learn/practice/${encodeURIComponent(activityId)}?versionId=${encodeURIComponent(publishedVersionId)}`;
    redirect(`/sign-in?redirect_url=${encodeURIComponent(path)}`);
  }

  const runtime = await getLearningDeliveryRuntime();
  let activity: Awaited<ReturnType<typeof runtime.getActivity>>;
  try {
    activity = await runtime.getActivity({
      learnerUserId: learner.actor.userId,
      activityId,
      publishedVersionId,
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
    publishedVersionId,
    learningEnrolmentId: null,
    organizationAssignmentId: null,
  });
  const resumed = attempt
    ? await runtime.resumeAttempt({
        learnerUserId: learner.actor.userId,
        attemptId: attempt.id,
      })
    : null;
  return (
    <PracticeActivityScreen
      activity={activity}
      attempt={resumed?.attempt ?? null}
      publishedVersionId={publishedVersionId}
      mediaUnavailable={query.error === "media-unavailable"}
      completed={query.completed === "1"}
      error={
        query.error === "access" ||
        query.error === "unavailable" ||
        query.error === "conflict" ||
        query.error === "start" ||
        query.error === "complete"
      }
      feedback={resumed?.feedback ?? null}
      idempotencyKey={randomUUID()}
    />
  );
}
