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
import { requestRestoration } from "@/server/actions/admin/appeal-restoration";
import {
  addTrustSafetyEvidenceAction,
  assignTrustSafetyCaseAction,
  closeTrustSafetyCaseAction,
  decideTrustSafetyAppealAction,
  recordTrustSafetyCommunicationAction,
  recordTrustSafetyDecisionAction,
} from "@/server/actions/admin/trust-safety-actions";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import {
  approvedEnforcementOperations,
  enforcementOperationLabels,
  enforcementOperations,
  trustSafetyCategoryLabels,
} from "@/server/modules/trust-safety";

export const metadata: Metadata = {
  title: "Trust & Safety case | Platform Operations | VocaClin",
};

export const instant = false;

export default async function TrustSafetyCasePage(
  props: PageProps<"/admin/trust-safety/[caseId]">,
) {
  const [{ caseId }, searchParams, context] = await Promise.all([
    props.params,
    props.searchParams,
    evaluateCurrentStaffAccess("trust_safety.read"),
  ]);
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath={`/admin/trust-safety/${caseId}`}
      />
    );
  }
  const actor = context.outcome.actor;
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const runtime = await getPlatformOperationsRuntime();
  const [item, decisions, appeals] = await Promise.all([
    runtime.trustSafetyRepository.findCaseById(caseId),
    runtime.trustSafetyRepository.listDecisions(),
    runtime.trustSafetyRepository.listAppeals(),
  ]);
  const returnTo = `/admin/trust-safety/${caseId}`;
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="Trust & Safety"
      activePath="/admin/trust-safety"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <p className="mb-3 text-sm">
        <Link
          className="text-brand-teal hover:underline"
          href="/admin/trust-safety"
        >
          ← Back to Trust &amp; Safety
        </Link>
      </p>
      {children}
    </AdminShell>
  );
  if (!item) {
    return shell(
      <PageHeading
        description="The case was not found."
        title="Trust & Safety case not found"
      />,
    );
  }
  const caseDecisions = decisions.filter(
    (decision) => decision.caseId === item.id,
  );
  const caseAppeals = appeals.filter((appeal) => appeal.caseId === item.id);
  const canTriage = has("trust_safety.triage");
  const canInvestigate = has("trust_safety.investigate");
  const canDecide = has("trust_safety.decide");

  return shell(
    <>
      <PageHeading description={item.title} title="Trust & Safety case" />
      <AdminFeedback searchParams={searchParams} />

      <div className="grid gap-6">
        <AdminSection
          action={
            <AdminBadge tone={statusTone(item.status)}>
              {item.status}
            </AdminBadge>
          }
          title="Case overview"
        >
          <AdminKeyValues
            entries={[
              ["Case", item.id],
              [
                "Categories",
                item.categories
                  .map((category) => trustSafetyCategoryLabels[category])
                  .join(", "),
              ],
              [
                "Lead investigator",
                item.leadInvestigatorUserId ?? "Unassigned",
              ],
              [
                "Opened",
                `${formatDateTime(item.openedAt)} by ${item.openedByUserId}`,
              ],
              ["Closed", formatDateTime(item.closedAt)],
              ["Reports", item.reportIds.join(", ")],
            ]}
          />
          {canTriage && item.status !== "closed" ? (
            <form
              action={assignTrustSafetyCaseAction}
              className="mt-4 flex flex-wrap items-end gap-2"
            >
              <input name="returnTo" type="hidden" value={returnTo} />
              <input name="caseId" type="hidden" value={item.id} />
              <label className="grid gap-1 text-sm">
                Lead investigator user ID
                <input
                  className="h-9 rounded-lg border border-input bg-background px-3"
                  name="investigatorUserId"
                  required
                />
              </label>
              <button
                className="min-h-9 rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                type="submit"
              >
                Assign investigator
              </button>
            </form>
          ) : null}
        </AdminSection>

        <AdminSection
          description="Case-scoped internal communications and recorded external communications. Delivery is never claimed unless separately confirmed; email delivery is not enabled."
          title="Communications"
        >
          {item.communications.length === 0 ? (
            <AdminEmpty>No communications are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {item.communications.map((communication) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={communication.id}
                >
                  <p className="text-sm font-semibold">
                    {labelize(communication.direction)} via{" "}
                    {labelize(communication.channel)} ·{" "}
                    {labelize(communication.deliveryStatus)}
                  </p>
                  <p className="text-sm">{communication.summary}</p>
                  <p className="text-xs text-muted-foreground">
                    Recipient {communication.recipientReference} ·{" "}
                    {formatDateTime(communication.occurredAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {canInvestigate && item.status !== "closed" ? (
            <form
              action={recordTrustSafetyCommunicationAction}
              className="mt-4 grid gap-3"
            >
              <input name="returnTo" type="hidden" value={returnTo} />
              <input name="caseId" type="hidden" value={item.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Direction
                  <select
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="direction"
                  >
                    <option value="internal">Internal</option>
                    <option value="external">External (recorded only)</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Recipient reference
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="recipientReference"
                    required
                  />
                </label>
              </div>
              <label className="grid gap-1 text-sm">
                Communication summary
                <textarea
                  className="rounded-lg border border-input bg-background px-3 py-2"
                  name="summary"
                  required
                  rows={2}
                />
              </label>
              <button
                className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                type="submit"
              >
                Record communication
              </button>
            </form>
          ) : null}
        </AdminSection>

        <AdminSection
          description="Evidence handling is metadata and authorized references only (R08 closed). No uploads, media processing or external retrieval exist."
          title="Evidence metadata references"
        >
          {item.evidenceReferences.length === 0 ? (
            <AdminEmpty>
              No evidence metadata references are recorded.
            </AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {item.evidenceReferences.map((reference) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={reference.id}
                >
                  <p className="text-sm font-semibold">
                    {reference.recordType}:{reference.recordId}
                  </p>
                  <p className="text-sm">{reference.description}</p>
                  <p className="text-xs text-muted-foreground">
                    Provenance: {reference.provenance} ·{" "}
                    {formatDateTime(reference.recordedAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {canInvestigate && item.status !== "closed" ? (
            <form
              action={addTrustSafetyEvidenceAction}
              className="mt-4 grid gap-3"
            >
              <input name="returnTo" type="hidden" value={returnTo} />
              <input name="caseId" type="hidden" value={item.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Existing record type
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="recordType"
                    placeholder="e.g. trust_safety_report"
                    required
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Existing record ID
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="recordId"
                    required
                  />
                </label>
              </div>
              <label className="grid gap-1 text-sm">
                Description
                <input
                  className="h-9 rounded-lg border border-input bg-background px-3"
                  name="description"
                  required
                />
              </label>
              <label className="grid gap-1 text-sm">
                Provenance
                <input
                  className="h-9 rounded-lg border border-input bg-background px-3"
                  name="provenance"
                  required
                />
              </label>
              <button
                className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                type="submit"
              >
                Record evidence reference
              </button>
            </form>
          ) : null}
        </AdminSection>

        <AdminSection
          description="High-impact enforcement requires independent approval recorded in the Approval Center. Decisions never erase original records or fabricate outcomes."
          title="Enforcement decisions"
        >
          {caseDecisions.length === 0 ? (
            <AdminEmpty>No enforcement decisions are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {caseDecisions.map((decision) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={decision.id}
                >
                  <p className="text-sm font-semibold">
                    {enforcementOperationLabels[decision.operation]} ·{" "}
                    {decision.subjectReference}
                  </p>
                  <p className="text-sm">{decision.rationale}</p>
                  <p className="text-xs text-muted-foreground">
                    Decided {formatDateTime(decision.decidedAt)} by{" "}
                    {decision.decidedByUserId}
                    {decision.approvalRequestId
                      ? ` · approval ${decision.approvalRequestId}`
                      : " · no independent approval required"}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {canDecide && item.status !== "closed" ? (
            <form
              action={recordTrustSafetyDecisionAction}
              className="mt-4 grid gap-3"
            >
              <input name="returnTo" type="hidden" value={returnTo} />
              <input name="caseId" type="hidden" value={item.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Enforcement operation
                  <select
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="operation"
                  >
                    {enforcementOperations.map((operation) => (
                      <option key={operation} value={operation}>
                        {enforcementOperationLabels[operation]}
                        {approvedEnforcementOperations.includes(operation)
                          ? " (independent approval required)"
                          : ""}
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
                Rationale
                <textarea
                  className="rounded-lg border border-input bg-background px-3 py-2"
                  name="rationale"
                  required
                  rows={2}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Remedy (optional)
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="remedy"
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Approval request ID (high-impact operations)
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="approvalRequestId"
                  />
                </label>
              </div>
              {canInvestigate && (
                <button
                  type="submit"
                  name="requestApproval"
                  value="yes"
                  className="min-h-9 w-fit rounded-lg border px-3"
                >
                  Request independent approval
                </button>
              )}
              <button
                className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                type="submit"
              >
                Record enforcement decision
              </button>
            </form>
          ) : null}
        </AdminSection>

        <AdminSection
          description="Appeal reviewers must be independent of the original decision, its approval and the investigation."
          title="Appeals"
        >
          {caseAppeals.length === 0 ? (
            <AdminEmpty>No appeals are recorded for this case.</AdminEmpty>
          ) : (
            <ul className="grid gap-3">
              {caseAppeals.map((appeal) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={appeal.id}
                >
                  <p className="text-sm font-semibold">
                    {labelize(appeal.filedByKind)} appeal ·{" "}
                    {appeal.status === "decided"
                      ? `${appeal.outcome} (${appeal.remediationStatus})`
                      : "awaiting decision"}
                  </p>
                  <p className="text-sm">{appeal.appealReason}</p>
                  <p className="text-xs text-muted-foreground">
                    Filed {formatDateTime(appeal.filedAt)} · window ended{" "}
                    {formatDateTime(appeal.windowExpiresAt)}
                  </p>
                  {appeal.remediationStatus === "pending" &&
                    appeal.outcome === "overturned" &&
                    caseDecisions.some(
                      (d) =>
                        d.id === appeal.decisionId &&
                        [
                          "account_suspension",
                          "organization_suspension",
                        ].includes(d.operation),
                    ) &&
                    canInvestigate && (
                      <form action={requestRestoration} className="grid gap-2">
                        <input
                          type="hidden"
                          name="appealId"
                          value={appeal.id}
                        />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <button className="rounded border p-2" type="submit">
                          Request restoration for a suspended account or
                          institution
                        </button>
                      </form>
                    )}
                  {appeal.status === "submitted" && canDecide ? (
                    <form
                      action={decideTrustSafetyAppealAction}
                      className="mt-3 grid gap-2"
                    >
                      <input name="returnTo" type="hidden" value={returnTo} />
                      <input name="appealId" type="hidden" value={appeal.id} />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <select
                          aria-label="Appeal outcome"
                          className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                          name="outcome"
                        >
                          <option value="upheld">Upheld</option>
                          <option value="modified">Modified</option>
                          <option value="overturned">Overturned</option>
                        </select>
                      </div>
                      <textarea
                        aria-label="Outcome explanation"
                        className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
                        name="explanation"
                        placeholder="Clear explanation of the outcome"
                        required
                        rows={2}
                      />
                      <button
                        className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                        type="submit"
                      >
                        Record appeal decision
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection
          description="Append-only case history."
          title="Case history"
        >
          <ul className="grid gap-2">
            {item.history.map((entry, index) => (
              <li
                className="rounded-lg border border-border px-3 py-2 text-sm"
                key={`${entry.at.toISOString()}:${index}`}
              >
                <span className="font-semibold">{labelize(entry.kind)}</span> ·{" "}
                {entry.detail}
                <span className="block text-xs text-muted-foreground">
                  {formatDateTime(entry.at)} · {entry.actorUserId}
                </span>
              </li>
            ))}
          </ul>
          {canDecide && item.status !== "closed" ? (
            <form action={closeTrustSafetyCaseAction} className="mt-4">
              <input name="returnTo" type="hidden" value={returnTo} />
              <input name="caseId" type="hidden" value={item.id} />
              <button
                className="min-h-9 rounded-lg border border-coral px-3 text-sm font-semibold text-coral"
                type="submit"
              >
                Close case (history is preserved)
              </button>
            </form>
          ) : null}
        </AdminSection>
      </div>
    </>,
  );
}
