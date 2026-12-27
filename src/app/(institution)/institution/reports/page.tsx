import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/vocaclin/badge";
import { Button } from "@/components/vocaclin/button";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import { CohortReport } from "@/features/reporting/components/cohort-report";
import { InstitutionLearnerReport } from "@/features/reporting/components/learner-progress-report";
import { ReportFilters } from "@/features/reporting/components/report-filters";
import { reportExportAttemptAction } from "@/server/actions/organizations/report-export-attempt";
import { getReportingRuntime } from "@/server/application/composition/reporting";
import { loadInstitutionMembership } from "@/server/application/institution-context";
import { canPerformReportOperation } from "@/server/modules/reporting";

export const metadata: Metadata = {
  title: "Reports | VocaClin Institution",
  description:
    "Organization-scoped institutional learner and cohort reports. View-only in Release 1.",
};
export const instant = false;

function singleValue(value: string | string[] | undefined): string | null {
  const resolved = Array.isArray(value) ? value[0] : value;
  if (typeof resolved !== "string") return null;
  const trimmed = resolved.trim();
  return trimmed.length ? trimmed : null;
}

export default async function InstitutionReportsPage({
  searchParams,
}: PageProps<"/institution/reports">) {
  const params = await searchParams;
  const { membership, organization, organizationId } =
    await loadInstitutionMembership({
      organizationId: params.organizationId,
      path: "/institution/reports",
    });
  const navigation = buildInstitutionNavigation({
    organizationId,
    membership,
    activeLabel: "Reports",
  });
  const canView = canPerformReportOperation(membership.roles, "view");
  const query = `organizationId=${encodeURIComponent(organizationId)}`;
  if (!canView) {
    return (
      <InstitutionShell activeLabel="Reports" navigation={navigation}>
        <main
          className="site-container flex flex-col gap-8 py-8 md:py-10"
          id="main-content"
          tabIndex={-1}
        >
          <Link
            className="text-sm font-medium text-primary hover:underline"
            href={`/institution?${query}`}
          >
            {organization.name}
          </Link>
          <PageHeading
            eyebrow={organization.name}
            title="Reports are restricted"
            description="Your organization role does not include report viewing. Evaluators and learners cannot access institution learner or cohort reports."
          />
          <section className="rounded-2xl border border-border bg-card p-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Report access is evaluated on every request from your active
              organization membership. Ask an organization owner or admin if you
              need report access for your role.
            </p>
          </section>
        </main>
      </InstitutionShell>
    );
  }
  const reporting = await getReportingRuntime();
  const [cohorts, acceptedLearners] = await Promise.all([
    reporting.listCohorts(organizationId),
    reporting.listAcceptedLearners(organizationId),
  ]);
  const cohortId = singleValue(params.cohortId);
  const learnerId = singleValue(params.learnerId);
  const invalidCohort =
    cohortId !== null && !cohorts.some((cohort) => cohort.id === cohortId);
  const invalidLearner =
    learnerId !== null && !acceptedLearners.includes(learnerId);
  const invalidFilter = invalidCohort || invalidLearner;

  const cohortReport =
    !invalidFilter && cohortId
      ? await reporting.getCohortReport({
          organizationId,
          actorRoles: membership.roles,
          cohortId,
        })
      : null;
  const learnerReport = !invalidFilter
    ? await reporting.getInstitutionLearnerReport({
        organizationId,
        actorRoles: membership.roles,
        cohortId,
        learnerId,
      })
    : null;
  const cohortOptions = cohorts.map((cohort) => ({
    id: cohort.id,
    label: cohort.name,
  }));
  const learnerOptions = acceptedLearners
    .slice()
    .sort()
    .map((id) => ({ id, label: `Learner ${id.slice(-6)}` }));
  return (
    <InstitutionShell activeLabel="Reports" navigation={navigation}>
      <main
        className="site-container flex flex-col gap-8 py-8 md:py-10"
        id="main-content"
        tabIndex={-1}
      >
        <Link
          className="text-sm font-medium text-primary hover:underline"
          href="/institution"
        >
          All organizations
        </Link>
        <PageHeading
          eyebrow={organization.name}
          title="Reports"
          description="Organization-scoped learner and cohort reporting built from authoritative learning and examination records."
          action={<Badge tone="info">View only</Badge>}
        />
        {params.error === "restricted-export" ? (
          <output className="rounded-lg border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground">
            Download, export and external sharing are not available in this
            release. The request was rejected on the server and recorded.
          </output>
        ) : null}
        {params.error === "invalid" ? (
          <output className="rounded-lg border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground">
            The report request was invalid. Choose a cohort or learner from the
            lists below.
          </output>
        ) : null}
        <ReportFilters
          organizationId={organizationId}
          cohorts={cohortOptions}
          learners={learnerOptions}
          cohortId={invalidCohort ? null : cohortId}
          learnerId={invalidLearner ? null : learnerId}
        />
        {invalidFilter ? (
          <output className="rounded-lg border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground">
            {invalidCohort
              ? "That cohort is not available in this organization."
              : "That learner is not an active learner member of this organization."}{" "}
            Clear the filter or choose an available option.
          </output>
        ) : null}
        {!invalidFilter && learnerReport?.status === "denied" ? (
          <output className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
            The learner report is not available for your role.
          </output>
        ) : null}
        {!invalidFilter && learnerReport?.status === "unavailable" ? (
          <output className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
            No authorized report data is available for the selected filters.
          </output>
        ) : null}
        {!invalidFilter && learnerReport?.status === "ok" ? (
          <section aria-label="Learner report" className="grid gap-4">
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Learner report
            </h2>
            <InstitutionLearnerReport report={learnerReport} />
          </section>
        ) : null}
        {cohortReport ? (
          <section aria-label="Cohort report" className="grid gap-4">
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Cohort report
            </h2>
            {cohortReport.status === "ok" ? (
              <CohortReport report={cohortReport} />
            ) : cohortReport.status === "denied" ? (
              <p className="text-sm text-muted-foreground">
                Cohort reporting is not available for your role.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                That cohort is not available in this organization.
              </p>
            )}
          </section>
        ) : null}
        <section
          aria-label="Restricted report actions"
          className="grid gap-3 rounded-2xl border border-border bg-card p-5 md:p-6"
        >
          <div>
            <h2 className="font-heading text-lg font-semibold text-foreground">
              Download, export and sharing
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Viewing is the only report permission enabled in Release 1. There
              are no file downloads, spreadsheet exports, scheduled delivery or
              public report links.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {(
              [
                { operation: "download", label: "Download report" },
                { operation: "export", label: "Export data" },
                { operation: "external_share", label: "Share externally" },
              ] as const
            ).map(({ operation, label }) => (
              <form action={reportExportAttemptAction} key={operation}>
                <input
                  type="hidden"
                  name="organizationId"
                  value={organizationId}
                />
                <input type="hidden" name="operation" value={operation} />
                <input
                  type="hidden"
                  name="reportKind"
                  value={cohortId ? "cohort" : "institution_learner"}
                />
                <Button type="submit" variant="outline">
                  {label} (unavailable)
                </Button>
              </form>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border border-border bg-card p-5 md:p-6">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            Report boundaries
          </h2>
          <ul className="mt-3 grid list-disc gap-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>
              Reports exclude personal enrolments, goals, practice, personal
              examination attempts, credentials, answer keys and raw responses.
            </li>
            <li>
              Only raw counts and explicit numerator/denominator statements are
              shown; no percentages, rankings or weighted indicators.
            </li>
            <li>
              Removing a learner from the organization or cohort removes them
              from active reports while historical records remain retained.
            </li>
          </ul>
        </section>
      </main>
    </InstitutionShell>
  );
}
