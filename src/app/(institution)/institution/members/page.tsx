import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { InvitationManagement } from "@/features/organizations/components/invitation-management";
import { MemberInvitationForm } from "@/features/organizations/components/member-invitation-form";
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

  return (
    <main className="site-container flex min-h-screen flex-col gap-8 py-8 md:py-10">
      <Link
        className="text-sm font-medium text-primary hover:underline"
        href="/institution"
      >
        All organizations
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
            {organization.name}
          </p>
          <h1 className="mt-2 text-balance font-heading text-3xl leading-tight text-foreground md:text-4xl">
            Members
          </h1>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            {members.length} active{" "}
            {members.length === 1 ? "member" : "members"}
          </p>
        </div>
        <p className="rounded-lg bg-soft-teal px-3 py-2 text-sm text-foreground">
          Membership access is scoped to this organization.
        </p>
      </header>
      {membershipHasPermission(membership, organizationId, "members:invite") ? (
        <MemberInvitationForm organizationId={organizationId} />
      ) : null}
      <Alert>
        <AlertTitle>Roles are read-only for now</AlertTitle>
        <AlertDescription>
          Member roles are shown for reference. Role changes are unavailable
          until the role-to-permission policy is approved; no additional access
          can be granted from this screen.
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
          {members.map((member, index) => (
            <li
              key={member.id}
              className="grid grid-cols-[1fr_1.2fr] gap-4 px-5 py-4 text-sm leading-relaxed md:grid-cols-[1fr_1fr_1fr]"
            >
              <span className="font-medium text-foreground">
                Member {index + 1}
              </span>
              <span className="capitalize text-muted-foreground">
                {member.roles.join(", ")}
              </span>
              <time
                className="col-span-2 text-xs text-muted-foreground md:col-span-1"
                dateTime={member.joinedAt.toISOString()}
              >
                {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
                  member.joinedAt,
                )}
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
              Pending invitation links can be rotated or revoked. Expired links
              can be resent.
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
                status={invitation.status === "revoked" ? "revoked" : "pending"}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
