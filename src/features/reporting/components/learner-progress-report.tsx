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
import type { InstitutionLearnerReportResult } from "@/server/modules/reporting";

type OkLearnerReport = Extract<
  InstitutionLearnerReportResult,
  { status: "ok" }
>;

const stateLabel: Record<string, string> = {
  active: "In progress",
  completed: "Completed",
  withdrawn: "Withdrawn",
  submitted: "Submitted",
  expired: "Deadline-submitted",
  frozen: "Frozen",
};

const attemptTone = (status: string) => {
  if (status === "submitted" || status === "expired") return "success" as const;
  if (status === "frozen") return "critical" as const;
  return "info" as const;
};

export function InstitutionLearnerReport({
  report,
}: {
  report: OkLearnerReport;
}) {
  if (report.learners.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
        <h2 className="font-heading text-lg text-foreground">
          No learners in this report scope
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          No active learner members match the selected filters. Personal
          learning data is never included in institutional reports.
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-6">
      <p className="text-sm leading-relaxed text-muted-foreground">
        Institution-scoped report of institutional enrolments and assigned
        examinations only. Answer keys, raw responses, personal learning, goals
        and credentials are excluded. Deadlines use {ASSIGNMENT_TIME_ZONE_LABEL}
        .
      </p>
      {report.learners.map((learner) => (
        <Card key={learner.learnerUserId}>
          <CardHeader>
            <CardTitle>{learner.name}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            <section aria-label="Course enrolments" className="grid gap-3">
              <h3 className="text-sm font-semibold text-foreground">
                Institutional course enrolments ({learner.enrolments.length})
              </h3>
              {learner.enrolments.length ? (
                <ul className="list-none divide-y divide-border p-0">
                  {learner.enrolments.map((enrolment) => (
                    <li
                      key={enrolment.enrolmentId}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div>
                        <p className="font-medium text-foreground">
                          {enrolment.curriculumTitle ?? "Course"} · version{" "}
                          {enrolment.curriculumVersion}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {enrolment.assignmentTitle
                            ? `Assignment: ${enrolment.assignmentTitle}`
                            : "No assignment reference"}
                          {enrolment.dueAt
                            ? ` · Due ${formatKolkataDate(enrolment.dueAt)} (${ASSIGNMENT_TIME_ZONE_LABEL})`
                            : ""}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Required activities: {enrolment.completedCount} of{" "}
                          {enrolment.requiredCount} completed
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {enrolment.pastDue && enrolment.status === "active" ? (
                          <Badge tone="warning">Past due</Badge>
                        ) : null}
                        <Badge
                          tone={
                            enrolment.status === "completed"
                              ? "success"
                              : enrolment.status === "withdrawn"
                                ? "neutral"
                                : "info"
                          }
                        >
                          {stateLabel[enrolment.status]}
                        </Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No institutional course enrolments in scope.
                </p>
              )}
            </section>
            <section aria-label="Examination attempts" className="grid gap-3">
              <h3 className="text-sm font-semibold text-foreground">
                Assigned examination attempts ({learner.attempts.length})
              </h3>
              {learner.attempts.length ? (
                <ul className="list-none divide-y divide-border p-0">
                  {learner.attempts.map((attempt) => (
                    <li
                      key={attempt.attemptId}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div>
                        <p className="font-medium text-foreground">
                          {attempt.examinationTitle}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {attempt.assignmentTitle
                            ? `Assignment: ${attempt.assignmentTitle}`
                            : "Assignment reference unavailable"}
                          {attempt.submittedAt
                            ? ` · Submitted ${formatKolkataDate(attempt.submittedAt)}`
                            : ""}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Evaluation:{" "}
                          {attempt.evaluationStatus === "released"
                            ? `Released — ${attempt.correctItems ?? 0} of ${attempt.evaluatedItems ?? 0} objective responses correct`
                            : attempt.evaluationStatus === "pending"
                              ? "Pending"
                              : "Not yet evaluated"}
                        </p>
                      </div>
                      <Badge tone={attemptTone(attempt.status)}>
                        {stateLabel[attempt.status]}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No institutional examination attempts in scope.
                </p>
              )}
            </section>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
