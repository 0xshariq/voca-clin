import { ArrowLeft, ArrowRight, BookOpen, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { enrolLearningCourseAction } from "@/server/actions/learning/enrol-course";
import { withdrawLearningEnrolmentAction } from "@/server/actions/learning/withdraw-enrolment";
import type { Curriculum } from "@/server/modules/curriculum/domain/curriculum/curriculum";
import type { LearningEnrolment } from "@/server/modules/learning/domain/enrolment/learning-enrolment";
import { LearnerLearningShell } from "./learner-learning-shell";

export function CourseDetailScreen({
  curriculum,
  enrolment,
  completedEnrolment,
  enrolmentError,
  withdrawalError,
  withdrawn,
}: Readonly<{
  curriculum: Curriculum;
  enrolment: LearningEnrolment | null;
  completedEnrolment: LearningEnrolment | null;
  enrolmentError: boolean;
  withdrawalError: boolean;
  withdrawn: boolean;
}>) {
  const lessons = [...curriculum.nodes].sort(
    (first, second) => first.sortOrder - second.sortOrder,
  );
  const firstLesson = lessons[0];

  return (
    <LearnerLearningShell activePath="/learn/courses">
      <a
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        href="/learn/courses"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All courses
      </a>
      <div className="mb-7">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge variant="outline">Published</Badge>
          <Badge variant="secondary">Version {curriculum.version}</Badge>
        </div>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          {curriculum.name}
        </h1>
        <p className="mt-3 text-muted-foreground">
          {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}
        </p>
      </div>

      {enrolmentError ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Course enrollment could not be completed. Confirm that your learning
          access is active and try again.
        </p>
      ) : null}
      {withdrawalError ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Enrollment withdrawal could not be completed. Reload the page and try
          again.
        </p>
      ) : null}
      {completedEnrolment ? (
        <p className="mb-4 rounded-lg border border-brand-teal/20 bg-soft-teal/40 px-4 py-3 text-sm">
          You have completed this course version. Completed enrollments cannot
          be retaken.
        </p>
      ) : null}
      {withdrawn ? (
        <p className="mb-4 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
          Enrollment withdrawn. Your saved activity history is retained.
        </p>
      ) : null}

      <Card className="mb-7">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen aria-hidden="true" className="size-5 text-brand-teal" />
            Course outline
          </CardTitle>
          <CardDescription>
            Course lessons are available through an active personal enrollment.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {lessons.length ? (
            <ol className="divide-y divide-border">
              {lessons.map((lesson, index) => (
                <li
                  className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
                  key={lesson.id}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-soft-teal text-sm font-semibold text-brand-teal">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{lesson.label}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {lesson.content.length}{" "}
                      {lesson.content.length === 1 ? "activity" : "activities"}
                    </p>
                  </div>
                  {enrolment ? (
                    <Button
                      render={
                        <a
                          aria-label={`Open lesson ${lesson.label}`}
                          href={`/learn/courses/${encodeURIComponent(curriculum.id)}/lessons/${encodeURIComponent(lesson.id)}?version=${curriculum.version}`}
                        >
                          Open
                        </a>
                      }
                      size="sm"
                      variant="outline"
                    />
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">
              This course has no published lessons yet.
            </p>
          )}
        </CardContent>
      </Card>

      {enrolment ? (
        <div className="flex flex-wrap items-center gap-4">
          {firstLesson ? (
            <Button
              render={
                <a
                  href={`/learn/courses/${encodeURIComponent(curriculum.id)}/lessons/${encodeURIComponent(firstLesson.id)}?version=${curriculum.version}`}
                >
                  Continue learning
                  <ArrowRight aria-hidden="true" />
                </a>
              }
            />
          ) : null}
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground underline underline-offset-4">
              Withdraw enrollment
            </summary>
            <div className="mt-3 max-w-md rounded-lg border border-border p-4">
              <p className="mb-3 text-muted-foreground">
                This stops access through this enrollment. Saved activity
                history is retained, and enrolling again creates a new record.
              </p>
              <form action={withdrawLearningEnrolmentAction}>
                <input name="enrolmentId" type="hidden" value={enrolment.id} />
                <input name="courseId" type="hidden" value={curriculum.id} />
                <input
                  name="curriculumVersion"
                  type="hidden"
                  value={curriculum.version}
                />
                <Button type="submit" variant="destructive">
                  Confirm withdrawal
                </Button>
              </form>
            </div>
          </details>
        </div>
      ) : completedEnrolment ? null : lessons.length > 0 ? (
        <form action={enrolLearningCourseAction}>
          <input name="curriculumId" type="hidden" value={curriculum.id} />
          <input
            name="curriculumVersion"
            type="hidden"
            value={curriculum.version}
          />
          <Button type="submit">
            Enroll in course
            <ArrowRight aria-hidden="true" />
          </Button>
        </form>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LockKeyhole aria-hidden="true" className="size-4" />
          Enrollment is unavailable until published lessons are available.
        </p>
      )}
    </LearnerLearningShell>
  );
}
