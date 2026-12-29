import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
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
import { RecoveryForm } from "@/features/admin/components/recovery-form";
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
        description="Prepare drafts and review exact versions. Publication requires independent approval."
        title="Content, curriculum and editorial governance"
      />
      <Link
        href="/admin/content/reference-data"
        className="text-sm font-medium text-brand-teal hover:underline"
      >
        Reference data
      </Link>
      <Link
        href="/admin/content/curricula"
        className="text-sm font-medium text-brand-teal hover:underline"
      >
        Curricula
      </Link>
      <Link
        href="/admin/content/reviewers"
        className="text-sm font-medium text-brand-teal hover:underline"
      >
        Reviewer qualifications
      </Link>
      <Link
        href="/admin/content/competencies"
        className="text-sm font-medium text-brand-teal hover:underline"
      >
        Competencies
      </Link>
      <RecoveryForm
        capabilities={capabilities.filter(
          (code) => code === "learning.recover",
        )}
      />
      <AdminSection
        title="Content records"
        action={
          context.staff?.roles.includes("content_academic_administrator") ? (
            <Link className={buttonVariants()} href="/admin/content/new">
              New activity draft
            </Link>
          ) : undefined
        }
      >
        {records.length === 0 ? (
          <AdminEmpty>No content records have been registered.</AdminEmpty>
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
