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
  createAuditFindingAction,
  generateAuditCheckpointAction,
  verifyAuditIntegrityAction,
} from "@/server/actions/admin/audit-actions";
import { getAuditOversightRuntime } from "@/server/application/composition/audit-oversight";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import {
  auditCategoryLabels,
  auditFindingSeverities,
  categorizeAuditAction,
  verifyAuditIntegrity,
} from "@/server/modules/audit-oversight";

export const metadata: Metadata = {
  title: "Audit & Oversight | Platform Operations | VocaClin",
  description:
    "Audit records, signed checkpoints, integrity verification and findings.",
};

export const instant = false;

export default async function AdminAuditPage(props: PageProps<"/admin/audit">) {
  const searchParams = await props.searchParams;
  const context = await evaluateCurrentStaffAccess("audit.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/audit"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const audit = await getAuditOversightRuntime();
  const [records, checkpoints, findings, flags, report] = await Promise.all([
    audit.records.listFrom(1),
    audit.checkpoints.list(),
    audit.findings.listFindings(),
    audit.findings.listReviewFlags(),
    verifyAuditIntegrity(audit.integrityDeps).catch(() => null),
  ]);
  const recentRecords = [...records].reverse().slice(0, 25);
  const canVerify = has("audit.integrity.manage");
  const canFindings = has("audit.findings.manage");

  return (
    <AdminShell
      activeLabel="Audit & Oversight"
      activePath="/admin/audit"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Append-only audit history, Ed25519 signed checkpoints, private external anchors, freeze-closed verification and independent oversight. Audit entries are never editable or deletable here."
        title="Audit &amp; Oversight"
      />
      <AdminFeedback searchParams={searchParams} />

      <div className="grid gap-6">
        <AdminSection
          action={
            <div className="flex flex-wrap gap-2">
              {canVerify ? (
                <>
                  <form action={generateAuditCheckpointAction}>
                    <input name="returnTo" type="hidden" value="/admin/audit" />
                    <button
                      className="min-h-9 rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                      type="submit"
                    >
                      Generate signed checkpoint
                    </button>
                  </form>
                  <form action={verifyAuditIntegrityAction}>
                    <input name="returnTo" type="hidden" value="/admin/audit" />
                    <button
                      className="min-h-9 rounded-lg border border-border px-3 text-sm font-semibold"
                      type="submit"
                    >
                      Verify integrity now
                    </button>
                  </form>
                </>
              ) : null}
            </div>
          }
          title="Integrity status"
        >
          <dl className="grid gap-2">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Hash chain</dt>
              <dd>
                {report === null
                  ? "Not checked in this request"
                  : report.valid
                    ? `Valid through sequence ${report.lastVerifiedSequence}`
                    : "INVALID — fail-closed"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Signed checkpoints</dt>
              <dd>{checkpoints.length}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                External anchors configured
              </dt>
              <dd>
                {audit.anchorsConfigured
                  ? "Private Blob storage"
                  : "Not configured"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                Manual / scheduled cadence
              </dt>
              <dd>
                Manual authorized generation is available; hourly scheduled
                generation requires an approved production scheduler.
              </dd>
            </div>
            {report && !report.valid ? (
              <div className="rounded-lg border border-coral/50 bg-coral/10 px-3 py-2">
                {report.failures.map((failure) => (
                  <p key={`${failure.code}:${failure.checkpointId ?? ""}`}>
                    {failure.code}: {failure.message}
                  </p>
                ))}
              </div>
            ) : null}
          </dl>
        </AdminSection>

        <AdminSection
          description="A review flag is not an enforcement decision. Repeated events are deduplicated without losing audit history."
          title="Review flags"
        >
          {flags.length === 0 ? (
            <AdminEmpty>No automatic review flags have been raised.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {flags.slice(0, 10).map((flag) => (
                <li
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border px-3 py-2"
                  key={flag.id}
                >
                  <span>
                    {flag.summary}
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(flag.createdAt)} · trigger {flag.trigger}
                    </span>
                  </span>
                  <AdminBadge tone={statusTone(flag.status)}>
                    {flag.status}
                  </AdminBadge>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection
          description="Findings recorded manually or opened from integrity failures. Corrective-action verification is an independent Auditor operation."
          title="Findings and corrective actions"
        >
          {findings.length === 0 ? (
            <AdminEmpty>No audit findings are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-3">
              {findings.map((finding) => (
                <li
                  className="rounded-lg border border-border px-3 py-3"
                  key={finding.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      className="font-semibold text-brand-teal hover:underline"
                      href={`/admin/audit/findings/${finding.id}`}
                    >
                      {finding.title}
                    </Link>
                    <div className="flex gap-2">
                      <AdminBadge tone={statusTone(finding.severity)}>
                        {finding.severity}
                      </AdminBadge>
                      <AdminBadge tone={statusTone(finding.status)}>
                        {finding.status}
                      </AdminBadge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {labelize(finding.source)} · created{" "}
                    {formatDateTime(finding.createdAt)} ·{" "}
                    {finding.correctiveActions.length} corrective action(s)
                  </p>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        {canFindings ? (
          <AdminSection title="Create audit finding">
            <form action={createAuditFindingAction} className="grid gap-3">
              <input name="returnTo" type="hidden" value="/admin/audit" />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Title
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="title"
                    required
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Severity
                  <select
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="severity"
                  >
                    {auditFindingSeverities.map((severity) => (
                      <option key={severity} value={severity}>
                        {severity}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="grid gap-1 text-sm">
                Description
                <textarea
                  className="rounded-lg border border-input bg-background px-3 py-2"
                  name="description"
                  required
                  rows={2}
                />
              </label>
              <button
                className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                type="submit"
              >
                Record finding
              </button>
            </form>
          </AdminSection>
        ) : null}

        <AdminSection
          description="One primary category per event. Reading a record never authorizes downloading or exporting it."
          title="Recent audit records"
        >
          {recentRecords.length === 0 ? (
            <AdminEmpty>No audit records are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {recentRecords.map((record) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={record.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{record.action}</span>
                    <div className="flex gap-2">
                      <AdminBadge tone="info">
                        {
                          auditCategoryLabels[
                            categorizeAuditAction(record.action)
                          ]
                        }
                      </AdminBadge>
                      <AdminBadge tone={statusTone(record.outcome)}>
                        {record.outcome}
                      </AdminBadge>
                    </div>
                  </div>
                  <p className="mt-1 text-sm">{record.reason}</p>
                  <p className="text-xs text-muted-foreground">
                    #{record.sequence} · {formatDateTime(record.occurredAt)} ·{" "}
                    {record.actorKind} {record.actorId} · {record.resourceType}:
                    {record.resourceId}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>
      </div>
    </AdminShell>
  );
}
