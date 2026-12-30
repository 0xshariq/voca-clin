import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminEmpty,
  AdminSection,
  formatDateTime,
  labelize,
  statusTone,
} from "@/features/admin/components/admin-ui";
import {
  openTrustSafetyCaseAction,
  recordStaffTrustSafetyReportAction,
  triageTrustSafetyReportAction,
} from "@/server/actions/admin/trust-safety-actions";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import {
  enforcementOperationLabels,
  trustSafetyCategoryLabels,
  trustSafetyReportCategories,
} from "@/server/modules/trust-safety";

export const metadata: Metadata = {
  title: "Trust & Safety | Platform Operations | VocaClin",
  description: "Report triage, investigations, enforcement and appeals.",
};

export const instant = false;

export default async function TrustSafetyPage(
  props: PageProps<"/admin/trust-safety">,
) {
  const searchParams = await props.searchParams;
  const context = await evaluateCurrentStaffAccess("trust_safety.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/trust-safety"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const runtime = await getPlatformOperationsRuntime();
  const [allReports, allCases, allDecisions, allAppeals] = await Promise.all([
    runtime.trustSafetyRepository.listReports(),
    runtime.trustSafetyRepository.listCases(),
    runtime.trustSafetyRepository.listDecisions(),
    runtime.trustSafetyRepository.listAppeals(),
  ]);
  const learner =
    typeof searchParams.learner === "string" ? searchParams.learner : null;
  const reports = allReports.filter(
    (r) =>
      !learner ||
      r.reporterUserId === learner ||
      r.subjectReference === learner,
  );
  const decisions = allDecisions.filter(
    (d) =>
      !learner ||
      d.subjectReference === learner ||
      d.affectedLearnerId === learner,
  );
  const appeals = allAppeals.filter(
    (a) => !learner || a.authenticatedAppellantId === learner,
  );
  const cases = allCases.filter(
    (c) =>
      !learner ||
      reports.some((r) => c.reportIds.includes(r.id)) ||
      decisions.some((d) => d.caseId === c.id) ||
      appeals.some((a) => a.caseId === c.id),
  );
  const received = reports.filter((report) => report.status === "received");
  const triaged = reports.filter((report) => report.status === "triaged");

  return (
    <AdminShell
      activeLabel="Trust & Safety"
      activePath="/admin/trust-safety"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Authenticated report intake, metadata-only evidence references, independent enforcement decisions and the 14-day appeal window."
        title="Trust & Safety"
      />
      <AdminFeedback searchParams={searchParams} />

      <div className="grid gap-6">
        <AdminSection
          description="Reports received from authenticated learners, authorized institution users or staff recording legitimate channels. No anonymous public reporting exists."
          title="Report intake queue"
        >
          {received.length === 0 && triaged.length === 0 ? (
            <AdminEmpty>No reports are waiting for triage.</AdminEmpty>
          ) : (
            <ul className="grid gap-3">
              {[...received, ...triaged].map((report) => (
                <li
                  className="rounded-lg border border-border px-3 py-3"
                  key={report.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {trustSafetyCategoryLabels[report.category]} ·{" "}
                      {labelize(report.source)}
                    </span>
                    <AdminBadge tone={statusTone(report.status)}>
                      {report.status}
                    </AdminBadge>
                  </div>
                  <p className="mt-1 text-sm">{report.summary}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Subject: {report.subjectReference} · recorded{" "}
                    {formatDateTime(report.createdAt)}
                  </p>
                  {has("trust_safety.triage") ? (
                    <div className="mt-2 flex flex-wrap gap-3">
                      {report.status === "received" ? (
                        <>
                          <form action={triageTrustSafetyReportAction}>
                            <input
                              name="returnTo"
                              type="hidden"
                              value="/admin/trust-safety"
                            />
                            <input
                              name="reportId"
                              type="hidden"
                              value={report.id}
                            />
                            <input
                              name="decision"
                              type="hidden"
                              value="dismiss"
                            />
                            <button
                              className="min-h-9 rounded-lg border border-border px-3 text-sm font-semibold"
                              type="submit"
                            >
                              Dismiss
                            </button>
                          </form>
                          <form action={triageTrustSafetyReportAction}>
                            <input
                              name="returnTo"
                              type="hidden"
                              value="/admin/trust-safety"
                            />
                            <input
                              name="reportId"
                              type="hidden"
                              value={report.id}
                            />
                            <input
                              name="decision"
                              type="hidden"
                              value="accept"
                            />
                            <button
                              className="min-h-9 rounded-lg border border-brand-teal px-3 text-sm font-semibold text-brand-teal"
                              type="submit"
                            >
                              Accept for case
                            </button>
                          </form>
                        </>
                      ) : null}
                      {report.status === "triaged" ? (
                        <form
                          action={openTrustSafetyCaseAction}
                          className="flex flex-wrap items-end gap-2"
                        >
                          <input
                            name="returnTo"
                            type="hidden"
                            value="/admin/trust-safety"
                          />
                          <input
                            name="reportId"
                            type="hidden"
                            value={report.id}
                          />
                          <label className="grid gap-1 text-sm">
                            Case title
                            <input
                              className="h-9 rounded-lg border border-input bg-background px-3"
                              name="title"
                              required
                            />
                          </label>
                          <button
                            className="min-h-9 rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                            type="submit"
                          >
                            Open case
                          </button>
                        </form>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection
          description="Appendix-only case history. Evidence is metadata and authorized references only; uploads remain closed (R08)."
          title="Cases"
        >
          {cases.length === 0 ? (
            <AdminEmpty>No Trust &amp; Safety cases are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-3">
              {cases.map((item) => (
                <li
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border px-3 py-3"
                  key={item.id}
                >
                  <div>
                    <Link
                      className="font-semibold text-brand-teal hover:underline"
                      href={`/admin/trust-safety/${item.id}`}
                    >
                      {item.title}
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Opened {formatDateTime(item.openedAt)} · investigator{" "}
                      {item.leadInvestigatorUserId ?? "unassigned"} ·{" "}
                      {item.evidenceReferences.length} evidence reference(s)
                    </p>
                  </div>
                  <AdminBadge tone={statusTone(item.status)}>
                    {item.status}
                  </AdminBadge>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <div className="grid gap-6 md:grid-cols-2">
          <AdminSection title="Enforcement decisions">
            {decisions.length === 0 ? (
              <AdminEmpty>No enforcement decisions are recorded.</AdminEmpty>
            ) : (
              <ul className="grid gap-2">
                {decisions.map((decision) => (
                  <li
                    className="rounded-lg border border-border px-3 py-2"
                    key={decision.id}
                  >
                    <p className="font-semibold">
                      {enforcementOperationLabels[decision.operation]}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Case {decision.caseId} · decided{" "}
                      {formatDateTime(decision.decidedAt)} · appeal window ends{" "}
                      {formatDateTime(
                        new Date(
                          decision.availableToAffectedPartyAt.getTime() +
                            14 * 24 * 60 * 60 * 1000,
                        ),
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
          <AdminSection
            description="Affected learners and authorized institutional representatives may appeal within 14 days of the decision becoming available."
            title="Appeals"
          >
            {appeals.length === 0 ? (
              <AdminEmpty>No appeals are recorded.</AdminEmpty>
            ) : (
              <ul className="grid gap-2">
                {appeals.map((appeal) => (
                  <li
                    className="rounded-lg border border-border px-3 py-2"
                    key={appeal.id}
                  >
                    <p className="font-semibold">
                      {labelize(appeal.filedByKind)} appeal ·{" "}
                      {appeal.status === "decided"
                        ? `${appeal.outcome} (${appeal.remediationStatus})`
                        : "awaiting independent decision"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Case {appeal.caseId} · filed{" "}
                      {formatDateTime(appeal.filedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
        </div>

        {has("trust_safety.triage") ? (
          <AdminSection
            description="Record a report received through a legitimate channel (for example a verified email or support conversation)."
            title="Record a staff-received report"
          >
            <form
              action={recordStaffTrustSafetyReportAction}
              className="grid gap-3"
            >
              <input
                name="returnTo"
                type="hidden"
                value="/admin/trust-safety"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Category
                  <select
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="category"
                  >
                    {trustSafetyReportCategories.map((category) => (
                      <option key={category} value={category}>
                        {trustSafetyCategoryLabels[category]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Subject reference
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="subjectReference"
                    required
                  />
                </label>
              </div>
              <label className="grid gap-1 text-sm">
                Summary
                <textarea
                  className="rounded-lg border border-input bg-background px-3 py-2"
                  name="summary"
                  required
                  rows={2}
                />
              </label>
              <button
                className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                type="submit"
              >
                Record report
              </button>
            </form>
          </AdminSection>
        ) : null}
      </div>
    </AdminShell>
  );
}
