import type { Metadata } from "next";
import Link from "next/link";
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
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export const metadata: Metadata = {
  title: "Content governance | Platform Operations | VocaClin",
};

export const instant = false;

export default async function AdminContentPage() {
  const context = await evaluateCurrentStaffAccess("content.governance");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/content"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const runtime = await getGovernanceRuntime();
  const records = await runtime.content.listRecent(100);
  return (
    <AdminShell
      activeLabel="Content"
      activePath="/admin/content"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Governance of existing content and curriculum versions. Publication, unpublication and retirement require independent two-person approval for the exact version; LEG-01 remains closed."
        title="Content, curriculum and editorial governance"
      />
      <AdminSection title="Content records">
        {records.length === 0 ? (
          <AdminEmpty>
            No content records are registered in governance. Platform authoring
            interfaces are not introduced in Phase 14A.
          </AdminEmpty>
        ) : (
          <ul className="grid gap-2">
            {records.map((record) => (
              <li
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                key={record.id}
              >
                <div>
                  <Link
                    className="font-semibold text-brand-teal hover:underline"
                    href={`/admin/content/${record.id}`}
                  >
                    {record.contentType} · {record.id}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    Owner {record.owner.type} · current version{" "}
                    {record.currentVersion
                      ? `${record.currentVersion.module} v${record.currentVersion.versionId}`
                      : "none"}{" "}
                    · updated {formatDateTime(record.updatedAt)}
                  </p>
                </div>
                <AdminBadge tone={statusTone(record.status)}>
                  {record.status}
                </AdminBadge>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </AdminShell>
  );
}
