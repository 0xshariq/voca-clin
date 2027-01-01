import { ArrowLeft, ArrowRight, BookOpen, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/vocaclin/badge";
import { Button } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { enrolLearningCourseAction } from "@/server/actions/learning/enrol-course";
import { withdrawLearningEnrolmentAction } from "@/server/actions/learning/withdraw-enrolment";
import type { Curriculum } from "@/server/modules/curriculum/domain/curriculum/curriculum";
import type { LearningEnrolment } from "@/server/modules/learning/domain/enrolment/learning-enrolment";
import {
  ASSIGNMENT_TIME_ZONE_LABEL,
  formatKolkataDate,
} from "@/server/modules/organizations/domain/assignment/deadline-zone";
import { LearnerLearningShell } from "./learner-learning-shell";

export type InstitutionalCourseEnrolment = Readonly<{
  enrolmentId: string;
  organizationName: string | null;
  assignmentTitle: string | null;
  dueAt: Date | null;
  allowed: boolean;
  status: "active" | "completed" | "withdrawn";
}>;

export function CourseDetailScreen({
  curriculum,
  enrolment,
  completedEnrolment,
  institutionalEnrolments = [],
  courseCompleted,
  enrolmentError,
  withdrawalError,
  withdrawn,
}: Readonly<{
  curriculum: Curriculum;
  enrolment: LearningEnrolment | null;
  completedEnrolment: LearningEnrolment | null;
  institutionalEnrolments?: readonly InstitutionalCourseEnrolment[];
  courseCompleted: boolean;
  enrolmentError: boolean;
  withdrawalError: boolean;
  withdrawn: boolean;
}>) {
  const lessons = [...curriculum.nodes].sort(
    (first, second) => first.sortOrder - second.sortOrder,
  );
  const firstLesson = lessons[0];
  const allowedInstitutional = institutionalEnrolments.find(
    (entry) => entry.status === "active" && entry.allowed,
  );
  const completedInstitutional = institutionalEnrolments.find(
    (entry) => entry.status === "completed",
  );
  const activeEnrolmentId =
    enrolment?.id ?? allowedInstitutional?.enrolmentId ?? null;
  const enrolmentQuery = enrolment
    ? ""
    : allowedInstitutional
      ? `&enrolment=${encodeURIComponent(allowedInstitutional.enrolmentId)}`
      : "";
  const canOpenLessons = activeEnrolmentId !== null;

  return (
    <LearnerLearningShell activePath="/learn/courses">
      <a
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        href="/learn/courses"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All courses
      </a>
      <PageHeading
        eyebrow={
          <span className="flex flex-wrap gap-2">
            <Badge tone="success">Published</Badge>
            <Badge variant="secondary">Version {curriculum.version}</Badge>
          </span>
        }
        title={curriculum.name}
        description={`${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}`}
      />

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
          {courseCompleted ? "Course completed. " : ""}
          You have completed this course version. Completed enrollments cannot
          be retaken.{" "}
          <a
            className="font-semibold text-brand-teal underline-offset-4 hover:underline"
            href="/learn/credentials"
          >
            View credentials
          </a>
        </p>
      ) : null}
      {institutionalEnrolments.map((entry) => (
        <div
          className="mb-4 grid gap-1 rounded-xl border border-border bg-muted px-4 py-3 text-sm"
          key={entry.enrolmentId}
        >
          <p className="font-medium text-foreground">
            Institution assignment
            {entry.organizationName ? ` · ${entry.organizationName}` : ""}
          </p>
          <p className="text-muted-foreground">
            {entry.assignmentTitle
              ? `Assigned: ${entry.assignmentTitle}`
              : "Assigned by your organization"}
            {entry.dueAt
              ? ` · Due ${formatKolkataDate(entry.dueAt)} end of day (${ASSIGNMENT_TIME_ZONE_LABEL})`
              : ""}
          </p>
          <p className="text-xs text-muted-foreground">
            {entry.status === "completed"
              ? "Institutional completion recorded. Institutional completion does not issue a VocaClin credential."
              : entry.status === "withdrawn"
                ? "This institutional enrolment is no longer active."
                : entry.allowed
                  ? "You can continue this assigned course. Institutional enrolments cannot be withdrawn by learners."
                  : "This assignment is not available for participation right now. Check the availability window in My learning."}
          </p>
        </div>
      ))}
      {!enrolment && completedInstitutional ? (
        <p className="mb-4 rounded-lg border border-brand-teal/20 bg-soft-teal/40 px-4 py-3 text-sm">
          You completed this course version through an institutional assignment.
          Institutional completion is reported to your organization and does not
          issue a VocaClin course-completion credential.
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
            {enrolment
              ? "Course lessons are available through your active personal enrollment."
              : institutionalEnrolments.length
                ? "Course lessons follow the organization assignment schedule and completion requirements."
                : "Course lessons are available through an active personal enrollment."}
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
                  {canOpenLessons ? (
                    <Button
                      nativeButton={false}
                      render={
                        <a
                          aria-label={`Open lesson ${lesson.label}`}
                          href={`/learn/courses/${encodeURIComponent(curriculum.id)}/lessons/${encodeURIComponent(lesson.id)}?version=${curriculum.version}${enrolmentQuery}`}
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
              nativeButton={false}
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
      ) : allowedInstitutional ? (
        <div className="flex flex-wrap items-center gap-4">
          {firstLesson ? (
            <Button
              nativeButton={false}
              render={
                <a
                  href={`/learn/courses/${encodeURIComponent(curriculum.id)}/lessons/${encodeURIComponent(firstLesson.id)}?version=${curriculum.version}${enrolmentQuery}`}
                >
                  Continue assigned course
                  <ArrowRight aria-hidden="true" />
                </a>
              }
            />
          ) : null}
          <p className="text-sm text-muted-foreground">
            Mandatory institutional assignment — withdrawal is not available.
          </p>
        </div>
      ) : institutionalEnrolments.length ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LockKeyhole aria-hidden="true" className="size-4" />
          {completedInstitutional
            ? "This institutional assignment is complete."
            : "Assigned course access is currently unavailable."}
        </p>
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
