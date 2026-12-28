import type { Metadata } from "next";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminEmpty,
  AdminSection,
  AdminStat,
} from "@/features/admin/components/admin-ui";
import { getReportingRuntime } from "@/server/application/composition/reporting";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { minimumAnalyticsCohortSize } from "@/server/modules/platform-operations";

export const metadata: Metadata = {
  title: "Analytics & Reporting | Platform Operations | VocaClin",
  description: "Aggregated platform analytics within role scope.",
};

export const instant = false;

export default async function AdminAnalyticsPage() {
  const context = await evaluateCurrentStaffAccess("analytics.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/analytics"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const reporting = await getReportingRuntime();
  const metrics = await reporting.sources.platform.getPlatformMetrics();

  return (
    <AdminShell
      activeLabel="Analytics & Reporting"
      activePath="/admin/analytics"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Aggregate-only platform analytics for authorized roles. Support Specialists do not receive this workspace. Individual-level learner reports require the approved privileged learner-data access workflow."
        title="Analytics &amp; Reporting"
      />
      <div className="grid gap-6">
        <AdminSection
          description="Previously approved platform-wide operational totals. These counts never expose personal learner records."
          title="Platform totals"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <AdminStat label="Organizations" value={metrics.organizations} />
            <AdminStat
              label="Accepted memberships"
              value={metrics.acceptedMemberships}
            />
            <AdminStat label="Cohorts" value={metrics.cohorts} />
            <AdminStat label="Assignments" value={metrics.assignments} />
            <AdminStat
              label="Institutional enrolments"
              value={metrics.institutionalEnrolments}
            />
            <AdminStat
              label="Institutional completions"
              value={metrics.institutionalCompletions}
            />
            <AdminStat
              label="Examination attempts"
              value={metrics.examinationAttempts}
            />
            <AdminStat
              label="VocaClin completion records"
              value={metrics.vocaclinCredentialsIssued}
            />
          </div>
        </AdminSection>
        <AdminSection title="Granular breakdowns and privacy threshold">
          <AdminEmpty>
            Granular breakdown cells smaller than {minimumAnalyticsCohortSize}{" "}
            individuals are suppressed as insufficient data, and no new granular
            demographics are introduced. Exports, PDF, CSV, bulk downloads and
            external sharing remain denied at the backend.
          </AdminEmpty>
        </AdminSection>
      </div>
    </AdminShell>
  );
}
