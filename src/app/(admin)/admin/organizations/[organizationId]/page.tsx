import { ObjectId } from "mongodb";
import type { Metadata } from "next";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/vocaclin/button";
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
import { reviewInstitutionSettings } from "@/server/actions/admin/institution-settings";
import { manageSponsorship } from "@/server/actions/admin/sponsorship";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { organizationsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/organization-mongo-repository";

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
  const details =
    ObjectId.isValid(organizationId) &&
    context.permissions.some((item) => item.code === "organizations.manage")
      ? await (await getDatabase())
          .collection(organizationsCollectionName)
          .findOne({ _id: new ObjectId(organizationId) })
      : null;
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
      {details?.status === "active" &&
        details.sponsorshipRequest &&
        context.permissions.some((p) => p.code === "pilot.request") && (
          <form
            action={manageSponsorship}
            className="grid gap-3 rounded border p-4"
          >
            <h2>Sponsored access request</h2>
            <p>{details.sponsorshipRequest.reason}</p>
            <input type="hidden" name="organizationId" value={organizationId} />
            <label htmlFor="sponsorship-reason">
              Review reason
              <Input
                id="sponsorship-reason"
                name="reason"
                required
                maxLength={500}
              />
            </label>
            <Button>Request independent approval</Button>
          </form>
        )}
      {details?.status === "active" &&
        ["legal", "closure"].map((operation) => {
          const request = details[operation + "Request"];
          if (!request) return null;
          return (
            <form
              className="grid gap-3 rounded border p-4"
              key={operation}
              action={reviewInstitutionSettings}
            >
              <h2 className="font-semibold">
                {operation === "legal"
                  ? "Legal name correction"
                  : "Institution closure"}
              </h2>
              <p>
                {request.legalName} {request.reason}
              </p>
              <input
                type="hidden"
                name="organizationId"
                value={organizationId}
              />
              <input type="hidden" name="operation" value={operation} />
              <input
                type="hidden"
                name="revision"
                value={request.requestedAt.getTime()}
              />
              <label htmlFor={operation + "-reason"}>
                Review reason
                <Input
                  id={operation + "-reason"}
                  name="reason"
                  maxLength={500}
                  required
                />
              </label>
              <div className="flex gap-3">
                <Button name="decision" value="approve">
                  Approve
                </Button>
                <Button name="decision" value="reject" variant="outline">
                  Reject
                </Button>
              </div>
            </form>
          );
        })}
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
