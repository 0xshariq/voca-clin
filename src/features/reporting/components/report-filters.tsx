import { Button } from "@/components/vocaclin/button";

export type ReportFilterOption = Readonly<{ id: string; label: string }>;

export function ReportFilters({
  organizationId,
  cohorts,
  learners,
  cohortId,
  learnerId,
}: {
  organizationId: string;
  cohorts: readonly ReportFilterOption[];
  learners: readonly ReportFilterOption[];
  cohortId: string | null;
  learnerId: string | null;
}) {
  return (
    <form
      action="/institution/reports"
      className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      method="get"
    >
      <input type="hidden" name="organizationId" value={organizationId} />
      <label className="flex flex-col gap-2 text-sm font-medium text-foreground">
        Cohort
        <select
          className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
          defaultValue={cohortId ?? ""}
          name="cohortId"
        >
          <option value="">All cohorts</option>
          {cohorts.map((cohort) => (
            <option key={cohort.id} value={cohort.id}>
              {cohort.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium text-foreground">
        Learner
        <select
          className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
          defaultValue={learnerId ?? ""}
          name="learnerId"
        >
          <option value="">All active learners</option>
          {learners.map((learner) => (
            <option key={learner.id} value={learner.id}>
              {learner.label}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit">View report</Button>
    </form>
  );
}
