import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminEmpty,
  AdminKeyValues,
  AdminSection,
  formatDateTime,
  labelize,
  statusTone,
} from "@/features/admin/components/admin-ui";
import {
  completeCorrectiveActionAction,
  recordCorrectiveActionAction,
  verifyCorrectiveActionAction,
} from "@/server/actions/admin/audit-actions";
import { getAuditOversightRuntime } from "@/server/application/composition/audit-oversight";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export const metadata: Metadata = {
  title: "Audit finding | Platform Operations | VocaClin",
};

export const instant = false;

export default async function AuditFindingPage(
  props: PageProps<"/admin/audit/findings/[recordId]">,
) {
  const [{ recordId }, searchParams, context] = await Promise.all([
    props.params,
    props.searchParams,
    evaluateCurrentStaffAccess("audit.read"),
  ]);
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath={`/admin/audit/findings/${recordId}`}
      />
    );
  }
  const actor = context.outcome.actor;
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const audit = await getAuditOversightRuntime();
  const finding = await audit.findings.findFindingById(recordId);
  const returnTo = `/admin/audit/findings/${recordId}`;
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="Audit & Oversight"
      activePath="/admin/audit"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <p className="mb-3 text-sm">
        <Link className="text-brand-teal hover:underline" href="/admin/audit">
          ← Back to Audit &amp; Oversight
        </Link>
      </p>
      {children}
    </AdminShell>
  );
  if (!finding) {
    return shell(
      <PageHeading
        description="The finding was not found."
        title="Audit finding not found"
      />,
    );
  }
  const canRecord = has("audit.findings.manage");
  const canVerify = has("audit.corrective.verify");

  return shell(
    <>
      <PageHeading
        description={finding.title}
        title="Audit finding and corrective action"
      />
      <AdminFeedback searchParams={searchParams} />
      <div className="grid gap-6">
        <AdminSection
          action={
            <div className="flex gap-2">
              <AdminBadge tone={statusTone(finding.severity)}>
                {finding.severity}
              </AdminBadge>
              <AdminBadge tone={statusTone(finding.status)}>
                {finding.status}
              </AdminBadge>
            </div>
          }
          title="Finding"
        >
          <AdminKeyValues
            entries={[
              ["Description", finding.description],
              ["Source", labelize(finding.source)],
              ["Related checkpoint", finding.relatedCheckpointId ?? "None"],
              [
                "Created",
                `${formatDateTime(finding.createdAt)} by ${finding.createdByUserId}`,
              ],
            ]}
          />
        </AdminSection>

        <AdminSection
          description="The verifier must be independent of the actor who recorded or completed the corrective action."
          title="Corrective actions"
        >
          {finding.correctiveActions.length === 0 ? (
            <AdminEmpty>No corrective actions are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-3">
              {finding.correctiveActions.map((action) => (
                <li
                  className="rounded-lg border border-border px-3 py-3"
                  key={action.id}
                >
                  <p className="font-semibold">{action.description}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Recorded {formatDateTime(action.recordedAt)} by{" "}
                    {action.recordedByUserId}
                    {action.completedAt
                      ? ` · completed ${formatDateTime(action.completedAt)} by ${action.completedByUserId}`
                      : " · not completed"}
                    {action.verifiedAt
                      ? ` · independently verified ${formatDateTime(action.verifiedAt)} by ${action.verifiedByUserId} (${action.verificationNote})`
                      : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {canRecord && !action.completedAt ? (
                      <form action={completeCorrectiveActionAction}>
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <input
                          name="findingId"
                          type="hidden"
                          value={finding.id}
                        />
                        <input
                          name="actionId"
                          type="hidden"
                          value={action.id}
                        />
                        <button
                          className="min-h-9 rounded-lg border border-border px-3 text-sm font-semibold"
                          type="submit"
                        >
                          Mark completed
                        </button>
                      </form>
                    ) : null}
                    {canVerify && action.completedAt && !action.verifiedAt ? (
                      <form
                        action={verifyCorrectiveActionAction}
                        className="flex flex-wrap items-end gap-2"
                      >
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <input
                          name="findingId"
                          type="hidden"
                          value={finding.id}
                        />
                        <input
                          name="actionId"
                          type="hidden"
                          value={action.id}
                        />
                        <label className="grid gap-1 text-sm">
                          Verification note
                          <input
                            className="h-9 rounded-lg border border-input bg-background px-3"
                            name="note"
                            required
                          />
                        </label>
                        <button
                          className="min-h-9 rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                          type="submit"
                        >
                          Verify independently
                        </button>
                      </form>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {canRecord ? (
            <form
              action={recordCorrectiveActionAction}
              className="mt-4 flex flex-wrap items-end gap-2"
            >
              <input name="returnTo" type="hidden" value={returnTo} />
              <input name="findingId" type="hidden" value={finding.id} />
              <label className="grid min-w-64 flex-1 gap-1 text-sm">
                New corrective action
                <input
                  className="h-9 rounded-lg border border-input bg-background px-3"
                  name="description"
                  required
                />
              </label>
              <button
                className="min-h-9 rounded-lg border border-border px-3 text-sm font-semibold"
                type="submit"
              >
                Record corrective action
              </button>
            </form>
          ) : null}
        </AdminSection>
      </div>
    </>,
  );
}
