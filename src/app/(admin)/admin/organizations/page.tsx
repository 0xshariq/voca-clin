import type { Metadata } from "next";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/vocaclin/button";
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
import { reviewInstitution } from "@/server/actions/admin/institution-applications";
import { institutionApplications } from "@/server/application/composition/institution-applications";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { applicationFields } from "@/shared/contracts/organizations/create-organization";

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
  const applications = capabilities.includes("organizations.manage")
    ? await (await institutionApplications())
        .find({ status: { $in: ["submitted", "under review"] } })
        .sort({ updatedAt: 1 })
        .limit(100)
        .toArray()
    : [];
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
      {capabilities.includes("organizations.manage") && (
        <AdminSection title="Pilot applications">
          {!applications.length && (
            <AdminEmpty>No applications awaiting review.</AdminEmpty>
          )}
          {applications.map((item) => (
            <details key={item._id} className="rounded border p-4">
              <summary className="cursor-pointer font-semibold">
                {item.values.name} · {item.status}
              </summary>
              <dl className="grid gap-2 py-4">
                {Object.entries(applicationFields).map(([key, label]) => (
                  <div key={key}>
                    <dt className="font-semibold">{label}</dt>
                    <dd>{item.values[key]}</dd>
                  </div>
                ))}
              </dl>
              {item.requestId && (
                <Link href={"/admin/approvals/" + item.requestId}>
                  View independent approval
                </Link>
              )}
              <form action={reviewInstitution} className="grid gap-3">
                <input type="hidden" name="id" value={item._id} />
                <label htmlFor={item._id + "-reason"}>
                  Reason or message to applicant
                  <Input
                    id={item._id + "-reason"}
                    name="reason"
                    required
                    maxLength={500}
                  />
                </label>
                <label htmlFor={item._id + "-evidence"}>
                  Company evidence references for legitimacy and representative
                  authority
                  <Input
                    id={item._id + "-evidence"}
                    name="evidence"
                    maxLength={500}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    "under review",
                    "additional information required",
                    "rejected",
                    "request",
                  ].map((op) => (
                    <Button
                      key={op}
                      name="operation"
                      value={op}
                      type="submit"
                      variant="outline"
                    >
                      {op === "request" ? "Request pilot activation" : op}
                    </Button>
                  ))}
                </div>
              </form>
            </details>
          ))}
        </AdminSection>
      )}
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
