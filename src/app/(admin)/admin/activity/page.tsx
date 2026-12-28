import type { Metadata } from "next";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminEmpty,
  AdminSection,
  formatDateTime,
  statusTone,
} from "@/features/admin/components/admin-ui";
import { getAuditOversightRuntime } from "@/server/application/composition/audit-oversight";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import {
  auditCategoryLabels,
  categorizeAuditAction,
} from "@/server/modules/audit-oversight";

export const metadata: Metadata = {
  title: "Activity Monitoring | Platform Operations | VocaClin",
  description:
    "Authorized operational and security activity monitoring drawn from the audit chain.",
};

export const instant = false;

export default async function AdminActivityPage() {
  const context = await evaluateCurrentStaffAccess("activity.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/activity"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const audit = await getAuditOversightRuntime();
  const records = [...(await audit.records.listFrom(1))].reverse();
  const events = records.slice(0, 50);

  return (
    <AdminShell
      activeLabel="Activity Monitoring"
      activePath="/admin/activity"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Authentication and session events, staff role and permission changes, privileged access grants and revocations, denied access attempts, Trust & Safety and platform operational events. Raw learner responses, private conversations, recordings and answer keys are never shown."
        title="Activity Monitoring"
      />
      <AdminSection
        description="Bounded to the latest 50 audit events. Activity monitoring is not an unrestricted learner-surveillance system."
        title="Recent activity"
      >
        {events.length === 0 ? (
          <AdminEmpty>No activity events are recorded.</AdminEmpty>
        ) : (
          <ul className="grid gap-2">
            {events.map((record) => (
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
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatDateTime(record.occurredAt)} · {record.actorKind}{" "}
                  {record.actorId} · {record.resourceType}:{record.resourceId}
                </p>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </AdminShell>
  );
}
