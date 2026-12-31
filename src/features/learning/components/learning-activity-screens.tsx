import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/vocaclin/button";
import { PageHeading } from "@/components/vocaclin/page-heading";
import type { ActivityContent } from "@/server/modules/learning/domain/activity/activity-content";
import type { ActivityFeedback } from "@/server/modules/learning/domain/activity/activity-evaluation";
import type { ActivityAttemptView } from "@/shared/contracts/learning/activity-attempt-view";
import { ActivityPlayer } from "./activity-player";
import { LearnerLearningShell } from "./learner-learning-shell";

type ActivityState = Readonly<{
  activity: ActivityContent;
  publishedVersionId: string;
  attempt: ActivityAttemptView | null;
  feedback: ActivityFeedback | null;
  idempotencyKey: string;
}>;

function MediaUnavailableAlert() {
  return (
    <p
      role="alert"
      className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
    >
      This attempt stays open until the required media or participation
      verification is available.
    </p>
  );
}

export function CourseLessonScreen({
  courseId,
  curriculumVersion,
  enrolmentId,
  lessonId,
  lessonLabel,
  lessonIndex,
  lessonCount,
  previousLesson,
  nextLesson,
  activities,
  error,
  mediaUnavailable,
  completed,
  organizationAssignmentId = null,
  contextLabel = null,
}: Readonly<{
  courseId: string;
  curriculumVersion: number;
  enrolmentId: string;
  organizationAssignmentId?: string | null;
  contextLabel?: string | null;
  lessonId: string;
  lessonLabel: string;
  lessonIndex: number;
  lessonCount: number;
  previousLesson: Readonly<{ id: string; label: string }> | null;
  nextLesson: Readonly<{ id: string; label: string }> | null;
  activities: readonly ActivityState[];
  error: boolean;
  mediaUnavailable: boolean;
  completed: boolean;
}>) {
  const enrolmentQuery = organizationAssignmentId
    ? `&enrolment=${encodeURIComponent(enrolmentId)}`
    : "";
  const returnTo = `/learn/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}?version=${curriculumVersion}${enrolmentQuery}`;
  return (
    <LearnerLearningShell activePath="/learn/courses">
      <a
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        href={`/learn/courses/${encodeURIComponent(courseId)}?version=${curriculumVersion}`}
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to course
      </a>
      <PageHeading
        eyebrow={`Lesson ${lessonIndex + 1} of ${lessonCount}`}
        title={lessonLabel}
        className="mb-7"
      />
      {mediaUnavailable ? (
        <MediaUnavailableAlert />
      ) : error ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          The activity could not be updated. Reload the lesson and try again.
        </p>
      ) : null}
      {completed && !mediaUnavailable ? (
        <p className="mb-4 rounded-lg border border-brand-teal/20 bg-soft-teal/40 px-4 py-3 text-sm">
          Activity completion was recorded.
        </p>
      ) : null}
      {contextLabel ? (
        <p className="mb-4 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
          {contextLabel}
        </p>
      ) : null}
      {activities.length ? (
        <div className="space-y-5">
          {activities.map((item) => (
            <ActivityPlayer
              activity={item.activity}
              attempt={item.attempt}
              feedback={item.feedback}
              key={`${item.activity.id}:${item.activity.version}`}
              returnTo={returnTo}
              startContext={{
                mode: "lesson",
                publishedVersionId: item.publishedVersionId,
                curriculumId: courseId,
                curriculumVersion,
                lessonId,
                enrolmentId,
                organizationAssignmentId,
                idempotencyKey: item.idempotencyKey,
              }}
            />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-border p-6 text-muted-foreground">
          There are no approved activities available in this lesson.
        </p>
      )}
      <nav
        aria-label="Lesson navigation"
        className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5"
      >
        {previousLesson ? (
          <Button
            nativeButton={false}
            render={
              <a
                href={`/learn/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(previousLesson.id)}?version=${curriculumVersion}${enrolmentQuery}`}
              >
                Previous lesson
              </a>
            }
            variant="outline"
          />
        ) : (
          <span />
        )}
        {nextLesson ? (
          <Button
            nativeButton={false}
            render={
              <a
                href={`/learn/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(nextLesson.id)}?version=${curriculumVersion}${enrolmentQuery}`}
              >
                Next lesson
                <ArrowRight aria-hidden="true" />
              </a>
            }
          />
        ) : null}
      </nav>
    </LearnerLearningShell>
  );
}

export function PracticeActivityScreen({
  activity,
  publishedVersionId,
  attempt,
  feedback,
  idempotencyKey,
  error,
  mediaUnavailable,
  completed,
}: ActivityState &
  Readonly<{ error: boolean; mediaUnavailable: boolean; completed: boolean }>) {
  const returnTo = `/learn/practice/${encodeURIComponent(activity.id)}?versionId=${encodeURIComponent(publishedVersionId)}`;
  return (
    <LearnerLearningShell activePath="/learn/practice">
      <a
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        href="/learn/practice"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All practice
      </a>
      <PageHeading
        className="mb-7"
        eyebrow="Practice activity"
        title={activity.title}
        description={activity.description}
      />
      {mediaUnavailable ? (
        <MediaUnavailableAlert />
      ) : error ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          The activity could not be updated. Reload and try again.
        </p>
      ) : null}
      {completed && !mediaUnavailable ? (
        <p className="mb-4 rounded-lg border border-brand-teal/20 bg-soft-teal/40 px-4 py-3 text-sm">
          Activity completion was recorded.
        </p>
      ) : null}
      <ActivityPlayer
        activity={activity}
        attempt={attempt}
        feedback={feedback}
        returnTo={returnTo}
        startContext={{
          mode: "practice",
          publishedVersionId,
          idempotencyKey,
        }}
      />
    </LearnerLearningShell>
  );
}
