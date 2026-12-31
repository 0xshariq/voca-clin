import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/vocaclin/badge";
import { Button } from "@/components/vocaclin/button";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import { InvitationManagement } from "@/features/organizations/components/invitation-management";
import { MemberInvitationForm } from "@/features/organizations/components/member-invitation-form";
import { changeOrganizationMemberRoleAction } from "@/server/actions/organizations/change-member-role";
import { removeOrganizationMemberAction } from "@/server/actions/organizations/remove-member";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import {
  canRemoveOrganizationMember,
  isOrdinaryOrganizationRole,
  membershipHasPermission,
  type OrganizationMembership,
  type OrganizationRole,
  ordinaryOrganizationRoles,
  organizationRoles,
} from "@/server/modules/organizations";

export const metadata: Metadata = {
  title: "Members | VocaClin Institution",
  description: "Manage organization membership, roles and invitations.",
};

export const instant = false;

const roleLabels: Record<OrganizationRole, string> = {
  owner: "Owner",
  admin: "Admin",
  coordinator: "Coordinator",
  teacher: "Teacher",
  evaluator: "Evaluator",
  learner: "Learner",
};

function RoleLegend() {
  return (
    <dl className="grid gap-2 text-sm leading-relaxed text-muted-foreground">
      <div>
        <dt className="inline font-medium text-foreground">Owner</dt>{" "}
        <dd className="inline">
          — full organization control including ownership and admin changes.
        </dd>
      </div>
      <div>
        <dt className="inline font-medium text-foreground">Admin</dt>{" "}
        <dd className="inline">
          — manages ordinary roles, cohorts, assignments and authoring.
        </dd>
      </div>
      <div>
        <dt className="inline font-medium text-foreground">Coordinator</dt>{" "}
        <dd className="inline">
          — manages cohorts, assignments and institutional authoring.
        </dd>
      </div>
      <div>
        <dt className="inline font-medium text-foreground">Teacher</dt>{" "}
        <dd className="inline">
          — read-only access to cohorts, assignments, question banks,
          examinations and reports.
        </dd>
      </div>
      <div>
        <dt className="inline font-medium text-foreground">Evaluator</dt>{" "}
        <dd className="inline">
          — organization read access only in this release.
        </dd>
      </div>
      <div>
        <dt className="inline font-medium text-foreground">Learner</dt>{" "}
        <dd className="inline">
          — assigned learning and examination participation.
        </dd>
      </div>
    </dl>
  );
}

export default async function OrganizationMembersPage({
  searchParams,
}: PageProps<"/institution/members">) {
  await connection();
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
  const navigation = buildInstitutionNavigation({
    organizationId,
    membership,
    activeLabel: "Members",
  });
  const actorIsOwner = membership.roles.includes("owner");
  const actorIsAdmin = membership.roles.includes("admin");
  const actorCanManageRoles = actorIsOwner || actorIsAdmin;
  const activeOwners = members.filter((member) =>
    member.roles.includes("owner"),
  );
  const lastOwnerUserId =
    activeOwners.length === 1 ? activeOwners[0].userId : null;
  const query = `organizationId=${encodeURIComponent(organizationId)}`;
  const errorMessages: Record<string, string> = {
    "owner-required":
      "The organization must retain at least one active owner. Transfer ownership before changing or removing this member.",
    "self-removal": "You cannot remove or change your own membership here.",
    confirm:
      "Confirm the privileged role change or member removal before submitting.",
    forbidden:
      "Your role cannot perform this change. Admins can manage ordinary members only.",
    "roles-required": "Choose at least one role for the member.",
    invalid: "The role change request was invalid.",
    "role-failed": "The role change could not be saved. Try again.",
    "remove-failed": "The membership could not be removed. Try again.",
    "not-found": "The member is no longer active in this organization.",
  };
  const errorMessage =
    typeof params.error === "string" ? errorMessages[params.error] : undefined;

  const memberCapabilities = (member: OrganizationMembership) => {
    const targetIsOrdinary = member.roles.every(isOrdinaryOrganizationRole);
    const isSelf = member.userId === actor.userId;
    const manageable =
      !isSelf && (actorIsOwner || (actorIsAdmin && targetIsOrdinary));
    const assignableRoles: readonly OrganizationRole[] = actorIsOwner
      ? organizationRoles
      : ordinaryOrganizationRoles;
    return {
      manageable,
      isSelf,
      assignableRoles,
      removable: !isSelf && canRemoveOrganizationMember(membership, member),
    };
  };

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
          {organization.name}
        </Link>
        <PageHeading
          eyebrow={organization.name}
          title="Members"
          description={`${members.length} active ${members.length === 1 ? "member" : "members"} · role changes take effect on the member's next request.`}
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
            Membership removed. Assignment access was revoked and learning
            history was preserved.
          </output>
        ) : null}
        {params.roleUpdated === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Member roles updated and recorded in the audit log.
          </output>
        ) : null}
        {errorMessage ? (
          <output className="rounded-lg border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground">
            {errorMessage}
          </output>
        ) : null}
        <Alert>
          <AlertTitle>Role management boundaries</AlertTitle>
          <AlertDescription>
            Owners manage every role, including admin and owner changes, subject
            to last-owner protection. Admins can manage Coordinator, Teacher,
            Evaluator and Learner roles on ordinary members only. Members cannot
            change their own roles. Privileged changes require confirmation and
            are audited.
          </AlertDescription>
        </Alert>
        <section aria-label="Organization members" className="grid gap-4">
          {members.map((member) => {
            const capabilities = memberCapabilities(member);
            const isLastOwner = member.userId === lastOwnerUserId;
            return (
              <article
                key={member.id}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-medium text-foreground">
                      Member{" "}
                      <span className="text-muted-foreground">
                        {member.userId}
                      </span>
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Joined{" "}
                      <time dateTime={member.joinedAt.toISOString()}>
                        {new Intl.DateTimeFormat("en", {
                          dateStyle: "medium",
                        }).format(member.joinedAt)}
                      </time>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {member.roles.map((role) => (
                      <Badge
                        key={role}
                        tone={role === "owner" ? "warning" : "info"}
                      >
                        {roleLabels[role]}
                      </Badge>
                    ))}
                  </div>
                </div>
                {isLastOwner ? (
                  <p className="mt-3 rounded-lg bg-amber/20 px-3 py-2 text-xs leading-relaxed text-ink">
                    Last active owner — cannot be removed or demoted without
                    first granting the Owner role to another member.
                  </p>
                ) : null}
                {!capabilities.manageable && !capabilities.removable ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {capabilities.isSelf
                      ? "Manage your own roles through another owner or admin."
                      : "Your role cannot modify this member."}
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 border-t border-border pt-4 lg:grid-cols-2">
                    {capabilities.manageable ? (
                      <details className="rounded-lg border border-border p-3">
                        <summary className="cursor-pointer text-sm font-medium text-primary">
                          Change roles
                        </summary>
                        <form
                          action={changeOrganizationMemberRoleAction}
                          className="mt-3 grid gap-3"
                        >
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
                          <fieldset className="grid gap-2">
                            <legend className="text-sm font-medium text-foreground">
                              Organization roles
                            </legend>
                            {capabilities.assignableRoles.map((role) => (
                              <label
                                key={role}
                                className="flex items-center gap-2 text-sm text-foreground"
                              >
                                <input
                                  type="checkbox"
                                  name="roles"
                                  value={role}
                                  defaultChecked={member.roles.includes(role)}
                                />
                                {roleLabels[role]}
                              </label>
                            ))}
                          </fieldset>
                          {actorIsOwner ||
                          member.roles.some(
                            (role) => role === "owner" || role === "admin",
                          ) ? (
                            <label className="flex items-start gap-2 rounded-lg bg-muted p-3 text-xs leading-relaxed text-foreground">
                              <input
                                type="checkbox"
                                name="confirmed"
                                value="yes"
                                className="mt-0.5"
                              />
                              <span>
                                I confirm this change. Adding or removing the
                                Owner or Admin role requires explicit
                                confirmation and is audited.
                              </span>
                            </label>
                          ) : null}
                          <Button className="self-start" type="submit">
                            Save roles
                          </Button>
                        </form>
                      </details>
                    ) : null}
                    {capabilities.removable ? (
                      <details className="rounded-lg border border-destructive/30 p-3">
                        <summary className="cursor-pointer text-sm font-medium text-destructive">
                          Remove member
                        </summary>
                        <form
                          action={removeOrganizationMemberAction}
                          className="mt-3 grid gap-3"
                        >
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
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            Removal immediately prevents further organization
                            access and revokes assignment-derived access.
                            Learning and examination history is preserved, and
                            the learner&apos;s personal data is unaffected.
                          </p>
                          <label className="flex items-start gap-2 text-xs leading-relaxed text-foreground">
                            <input
                              type="checkbox"
                              name="confirmed"
                              value="yes"
                              required
                              className="mt-0.5"
                            />
                            <span>
                              I confirm removing this member from the
                              organization.
                            </span>
                          </label>
                          <Button
                            className="self-start"
                            type="submit"
                            variant="destructive"
                          >
                            Remove member
                          </Button>
                        </form>
                      </details>
                    ) : null}
                  </div>
                )}
              </article>
            );
          })}
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-heading text-lg font-semibold text-foreground">
              What each role can do
            </h2>
            <div className="mt-3">
              <RoleLegend />
            </div>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Individual learner activity stays private unless the learner is
            covered by an institutional assignment. Pending invitations are not
            counted as members.{" "}
            {actorCanManageRoles
              ? ""
              : "Only owners and admins can change roles."}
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
        <p className="text-xs text-muted-foreground">
          <Link
            className="font-medium text-primary hover:underline"
            href={`/institution/reports?${query}`}
          >
            View institution reports
          </Link>
        </p>
      </main>
    </InstitutionShell>
  );
}
