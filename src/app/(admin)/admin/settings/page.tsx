import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { RecoveryForm } from "@/features/admin/components/recovery-form";
import {
  confirmFallback,
  recoverDelivery,
} from "@/server/actions/admin/delivery-recovery";
import { reviewJob } from "@/server/actions/admin/job-recovery";
import {
  addWorkItemNoteAction,
  applySettingChangeAction,
  changeWorkItemPriorityAction,
  changeWorkItemStatusAction,
  createChangeRequestAction,
  createProcedureDraftAction,
  createReleaseRecordAction,
  createWorkItemAction,
  openPlatformIncidentAction,
  proposeSettingChangeAction,
  recordDeploymentHistoryAction,
  requestProcedureActivationAction,
  retireProcedureAction,
  setChangeRequestStatusAction,
  submitProcedureAction,
} from "@/server/actions/admin/operations-actions";
import { runReminderEvaluation } from "@/server/actions/admin/reminders";
import {
  failedJobs,
  pendingChecks,
} from "@/server/application/composition/job-recovery";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import type { Delivery } from "@/server/infrastructure/integrations/email/send-email";
import {
  platformSettingDescriptions,
  platformSettingKeys,
  priorityDescriptions,
  resolveEffectiveSettings,
  workQueueLabels,
} from "@/server/modules/platform-operations";

export const metadata: Metadata = {
  title: "Staff & Settings | Platform Operations | VocaClin",
  description:
    "Operational workspaces, incidents, changes, releases, procedures and approved operational configuration.",
};

export const instant = false;

export default async function AdminSettingsPage(
  props: PageProps<"/admin/settings">,
) {
  const searchParams = await props.searchParams;
  let context = await evaluateCurrentStaffAccess("settings.read");
  if (context.outcome.status !== "authorized") {
    const fallback = await evaluateCurrentStaffAccess("operations.read");
    if (fallback.outcome.status === "authorized") {
      context = fallback;
    } else {
      return (
        <AdminAccessState
          outcome={context.outcome}
          signInRedirectPath="/admin/settings"
        />
      );
    }
  }
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/settings"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const runtime = await getPlatformOperationsRuntime();
  const [settingsEntries, workItems, incidents, changes, releases, procedures] =
    await Promise.all([
      runtime.operations.listSettingEntries(),
      runtime.operations.listWorkItems(),
      runtime.operations.listIncidents(),
      runtime.operations.listChangeRequests(),
      runtime.operations.listReleases(),
      runtime.operations.listProcedures(),
    ]);
  const effective = resolveEffectiveSettings(settingsEntries);
  const returnTo = "/admin/settings";
  const operatorId = context.outcome.actor.userId;
  const failures = has("delivery.inspect")
    ? await failedJobs(runtime.database)
    : [];
  const checks = has("audit.corrective.verify")
    ? await pendingChecks(runtime.database)
    : [];
  const fallbacks =
    has("delivery.recover") || has("audit.corrective.verify")
      ? await runtime.database
          .collection<{
            _id: string;
            mandatoryDelivery: {
              type: string;
              state: string;
              recordedBy?: string;
            };
          }>("vc_operational_work_items")
          .find(
            {
              "mandatoryDelivery.state": has("delivery.recover")
                ? "pending"
                : "recorded",
            },
            {
              projection: {
                "mandatoryDelivery.type": 1,
                "mandatoryDelivery.state": 1,
                "mandatoryDelivery.recordedBy": 1,
              },
            },
          )
          .limit(50)
          .toArray()
      : [];
  const deliveries = has("delivery.inspect")
    ? await runtime.database
        .collection<Delivery>("vc_transactional_email")
        .find(
          {
            status: {
              $in: ["pending", "uncertain", "failed", "retry", "accepted"],
            },
          },
          {
            projection: {
              _id: 1,
              category: 1,
              status: 1,
              attempts: 1,
              createdAt: 1,
              updatedAt: 1,
            },
          },
        )
        .sort({ updatedAt: -1 })
        .limit(50)
        .toArray()
    : [];

  return (
    <AdminShell
      activeLabel="Staff & Settings"
      activePath="/admin/settings"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Operational records are entered manually. No SLA guarantees, deployment execution or Vercel API integration exist. Procedures are operational documentation, not scripts."
        title="Staff &amp; Settings"
      />
      <AdminFeedback searchParams={searchParams} />

      <div className="grid gap-6">
        {fallbacks.length > 0 && (
          <AdminSection title="Mandatory notification follow-up">
            {fallbacks.map(({ _id, mandatoryDelivery: delivery }) => (
              <form key={_id} action={confirmFallback} className="grid gap-2">
                <p>
                  {delivery.type} · {_id}
                </p>
                <input type="hidden" name="id" value={_id} />
                <Input
                  name="evidence"
                  aria-label="Manual communication evidence"
                  maxLength={300}
                  required
                />
                <Button
                  type="submit"
                  name="operation"
                  value={delivery.state === "pending" ? "record" : "verify"}
                >
                  {delivery.state === "pending"
                    ? "Record manual contact"
                    : "Verify contact independently"}
                </Button>
              </form>
            ))}
          </AdminSection>
        )}
        {(has("delivery.inspect") || has("audit.corrective.verify")) && (
          <AdminSection title="Recovery and independent verification">
            {!failures.length && !checks.length && (
              <AdminEmpty>No failed work or pending checks.</AdminEmpty>
            )}
            {[...failures, ...checks].map((item) => {
              const verify = "actor" in item;
              return (
                <div
                  key={item.source + item.id + item.failure}
                  className="grid gap-2"
                >
                  <p>
                    {item.source} · {item.id} ·{" "}
                    {verify ? "Awaiting independent verification" : "Exhausted"}
                  </p>
                  {(verify
                    ? item.actor !== operatorId
                    : has("delivery.recover")) && (
                    <form action={reviewJob} className="flex flex-wrap gap-2">
                      <input type="hidden" name="source" value={item.source} />
                      <input type="hidden" name="id" value={item.id} />
                      <input
                        type="hidden"
                        name="failure"
                        value={item.failure}
                      />
                      <Input
                        aria-label="Recovery evidence"
                        name="reason"
                        required
                        maxLength={500}
                      />
                      <Button
                        type="submit"
                        name="decision"
                        value={verify ? "verify" : "retry"}
                      >
                        {verify ? "Verify recovery" : "Requeue work"}
                      </Button>
                    </form>
                  )}
                </div>
              );
            })}
          </AdminSection>
        )}
        {has("delivery.inspect") && (
          <AdminSection title="Transactional email review">
            {!deliveries.length && (
              <AdminEmpty>No deliveries awaiting review.</AdminEmpty>
            )}
            {deliveries.map((item) => (
              <article key={item._id} className="grid gap-2 rounded border p-4">
                <p>
                  {item.category} · {item.status} · {item.attempts} attempts ·{" "}
                  {formatDateTime(item.updatedAt ?? item.createdAt)}
                </p>
                <p className="break-all text-xs">{item._id}</p>
                {has("delivery.recover") && (
                  <form action={recoverDelivery} className="grid gap-2">
                    <input name="id" type="hidden" value={item._id} />
                    <label htmlFor={item._id}>
                      Provider evidence reference
                      <input
                        id={item._id}
                        name="evidence"
                        required
                        maxLength={300}
                        className="block w-full rounded border bg-background p-2"
                      />
                    </label>
                    <div className="flex flex-wrap gap-3">
                      {["pending", "uncertain"].includes(item.status) && (
                        <button type="submit" name="decision" value="accepted">
                          Confirm acceptance
                        </button>
                      )}
                      {["pending", "uncertain", "accepted"].includes(
                        item.status,
                      ) && (
                        <>
                          <button
                            type="submit"
                            name="decision"
                            value="delivered"
                          >
                            Confirm delivery
                          </button>
                          <button type="submit" name="decision" value="failed">
                            Confirm failure
                          </button>
                        </>
                      )}
                      {["failed", "retry"].includes(item.status) &&
                        item.attempts < 5 && (
                          <button type="submit" name="decision" value="retry">
                            Retry after revalidation
                          </button>
                        )}
                    </div>
                  </form>
                )}
              </article>
            ))}
          </AdminSection>
        )}
        <AdminSection
          description="Approved editable operational settings only. MFA requirements, session limits, permission definitions, legal policies, approval requirements, secrets, entitlements and retention policies are never editable here."
          title="Operational configuration"
        >
          <AdminKeyValues
            entries={platformSettingKeys.map((key) => [
              key,
              effective[key]
                ? `${effective[key]?.value} (approved ${formatDateTime(effective[key]?.appliedAt)})`
                : `Not set — ${platformSettingDescriptions[key]}`,
            ])}
          />
          {has("settings.manage") ? (
            <form
              action={proposeSettingChangeAction}
              className="mt-4 grid gap-3"
            >
              <input name="returnTo" type="hidden" value={returnTo} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Setting
                  <select
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="key"
                  >
                    {platformSettingKeys.map((key) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Proposed value
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="value"
                    required
                  />
                </label>
              </div>
              <button
                className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                type="submit"
              >
                Submit for independent approval
              </button>
            </form>
          ) : null}
          {has("settings.manage") ? (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold">
                Apply an approved setting change
              </summary>
              <form
                action={applySettingChangeAction}
                className="mt-3 grid gap-3"
              >
                <input name="returnTo" type="hidden" value={returnTo} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="grid gap-1 text-sm">
                    Setting
                    <select
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="key"
                    >
                      {platformSettingKeys.map((key) => (
                        <option key={key} value={key}>
                          {key}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">
                    Approved value
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="value"
                      required
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Approval request ID
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="approvalRequestId"
                      required
                    />
                  </label>
                </div>
                <button
                  className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                  type="submit"
                >
                  Apply approved change
                </button>
              </form>
            </details>
          ) : null}
        </AdminSection>

        <AdminSection
          description="Manual and idempotent event-generated tasks. P0–P3 priorities carry no response or resolution commitments."
          title="Operational work queues"
        >
          {workItems.length === 0 ? (
            <AdminEmpty>No operational tasks are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {workItems.slice(0, 15).map((item) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={item.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{item.title}</span>
                    <div className="flex gap-2">
                      <AdminBadge tone="info">
                        {item.priority} · {priorityDescriptions[item.priority]}
                      </AdminBadge>
                      <AdminBadge tone={statusTone(item.status)}>
                        {item.status}
                      </AdminBadge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Queue {workQueueLabels[item.queue]} ·{" "}
                    {item.assignedUserId
                      ? `assigned to ${item.assignedUserId}`
                      : item.assignedRole
                        ? `shared role queue ${item.assignedRole}`
                        : "unassigned"}{" "}
                    · due {formatDateTime(item.dueAt)}
                  </p>
                  {has("operations.manage") &&
                  item.status !== "done" &&
                  !item.sourceEventKey?.startsWith("enquiry:") ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <form
                        action={changeWorkItemStatusAction}
                        className="flex items-end gap-1"
                      >
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <input
                          name="workItemId"
                          type="hidden"
                          value={item.id}
                        />
                        <select
                          aria-label="Task status"
                          className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                          name="status"
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In progress</option>
                          <option value="blocked">Blocked</option>
                          <option value="done">Done</option>
                        </select>
                        <button
                          className="min-h-8 rounded-lg border border-border px-2 text-xs font-semibold"
                          type="submit"
                        >
                          Set status
                        </button>
                      </form>
                      <form
                        action={changeWorkItemPriorityAction}
                        className="flex items-end gap-1"
                      >
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <input
                          name="workItemId"
                          type="hidden"
                          value={item.id}
                        />
                        <select
                          aria-label="Task priority"
                          className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                          name="priority"
                        >
                          <option value="P0">P0</option>
                          <option value="P1">P1</option>
                          <option value="P2">P2</option>
                          <option value="P3">P3</option>
                        </select>
                        <button
                          className="min-h-8 rounded-lg border border-border px-2 text-xs font-semibold"
                          type="submit"
                        >
                          Set priority
                        </button>
                      </form>
                      <form
                        action={addWorkItemNoteAction}
                        className="flex items-end gap-1"
                      >
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <input
                          name="workItemId"
                          type="hidden"
                          value={item.id}
                        />
                        <input
                          aria-label="Append note"
                          className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                          name="note"
                          required
                        />
                        <button
                          className="min-h-8 rounded-lg border border-border px-2 text-xs font-semibold"
                          type="submit"
                        >
                          Add note
                        </button>
                      </form>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {has("operations.manage") ? (
            <form action={createWorkItemAction} className="mt-4 grid gap-3">
              <input name="returnTo" type="hidden" value={returnTo} />
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1 text-sm">
                  Title
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="title"
                    required
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Queue
                  <select
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="queue"
                  >
                    {Object.entries(workQueueLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Priority
                  <select
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="priority"
                  >
                    <option value="P2">P2</option>
                    <option value="P0">P0</option>
                    <option value="P1">P1</option>
                    <option value="P3">P3</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Assignee user ID (optional)
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="assignedUserId"
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Shared role queue (optional)
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="assignedRole"
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Manual due date (UTC, optional)
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="dueAt"
                    type="datetime-local"
                  />
                </label>
              </div>
              <button
                className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                type="submit"
              >
                Create operational task
              </button>
            </form>
          ) : null}
        </AdminSection>

        <RecoveryForm capabilities={capabilities} />
        {(has("reminders.assignment") || has("reminders.privileged")) && (
          <AdminSection title="Reminder evaluation">
            {has("reminders.assignment") && (
              <form action={runReminderEvaluation} className="grid gap-3">
                <input type="hidden" name="operation" value="assignment" />
                <label>
                  Institution ID
                  <input
                    required
                    name="organizationId"
                    className="rounded border p-2"
                  />
                </label>
                <label>
                  Assignment ID
                  <input
                    required
                    name="resourceId"
                    className="rounded border p-2"
                  />
                </label>
                <button type="submit" className="button button-primary">
                  Evaluate assignment reminders
                </button>
              </form>
            )}
            {has("reminders.privileged") && (
              <form action={runReminderEvaluation} className="grid gap-3">
                <input type="hidden" name="operation" value="privileged" />
                <label>
                  Grant ID
                  <input
                    required
                    name="resourceId"
                    className="rounded border p-2"
                  />
                </label>
                <button type="submit" className="button button-primary">
                  Evaluate access reminders
                </button>
              </form>
            )}
          </AdminSection>
        )}
        <AdminSection title="Incidents">
          {incidents.length === 0 ? (
            <AdminEmpty>No platform incidents are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {incidents.map((incident) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={incident.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{incident.title}</span>
                    <div className="flex gap-2">
                      <AdminBadge tone={statusTone(incident.severity)}>
                        {incident.severity}
                      </AdminBadge>
                      <AdminBadge tone={statusTone(incident.status)}>
                        {incident.status}
                      </AdminBadge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Opened {formatDateTime(incident.openedAt)} · source{" "}
                    {labelize(incident.source)}
                    {incident.sourceReference
                      ? ` (${incident.sourceReference})`
                      : ""}
                  </p>
                  <p className="mt-1 text-sm">{incident.summary}</p>
                </li>
              ))}
            </ul>
          )}
          {has("operations.manage") ? (
            <form
              action={openPlatformIncidentAction}
              className="mt-4 grid gap-3"
            >
              <input name="returnTo" type="hidden" value={returnTo} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Incident title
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
                    name="priority"
                  >
                    <option value="P0">P0 Critical</option>
                    <option value="P1">P1 High</option>
                    <option value="P2">P2 Normal</option>
                    <option value="P3">P3 Low</option>
                  </select>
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
                className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                type="submit"
              >
                Open incident
              </button>
            </form>
          ) : null}
        </AdminSection>

        <AdminSection title="Change requests">
          {changes.length === 0 ? (
            <AdminEmpty>No change requests are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {changes.map((change) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={change.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{change.title}</span>
                    <AdminBadge tone={statusTone(change.status)}>
                      {change.status}
                    </AdminBadge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Risk {change.risk} · rollback: {change.rollbackPlan}
                    {change.approvalRequestId
                      ? ` · approval ${change.approvalRequestId}`
                      : ""}
                  </p>
                  {has("operations.manage") &&
                  change.status !== "implemented" ? (
                    <form
                      action={setChangeRequestStatusAction}
                      className="mt-2 flex flex-wrap items-end gap-1"
                    >
                      <input name="returnTo" type="hidden" value={returnTo} />
                      <input
                        name="changeRequestId"
                        type="hidden"
                        value={change.id}
                      />
                      <select
                        aria-label="Change status"
                        className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                        name="status"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="approved">
                          Approved (needs approval ID)
                        </option>
                        <option value="implemented">Implemented</option>
                        <option value="rolled-back">Rolled back</option>
                      </select>
                      <input
                        aria-label="Approval request ID"
                        className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                        name="approvalRequestId"
                        placeholder="Approval ID"
                      />
                      <button
                        className="min-h-8 rounded-lg border border-border px-2 text-xs font-semibold"
                        type="submit"
                      >
                        Update
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {has("operations.manage") ? (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold">
                Create change request
              </summary>
              <form
                action={createChangeRequestAction}
                className="mt-3 grid gap-3"
              >
                <input name="returnTo" type="hidden" value={returnTo} />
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
                    Risk
                    <select
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="priority"
                    >
                      <option value="P2">P2 Normal</option>
                      <option value="P0">P0 Critical</option>
                      <option value="P1">P1 High</option>
                      <option value="P3">P3 Low</option>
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
                <label className="grid gap-1 text-sm">
                  Rollback plan
                  <textarea
                    className="rounded-lg border border-input bg-background px-3 py-2"
                    name="rollbackPlan"
                    required
                    rows={2}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Mitigation
                  <textarea
                    className="rounded-lg border border-input bg-background px-3 py-2"
                    name="mitigation"
                    required
                    rows={2}
                  />
                </label>
                <button
                  className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                  type="submit"
                >
                  Record change request
                </button>
              </form>
            </details>
          ) : null}
        </AdminSection>

        <AdminSection title="Releases and readiness">
          {releases.length === 0 ? (
            <AdminEmpty>No release records are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {releases.map((release) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={release.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{release.version}</span>
                    <AdminBadge tone={statusTone(release.status)}>
                      {release.status}
                    </AdminBadge>
                  </div>
                  <p className="mt-1 text-sm">{release.summary}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {release.deploymentHistory.length} manually entered
                    deployment record(s). Rollback: {release.rollbackPlan}
                  </p>
                  {has("operations.manage") ? (
                    <form
                      action={recordDeploymentHistoryAction}
                      className="mt-2 flex flex-wrap items-end gap-1"
                    >
                      <input name="returnTo" type="hidden" value={returnTo} />
                      <input
                        name="releaseId"
                        type="hidden"
                        value={release.id}
                      />
                      <input
                        aria-label="Deployment version"
                        className="h-8 w-28 rounded-lg border border-input bg-background px-2 text-xs"
                        defaultValue={release.version}
                        name="version"
                        required
                      />
                      <input
                        aria-label="Environment"
                        className="h-8 w-28 rounded-lg border border-input bg-background px-2 text-xs"
                        name="environment"
                        placeholder="environment"
                        required
                      />
                      <select
                        aria-label="Deployment outcome"
                        className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                        name="outcome"
                      >
                        <option value="planned">Planned</option>
                        <option value="succeeded">Succeeded</option>
                        <option value="failed">Failed</option>
                        <option value="rolled-back">Rolled back</option>
                      </select>
                      <input
                        aria-label="Deployment note"
                        className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                        name="note"
                        placeholder="note"
                        required
                      />
                      <button
                        className="min-h-8 rounded-lg border border-border px-2 text-xs font-semibold"
                        type="submit"
                      >
                        Record deployment
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {has("operations.manage") ? (
            <form
              action={createReleaseRecordAction}
              className="mt-4 grid gap-3"
            >
              <input name="returnTo" type="hidden" value={returnTo} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Version
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="version"
                    required
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Readiness checklist item
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="checklistLabel"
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
              <label className="grid gap-1 text-sm">
                Rollback plan
                <textarea
                  className="rounded-lg border border-input bg-background px-3 py-2"
                  name="rollbackPlan"
                  required
                  rows={2}
                />
              </label>
              <button
                className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                type="submit"
              >
                Create release record
              </button>
            </form>
          ) : null}
        </AdminSection>

        <AdminSection
          description="Versioned operational procedures. Activation requires independent approval; authors cannot approve their own procedure."
          title="Procedures (runbooks)"
        >
          {procedures.length === 0 ? (
            <AdminEmpty>No operational procedures are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {procedures.map((procedure) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={procedure.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {procedure.title} v{procedure.version}
                    </span>
                    <AdminBadge tone={statusTone(procedure.status)}>
                      {procedure.status}
                    </AdminBadge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Author {procedure.authorUserId}
                    {procedure.activatedAt
                      ? ` · activated ${formatDateTime(procedure.activatedAt)}`
                      : ""}
                    {procedure.retiredAt
                      ? ` · retired ${formatDateTime(procedure.retiredAt)}`
                      : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {has("operations.manage") &&
                    procedure.status === "draft" ? (
                      <form action={submitProcedureAction}>
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <input
                          name="procedureId"
                          type="hidden"
                          value={procedure.id}
                        />
                        <button
                          className="min-h-8 rounded-lg border border-border px-2 text-xs font-semibold"
                          type="submit"
                        >
                          Submit
                        </button>
                      </form>
                    ) : null}
                    {has("operations.manage") &&
                    procedure.status === "submitted" ? (
                      <form action={requestProcedureActivationAction}>
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <input
                          name="procedureId"
                          type="hidden"
                          value={procedure.id}
                        />
                        <button
                          className="min-h-8 rounded-lg border border-brand-teal px-2 text-xs font-semibold text-brand-teal"
                          type="submit"
                        >
                          Request activation approval
                        </button>
                      </form>
                    ) : null}
                    {has("operations.manage") &&
                    procedure.status === "active" ? (
                      <form action={retireProcedureAction}>
                        <input name="returnTo" type="hidden" value={returnTo} />
                        <input
                          name="procedureId"
                          type="hidden"
                          value={procedure.id}
                        />
                        <button
                          className="min-h-8 rounded-lg border border-coral px-2 text-xs font-semibold text-coral"
                          type="submit"
                        >
                          Retire version
                        </button>
                      </form>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {has("operations.manage") ? (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold">
                Create procedure draft
              </summary>
              <form
                action={createProcedureDraftAction}
                className="mt-3 grid gap-3"
              >
                <input name="returnTo" type="hidden" value={returnTo} />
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
                    Version
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      defaultValue="1"
                      min="1"
                      name="version"
                      type="number"
                    />
                  </label>
                </div>
                <label className="grid gap-1 text-sm">
                  Procedure body (documentation only)
                  <textarea
                    className="rounded-lg border border-input bg-background px-3 py-2"
                    name="body"
                    required
                    rows={4}
                  />
                </label>
                <button
                  className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                  type="submit"
                >
                  Create draft
                </button>
              </form>
            </details>
          ) : null}
        </AdminSection>

        <p className="text-sm">
          <Link
            className="font-semibold text-brand-teal hover:underline"
            href="/admin/settings/staff"
          >
            Staff governance and access reviews →
          </Link>
        </p>
      </div>
    </AdminShell>
  );
}
