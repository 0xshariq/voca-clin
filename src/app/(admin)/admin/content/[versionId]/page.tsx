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
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export const metadata: Metadata = {
  title: "Content version governance | Platform Operations | VocaClin",
};

export const instant = false;

export default async function AdminContentDetailPage(
  props: PageProps<"/admin/content/[versionId]">,
) {
  const [{ versionId }, context] = await Promise.all([
    props.params,
    evaluateCurrentStaffAccess("content.governance"),
  ]);
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath={`/admin/content/${versionId}`}
      />
    );
  }
  const actor = context.outcome.actor;
  const capabilities = context.permissions.map((permission) => permission.code);
  const runtime = await getGovernanceRuntime();
  const record = await runtime.content.findById(versionId);
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="Content"
      activePath="/admin/content"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <p className="mb-3 text-sm">
        <Link className="text-brand-teal hover:underline" href="/admin/content">
          ← Back to Content
        </Link>
      </p>
      {children}
    </AdminShell>
  );
  if (!record) {
    return shell(
      <PageHeading
        description="The content record was not found."
        title="Content record not found"
      />,
    );
  }
  return shell(
    <>
      <PageHeading
        description="Exact-version governance view. Publication decisions are owned by the governance module and require approved independent publication approval."
        title={`Content record ${record.id}`}
      />
      <AdminSection
        action={
          <AdminBadge tone={statusTone(record.status)}>
            {record.status}
          </AdminBadge>
        }
        title="Record"
      >
        <AdminKeyValues
          entries={[
            ["Content type", record.contentType],
            ["Owner", `${record.owner.type} (${record.owner.id})`],
            [
              "Source",
              record.source
                ? `${record.source.type}:${record.source.id}`
                : "None",
            ],
            [
              "Current version",
              record.currentVersion
                ? `${record.currentVersion.module} v${record.currentVersion.versionId}`
                : "None",
            ],
            ["Active review", record.activeReviewId ?? "None"],
            ["Created", formatDateTime(record.createdAt)],
            ["Updated", formatDateTime(record.updatedAt)],
          ]}
        />
      </AdminSection>
    </>,
  );
}
