import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminKeyValues,
  AdminSection,
  formatDateTime,
  statusTone,
} from "@/features/admin/components/admin-ui";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export const metadata: Metadata = {
  title: "Institution | Platform Operations | VocaClin",
};

export const instant = false;

export default async function AdminOrganizationDetailPage(
  props: PageProps<"/admin/organizations/[organizationId]">,
) {
  const [{ organizationId }, context] = await Promise.all([
    props.params,
    evaluateCurrentStaffAccess("organizations.read"),
  ]);
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath={`/admin/organizations/${organizationId}`}
      />
    );
  }
  const actor = context.outcome.actor;
  const capabilities = context.permissions.map((permission) => permission.code);
  const runtime = await getOrganizationsRuntime();
  const organization = await runtime.organizations.findByIdForTenant({
    organizationId,
  });
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="Organization Management"
      activePath="/admin/organizations"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <p className="mb-3 text-sm">
        <Link
          className="text-brand-teal hover:underline"
          href="/admin/organizations"
        >
          ← Back to Organization Management
        </Link>
      </p>
      {children}
    </AdminShell>
  );
  if (!organization) {
    return shell(
      <PageHeading
        description="The institution record was not found."
        title="Institution not found"
      />,
    );
  }
  return shell(
    <>
      <PageHeading
        description="Read-only institution governance detail. Status changes are owned by the organizations module and require its dedicated workflows."
        title={organization.name}
      />
      <AdminSection
        action={
          <AdminBadge tone={statusTone(organization.status)}>
            {organization.status}
          </AdminBadge>
        }
        title="Institution record"
      >
        <AdminKeyValues
          entries={[
            ["Institution ID", organization.id],
            ["Legal name", organization.legalName ?? "Not recorded"],
            ["Status", organization.status],
            ["Created", formatDateTime(organization.createdAt)],
            ["Created by", organization.createdByUserId],
            [
              "Verification",
              "Evidence policy gated (SPEC-05); verifiedAt is not set",
            ],
          ]}
        />
      </AdminSection>
    </>,
  );
}
