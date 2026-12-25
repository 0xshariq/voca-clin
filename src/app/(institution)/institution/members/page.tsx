import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/vocaclin/button";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { InvitationManagement } from "@/features/organizations/components/invitation-management";
import { MemberInvitationForm } from "@/features/organizations/components/member-invitation-form";
import { removeOrganizationMemberAction } from "@/server/actions/organizations/remove-member";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { membershipHasPermission } from "@/server/modules/organizations";

export const metadata: Metadata = {
  title: "Members | VocaClin Institution",
  description: "View organization membership and tenant-scoped roles.",
};

export const instant = false;

export default async function OrganizationMembersPage({
  searchParams,
}: PageProps<"/institution/members">) {
  const user = await currentUser();
  if (!user) redirect("/sign-in?redirect_url=%2Finstitution%2Fmembers");
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in?redirect_url=%2Finstitution%2Fmembers");
  const params = await searchParams;
  const organizationId = Array.isArray(params.organizationId)
    ? params.organizationId[0]
    : params.organizationId;
  if (!organizationId) redirect("/institution");

  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId,
    userId: actor.userId,
  });
  if (
    !membership ||
    !membershipHasPermission(membership, organizationId, "members:read")
  )
    redirect("/institution");
  const canManageInvitations = membershipHasPermission(
    membership,
    organizationId,
    "members:invite",
  );
  const [organization, members, invitations] = await Promise.all([
    runtime.organizations.findByIdForTenant({ organizationId }),
    runtime.memberships.listForOrganization({ organizationId }),
    canManageInvitations
      ? runtime.invitations.listOutstanding({ organizationId })
      : Promise.resolve([]),
  ]);
  if (!organization) redirect("/institution");
  const organizationQuery = `organizationId=${encodeURIComponent(organizationId)}`;
  const navigation = [
    { href: "/institution", label: "Organizations" },
    {
      href: `/institution/members?${organizationQuery}`,
      label: "Members",
      active: true,
    },
    ...(membershipHasPermission(membership, organizationId, "cohorts:read")
      ? [
          {
            href: `/institution/cohorts?${organizationQuery}`,
            label: "Cohorts",
          },
        ]
      : []),
    ...(membershipHasPermission(membership, organizationId, "assignments:read")
      ? [
          {
            href: `/institution/assignments?${organizationQuery}`,
            label: "Assignments",
          },
        ]
      : []),
  ];

  return (
    <InstitutionShell activeLabel="Members" navigation={navigation}>
      <main
        className="site-container flex flex-col gap-8 py-8 md:py-10"
        id="main-content"
        tabIndex={-1}
      >
        <Link
          className="text-sm font-medium text-primary hover:underline"
          href="/institution"
        >
          All organizations
        </Link>
        <PageHeading
          eyebrow={organization.name}
          title="Members"
          description={`${members.length} active ${members.length === 1 ? "member" : "members"}`}
          action={
            <p className="rounded-lg bg-soft-teal px-3 py-2 text-sm text-foreground">
              Membership access is scoped to this organization.
            </p>
          }
        />
        {membershipHasPermission(
          membership,
          organizationId,
          "members:invite",
        ) ? (
          <MemberInvitationForm organizationId={organizationId} />
        ) : null}
        {params.removed === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Membership removed.
          </output>
        ) : null}
        {params.error ? (
          <output className="rounded-lg border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground">
            {params.error === "owner-required"
              ? "The organization must retain at least one owner."
              : params.error === "self-removal"
                ? "You cannot remove your own membership from this screen."
                : "The membership could not be removed."}
          </output>
        ) : null}
        <Alert>
          <AlertTitle>Role changes are disabled</AlertTitle>
          <AlertDescription>
            Role assignments remain read-only in this member workspace. Removing
            a membership revokes that user&apos;s access to this organization;
            it does not delete their account or private learning data.
          </AlertDescription>
        </Alert>
        <section
          aria-label="Organization members"
          className="overflow-hidden rounded-2xl border border-border bg-card"
        >
          <div className="grid grid-cols-[1fr_1.2fr] gap-4 bg-muted px-5 py-3 text-xs font-semibold text-muted-foreground md:grid-cols-[1fr_1fr_1fr]">
            <span>Member</span>
            <span>Organization role</span>
            <span className="hidden md:block">Joined</span>
          </div>
          <ul className="list-none divide-y divide-border p-0">
            {members.map((member) => (
              <li
                key={member.id}
                className="grid grid-cols-[1fr_1.2fr] gap-4 px-5 py-4 text-sm leading-relaxed md:grid-cols-[1fr_1fr_1fr]"
              >
                <div className="flex flex-col gap-2">
                  <span className="font-medium text-foreground">
                    Member {member.userId}
                  </span>
                  {membershipHasPermission(
                    membership,
                    organizationId,
                    "members:manage",
                  ) && member.userId !== actor.userId ? (
                    <form action={removeOrganizationMemberAction}>
                      <input
                        type="hidden"
                        name="organizationId"
                        value={organizationId}
                      />
                      <input
                        type="hidden"
                        name="userId"
                        value={member.userId}
                      />
                      <Button
                        className="h-auto min-h-0 px-1 py-1 text-sm text-destructive underline-offset-4 hover:underline"
                        type="submit"
                        variant="ghost"
                      >
                        Remove from organization
                      </Button>
                    </form>
                  ) : null}
                </div>
                <span className="capitalize text-muted-foreground">
                  {member.roles.join(", ")}
                </span>
                <time
                  className="col-span-2 text-xs text-muted-foreground md:col-span-1"
                  dateTime={member.joinedAt.toISOString()}
                >
                  {new Intl.DateTimeFormat("en", {
                    dateStyle: "medium",
                  }).format(member.joinedAt)}
                </time>
              </li>
            ))}
          </ul>
          <p className="border-t border-border px-5 py-4 text-xs leading-relaxed text-muted-foreground">
            Individual learner activity stays private unless the learner
            explicitly shares it. Pending invitations are not counted as seats.
          </p>
        </section>
        {canManageInvitations && invitations.length ? (
          <section
            className="rounded-2xl border border-border bg-card"
            aria-labelledby="pending-invitations-title"
          >
            <div className="border-b border-border px-5 py-4">
              <h2
                id="pending-invitations-title"
                className="font-heading text-xl text-foreground"
              >
                Invitations
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Pending invitation links can be rotated or revoked. Expired
                links can be resent.
              </p>
            </div>
            <ul className="list-none p-0">
              {invitations.map((invitation) => (
                <InvitationManagement
                  key={invitation.id}
                  organizationId={organizationId}
                  invitationId={invitation.id}
                  email={invitation.email}
                  expiresAt={invitation.expiresAt}
                  expired={invitation.expiresAt <= new Date()}
                  status={
                    invitation.status === "revoked" ? "revoked" : "pending"
                  }
                />
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </InstitutionShell>
  );
}
