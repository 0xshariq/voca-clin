import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminEmpty,
  AdminSection,
  formatDate,
  statusTone,
} from "@/features/admin/components/admin-ui";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export const metadata: Metadata = {
  title: "Organization Management | Platform Operations | VocaClin",
};

export const instant = false;

export default async function AdminOrganizationsPage() {
  const context = await evaluateCurrentStaffAccess("organizations.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/organizations"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const runtime = await getOrganizationsRuntime();
  const organizations = await runtime.organizations.listAll(100);
  return (
    <AdminShell
      activeLabel="Organization Management"
      activePath="/admin/organizations"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Institution records owned by the organizations module. Institution verification evidence policy (SPEC-05) remains gated; no document uploads exist."
        title="Organization Management"
      />
      <AdminSection title="Institutions">
        {organizations.length === 0 ? (
          <AdminEmpty>No institutions are registered.</AdminEmpty>
        ) : (
          <ul className="grid gap-2">
            {organizations.map((organization) => (
              <li
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                key={organization.id}
              >
                <div>
                  <Link
                    className="font-semibold text-brand-teal hover:underline"
                    href={`/admin/organizations/${organization.id}`}
                  >
                    {organization.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {organization.legalName ?? "No legal name recorded"} ·
                    created {formatDate(organization.createdAt)}
                  </p>
                </div>
                <AdminBadge tone={statusTone(organization.status)}>
                  {organization.status}
                </AdminBadge>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </AdminShell>
  );
}
