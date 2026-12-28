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
  statusTone,
} from "@/features/admin/components/admin-ui";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export const metadata: Metadata = {
  title: "Credential Management | Platform Operations | VocaClin",
  description: "VocaClin course-completion record administration.",
};

export const instant = false;

export default async function AdminCredentialsPage(
  props: PageProps<"/admin/credentials">,
) {
  const searchParams = await props.searchParams;
  const context = await evaluateCurrentStaffAccess("credentials.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/credentials"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const runtime = await getCredentialsRuntime();
  const credentials = await runtime.credentials.listRecent(100);

  return (
    <AdminShell
      activeLabel="Credential Management"
      activePath="/admin/credentials"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Phase 12 boundaries: VocaClin course-completion records only. Status changes and neutral presentation corrections require an independent approval and are recorded in append-only history."
        title="Credential Management"
      />
      <AdminFeedback searchParams={searchParams} />
      <AdminSection title="VocaClin course-completion records">
        {credentials.length === 0 ? (
          <AdminEmpty>No VocaClin completion records are recorded.</AdminEmpty>
        ) : (
          <ul className="grid gap-2">
            {credentials.map((credential) => (
              <li
                className="rounded-lg border border-border px-3 py-2"
                key={credential.id}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    className="font-semibold text-brand-teal hover:underline"
                    href={`/admin/credentials/${credential.id}`}
                  >
                    {credential.displayTitle}
                  </Link>
                  <AdminBadge tone={statusTone(credential.status)}>
                    {credential.status}
                  </AdminBadge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Issued {formatDateTime(credential.issuedAt)} · revision{" "}
                  {credential.revision} · record {credential.id}
                </p>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </AdminShell>
  );
}
