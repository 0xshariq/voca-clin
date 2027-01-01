import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Badge } from "@/components/vocaclin/badge";
import { buttonVariants } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getReportingRuntime } from "@/server/application/composition/reporting";
import {
  ASSIGNMENT_TIME_ZONE_LABEL,
  formatKolkataDate,
} from "@/server/modules/organizations/domain/assignment/deadline-zone";

export const metadata: Metadata = {
  title: "My results | VocaClin",
  description:
    "Your personal and institutional course progress, assessment results and completion records.",
};
export const instant = false;

const enrolmentStatusLabel: Record<string, string> = {
  active: "In progress",
  completed: "Completed",
  withdrawn: "Withdrawn",
};

const attemptStatusLabel: Record<string, string> = {
  active: "In progress",
  submitted: "Submitted",
  expired: "Deadline-submitted",
  frozen: "Frozen",
};

export default async function LearnerResultsPage() {
  await connection();
  const learner = await getCurrentLearner();
  if (!learner)
    redirect(`/sign-in?redirect_url=${encodeURIComponent("/learn/results")}`);
  const reporting = await getReportingRuntime();
  const report = await reporting.getLearnerProgressReport(learner.actor.userId);
  const enrolments = [...report.enrolments].sort(
    (first, second) => second.enrolledAt.getTime() - first.enrolledAt.getTime(),
  );
  const attempts = [...report.attempts].sort(
    (first, second) => second.startedAt.getTime() - first.startedAt.getTime(),
  );
  return (
    <LearnerLearningShell activePath="/learn/assessments">
      <Link
        className="mb-6 inline-block text-sm font-medium text-brand-teal hover:underline"
        href="/learn/assessments"
      >
        Assessments
      </Link>
      <PageHeading
        title="My results"
        description="Your own retained personal and institutional learning history. Institutional participation is labelled with its organization; personal learning stays private from institutions."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Course enrolments</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {report.summary.totalEnrolments}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {report.summary.activeEnrolments} in progress ·{" "}
            {report.summary.completedEnrolments} completed
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Required activities</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {report.summary.requiredActivitiesCompleted} of{" "}
              {report.summary.requiredActivitiesTotal}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Completed required activities out of the total across your
            enrolments. Counts describe activity, not language ability.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>VocaClin completion records</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {report.completionRecords.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Completion of specific VocaClin course versions only — never
            proficiency or an official qualification.
          </CardContent>
        </Card>
      </div>

      <section aria-label="Course enrolments" className="mt-8 grid gap-4">
        <h2 className="font-heading text-xl font-semibold text-foreground">
          Course enrolments
        </h2>
        {enrolments.length ? (
          <Card>
            <CardContent>
              <ul className="divide-y divide-border">
                {enrolments.map((enrolment) => {
                  const pastDue =
                    enrolment.status === "active" &&
                    enrolment.dueAt !== null &&
                    Date.now() > enrolment.dueAt.getTime();
                  const contextLabel = enrolment.organizationName
                    ? `${enrolment.organizationName} · Institution assignment`
                    : "Personal enrolment";
                  return (
                    <li
                      className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                      key={enrolment.enrolmentId}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">
                            {enrolment.curriculumTitle ?? "Course"} · version{" "}
                            {enrolment.curriculumVersion}
                          </span>
                          <Badge
                            tone={
                              enrolment.context === "institution"
                                ? "info"
                                : "neutral"
                            }
                          >
                            {contextLabel}
                          </Badge>
                          {pastDue ? (
                            <Badge tone="warning">Past due</Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Required activities: {enrolment.completedCount} of{" "}
                          {enrolment.requiredCount} completed
                          {enrolment.dueAt
                            ? ` · Due ${formatKolkataDate(enrolment.dueAt)} end of day (${ASSIGNMENT_TIME_ZONE_LABEL})`
                            : ""}
                        </p>
                        {enrolment.completedAt ? (
                          <p className="text-sm text-muted-foreground">
                            Completed {formatKolkataDate(enrolment.completedAt)}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          tone={
                            enrolment.status === "completed"
                              ? "success"
                              : enrolment.status === "withdrawn"
                                ? "neutral"
                                : "info"
                          }
                        >
                          {enrolmentStatusLabel[enrolment.status]}
                        </Badge>
                        <Link
                          className={buttonVariants({
                            size: "sm",
                            variant: "outline",
                          })}
                          href={`/learn/courses/${encodeURIComponent(enrolment.curriculumId)}?version=${enrolment.curriculumVersion}`}
                        >
                          Open course
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
            No course enrolments yet. Explore the catalogue or wait for an
            institution assignment.
          </p>
        )}
      </section>

      <section aria-label="Assessment attempts" className="mt-8 grid gap-4">
        <h2 className="font-heading text-xl font-semibold text-foreground">
          Assessment attempts
        </h2>
        {attempts.length ? (
          <Card>
            <CardContent>
              <ul className="divide-y divide-border">
                {attempts.map((attempt) => {
                  const contextLabel = attempt.organizationName
                    ? `${attempt.organizationName} · Institution assignment`
                    : "Personal assessment";
                  return (
                    <li
                      className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                      key={attempt.attemptId}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">
                            {attempt.examinationTitle}
                          </span>
                          <Badge
                            tone={
                              attempt.context === "institution"
                                ? "info"
                                : "neutral"
                            }
                          >
                            {contextLabel}
                          </Badge>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Started {formatKolkataDate(attempt.startedAt)}
                          {attempt.submittedAt
                            ? ` · Submitted ${formatKolkataDate(attempt.submittedAt)}`
                            : ""}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {attempt.evaluation?.status === "released"
                            ? `Released result: ${attempt.evaluation.correctItems ?? 0} of ${attempt.evaluation.evaluatedItems ?? 0} objective responses correct`
                            : attempt.evaluation?.status === "pending"
                              ? "Evaluation pending"
                              : attempt.status === "active"
                                ? "Attempt in progress"
                                : attempt.status === "frozen"
                                  ? "Access ended — attempt frozen without submission"
                                  : "Not yet evaluated"}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          tone={
                            attempt.status === "frozen"
                              ? "critical"
                              : attempt.status === "active"
                                ? "info"
                                : "success"
                          }
                        >
                          {attemptStatusLabel[attempt.status]}
                        </Badge>
                        {attempt.status === "active" ? (
                          <Link
                            className={buttonVariants({
                              size: "sm",
                              variant: "outline",
                            })}
                            href={`/learn/assessments/${encodeURIComponent(attempt.examinationId)}/attempts/${encodeURIComponent(attempt.attemptId)}`}
                          >
                            Continue attempt
                          </Link>
                        ) : attempt.status === "frozen" ? null : (
                          <Link
                            className={buttonVariants({
                              size: "sm",
                              variant: "outline",
                            })}
                            href={`/learn/assessments/results/${encodeURIComponent(attempt.attemptId)}`}
                          >
                            View result
                          </Link>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
            No assessment attempts yet.
          </p>
        )}
      </section>

      <section aria-label="Completion records" className="mt-8 grid gap-4">
        <h2 className="font-heading text-xl font-semibold text-foreground">
          VocaClin completion records
        </h2>
        {report.completionRecords.length ? (
          <Card>
            <CardContent>
              <ul className="divide-y divide-border">
                {report.completionRecords.map((record) => (
                  <li
                    className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    key={record.credentialId}
                  >
                    <Link
                      className="font-medium text-foreground underline-offset-4 hover:underline"
                      href={`/learn/credentials/${encodeURIComponent(record.credentialId)}`}
                    >
                      {record.displayTitle}
                    </Link>
                    <span className="text-sm text-muted-foreground">
                      {record.status} · Issued{" "}
                      {formatKolkataDate(record.issuedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
            No completion records yet. A record confirms completion of a
            specific VocaClin course version and is not a proficiency or
            official qualification.{" "}
            <Link
              className="font-semibold text-brand-teal hover:underline"
              href="/learn/credentials"
            >
              View credentials
            </Link>
          </p>
        )}
      </section>
    </LearnerLearningShell>
  );
}
