import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/vocaclin/badge";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminEmpty,
  AdminSection,
  AdminStat,
  formatDateTime,
  statusTone,
} from "@/features/admin/components/admin-ui";
import { getAuditOversightRuntime } from "@/server/application/composition/audit-oversight";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { verifyAuditIntegrity } from "@/server/modules/audit-oversight";
import { accessReviewIsOverdue } from "@/server/modules/platform-operations";

export const metadata: Metadata = {
  title: "Operations Overview | Platform Operations | VocaClin",
  description: "Platform Operations overview, governance queues and oversight.",
};

export const instant = false;

export default async function AdminOverviewPage(props: PageProps<"/admin">) {
  const searchParams = await props.searchParams;
  const context = await evaluateCurrentStaffAccess("search.staff");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState outcome={context.outcome} signInRedirectPath="/admin" />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const runtime = await getPlatformOperationsRuntime();
  const audit = await getAuditOversightRuntime();
  const [
    staff,
    invitations,
    reviews,
    approvalRequests,
    grants,
    emergencyGrants,
    workItems,
    incidents,
    reports,
    cases,
    findings,
    flags,
    integrity,
  ] = await Promise.all([
    runtime.staff.listStaff(),
    runtime.staff.listInvitations(),
    runtime.staff.listAccessReviews(),
    runtime.approvals.list(),
    runtime.privilegedAccess.listGrants(),
    runtime.privilegedAccess.listEmergencyGrants(),
    runtime.operations.listWorkItems(),
    runtime.operations.listIncidents(),
    runtime.trustSafetyRepository.listReports(),
    runtime.trustSafetyRepository.listCases(),
    audit.findings.listFindings(),
    audit.findings.listReviewFlags(),
    verifyAuditIntegrity(audit.integrityDeps).catch(() => null),
  ]);

  const now = new Date();
  const has = (code: string) => capabilities.includes(code);
  const activeStaff = staff.filter((member) => member.status === "active");
  const pendingInvitations = invitations.filter(
    (invitation) =>
      invitation.status === "pending" &&
      invitation.expiresAt.getTime() > now.getTime(),
  );
  const pendingApprovals = approvalRequests.filter(
    (request) => request.status === "pending" && request.expiresAt > now,
  );
  const openCases = cases.filter((item) => item.status !== "closed");
  const openWork = workItems.filter((item) => item.status !== "done");
  const openIncidents = incidents.filter((item) => item.status !== "resolved");
  const overdueReviews = reviews.filter((review) =>
    accessReviewIsOverdue(review, now),
  );
  const openFlags = flags.filter((flag) => flag.status === "open");
  const unreviewedEmergency = emergencyGrants.filter(
    (grant) => grant.retrospectiveReview.status === "pending",
  );

  return (
    <AdminShell
      activeLabel="Operations Overview"
      activePath="/admin"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Governance queues, oversight and operational health for your assigned capabilities."
        title="Operations Overview"
      />
      <AdminFeedback searchParams={searchParams} />

      {integrity && !integrity.valid ? (
        <div
          className="mb-6 rounded-xl border border-coral/50 bg-coral/10 px-4 py-3 text-sm text-foreground"
          role="alert"
        >
          <p className="font-semibold">
            Audit integrity cannot be established.
          </p>
          <p className="mt-1">
            Failure codes:{" "}
            {integrity.failures.map((failure) => failure.code).join(", ")}.
            Critical and high-impact operations whose integrity guarantees
            cannot be established are blocked pending independently verified
            resolution.
          </p>
        </div>
      ) : null}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminStat
          hint="Active staff accounts"
          label="Staff"
          value={has("staff.read") ? activeStaff.length : "Restricted"}
        />
        <AdminStat
          hint="Awaiting independent decision"
          label="Pending approvals"
          value={has("approvals.read") ? pendingApprovals.length : "Restricted"}
        />
        <AdminStat
          hint="Cases not yet closed"
          label="Open cases"
          value={has("trust_safety.read") ? openCases.length : "Restricted"}
        />
        <AdminStat
          hint="Operational tasks not done"
          label="Open work items"
          value={
            has("operations.read") || has("operations.manage")
              ? openWork.length
              : "Restricted"
          }
        />
      </div>

      <div className="grid gap-6">
        <AdminSection
          description="Items that require review or independent verification."
          title="Outstanding governance"
        >
          {overdueReviews.length === 0 &&
          openFlags.length === 0 &&
          unreviewedEmergency.length === 0 &&
          openIncidents.length === 0 ? (
            <AdminEmpty>
              No overdue access reviews, unreviewed emergency access, open
              review flags or open platform incidents are recorded.
            </AdminEmpty>
          ) : (
            <ul className="grid gap-3">
              {overdueReviews.map((review) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                  key={review.id}
                >
                  <span>
                    Access review overdue: {review.title} (
                    {review.periodQuarter} {review.periodYear})
                  </span>
                  <Badge tone="warning">Overdue review</Badge>
                </li>
              ))}
              {unreviewedEmergency.map((grant) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                  key={grant.id}
                >
                  <span>
                    Emergency access retrospective review pending — due{" "}
                    {formatDateTime(grant.retrospectiveReview.dueAt)}
                  </span>
                  <Badge tone="warning">Unreviewed emergency access</Badge>
                </li>
              ))}
              {openFlags.slice(0, 8).map((flag) => (
                <li
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border px-3 py-2"
                  key={flag.id}
                >
                  <span>{flag.summary}</span>
                  <Badge tone={statusTone(flag.status)}>{flag.trigger}</Badge>
                </li>
              ))}
              {openIncidents.slice(0, 8).map((incident) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                  key={incident.id}
                >
                  <span>
                    {incident.severity} incident: {incident.title}
                  </span>
                  <Badge tone={statusTone(incident.status)}>
                    {incident.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <div className="grid gap-6 md:grid-cols-2">
          <AdminSection
            description="Workspace shortcuts permitted for your effective capabilities."
            title="Workspaces"
          >
            <div className="flex flex-wrap gap-3 text-sm font-semibold text-brand-teal">
              {has("approvals.read") ? (
                <Link href="/admin/approvals">Approval Center →</Link>
              ) : null}
              {has("staff.read") ? (
                <Link href="/admin/users">Staff governance →</Link>
              ) : null}
              {has("trust_safety.read") ? (
                <Link href="/admin/trust-safety">Trust &amp; Safety →</Link>
              ) : null}
              {has("audit.read") ? (
                <Link href="/admin/audit">Audit &amp; Oversight →</Link>
              ) : null}
              {has("analytics.read") ? (
                <Link href="/admin/analytics">Analytics →</Link>
              ) : null}
              {has("settings.read") ? (
                <Link href="/admin/settings">Staff &amp; Settings →</Link>
              ) : null}
            </div>
          </AdminSection>
          <AdminSection
            description="Read-only oversight status. There is no live service status or AI monitoring in Release 1."
            title="System health and oversight"
          >
            <dl className="grid gap-2">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Audit integrity</dt>
                <dd>
                  {integrity === null
                    ? "Not verified in this request"
                    : integrity.valid
                      ? `Verified through sequence ${integrity.lastVerifiedSequence}`
                      : "Integrity failure recorded"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Signed checkpoints</dt>
                <dd>
                  {integrity?.lastCheckpointId ? "Available" : "None recorded"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Open findings</dt>
                <dd>
                  {has("audit.read")
                    ? findings.filter(
                        (finding) => finding.status !== "resolved",
                      ).length
                    : "Restricted"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Pending invitations</dt>
                <dd>
                  {has("staff.read") ? pendingInvitations.length : "Restricted"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Open reports</dt>
                <dd>
                  {has("trust_safety.read")
                    ? reports.filter((report) => report.status === "received")
                        .length
                    : "Restricted"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Active access grants</dt>
                <dd>
                  {has("approvals.read")
                    ? grants.filter(
                        (grant) =>
                          grant.status === "active" && grant.expiresAt > now,
                      ).length
                    : "Restricted"}
                </dd>
              </div>
            </dl>
          </AdminSection>
        </div>
      </div>
    </AdminShell>
  );
}
