import { Badge } from "@/components/vocaclin/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import {
  ASSIGNMENT_TIME_ZONE_LABEL,
  formatKolkataDate,
} from "@/server/modules/organizations";
import type { CohortReportResult } from "@/server/modules/reporting";

type OkCohortReport = Extract<CohortReportResult, { status: "ok" }>;

const statusTone = {
  draft: "neutral",
  published: "success",
  cancelled: "critical",
} as const;

export function CohortReport({ report }: { report: OkCohortReport }) {
  const { cohort, ratios, assignments } = report;
  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{cohort.name}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm leading-relaxed">
          <p className="text-muted-foreground">
            Raw counts only. No percentages, rankings or weighted indicators.
            Deadlines are shown in {ASSIGNMENT_TIME_ZONE_LABEL}.
          </p>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">Accepted cohort members</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.acceptedMembers}
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">Assigned learners</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.assignedLearners}
              </dd>
              <dd className="text-xs text-muted-foreground">
                {ratios["institution.assigned_learners"] ?? "0 of 0"} active
                learners
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">Enrolled learners</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.enrolledLearners}
              </dd>
              <dd className="text-xs text-muted-foreground">
                {ratios["institution.enrolled_learners"] ?? "0 of 0"} active
                learners
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">Completed enrolments</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.completedEnrolments}
              </dd>
              <dd className="text-xs text-muted-foreground">
                {ratios["institution.completed_enrolments"] ?? "0 of 0"}{" "}
                enrolments
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">In-progress enrolments</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.inProgressEnrolments}
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">Past-due enrolments</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.pastDueEnrolments}
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">Submitted attempts</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.submittedAttempts}
              </dd>
              <dd className="text-xs text-muted-foreground">
                {ratios["institution.submitted_attempts"] ?? "0 of 0"} attempts
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">
                Deadline-submitted attempts
              </dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.deadlineSubmittedAttempts}
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">Frozen attempts</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.frozenAttempts}
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">Pending evaluations</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.pendingEvaluations}
              </dd>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <dt className="text-muted-foreground">Released evaluations</dt>
              <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">
                {cohort.releasedEvaluations}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Assignments targeting this cohort</CardTitle>
        </CardHeader>
        <CardContent>
          {assignments.length ? (
            <ul className="list-none divide-y divide-border p-0">
              {assignments.map((assignment) => (
                <li
                  key={assignment.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {assignment.title || "Untitled assignment"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {assignment.resourceModule === "curriculum"
                        ? "Course"
                        : "Examination"}
                      {assignment.resourceTitle
                        ? ` · ${assignment.resourceTitle}`
                        : ""}{" "}
                      · {assignment.targetedLearners} targeted{" "}
                      {assignment.targetedLearners === 1
                        ? "learner"
                        : "learners"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {assignment.dueAt ? (
                      <span className="text-xs text-muted-foreground">
                        Due {formatKolkataDate(assignment.dueAt)} (
                        {ASSIGNMENT_TIME_ZONE_LABEL})
                      </span>
                    ) : null}
                    <Badge tone={statusTone[assignment.status]}>
                      {assignment.status}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No assignments target this cohort yet. Create a cohort-targeted
              assignment to collect participation data.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
