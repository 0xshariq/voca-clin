import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/vocaclin/badge";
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
import { InviteStaffForm } from "@/features/admin/components/invite-staff-form";
import { LearnerAccounts } from "@/features/admin/components/learner-accounts";
import { revokeStaffInvitationAction } from "@/server/actions/admin/staff-actions";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export const metadata: Metadata = {
  title: "User Management | Platform Operations | VocaClin",
  description: "Staff roster, pending invitations and staff access governance.",
};

export const instant = false;

export default async function AdminUsersPage(props: PageProps<"/admin/users">) {
  const searchParams = await props.searchParams;
  let context = await evaluateCurrentStaffAccess("staff.read");
  if (context.outcome.status !== "authorized")
    context = await evaluateCurrentStaffAccess("users.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/users"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const runtime = await getPlatformOperationsRuntime();
  const [staff, invitations] = await Promise.all([
    has("staff.read") ? runtime.staff.listStaff() : [],
    has("staff.read") ? runtime.staff.listInvitations() : [],
  ]);
  return (
    <AdminShell
      activeLabel="User Management"
      activePath="/admin/users"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Staff roster, pending invitations and access governance. Learner account operations remain owned by the identity module."
        title="User Management"
      />
      <AdminFeedback searchParams={searchParams} />

      {has("users.read") && (
        <LearnerAccounts
          query={
            typeof searchParams.learner === "string" ? searchParams.learner : ""
          }
        />
      )}
      {has("staff.read") && (
        <div className="grid gap-6">
          <AdminSection
            description="Role labels never resolve effective access by themselves. Open a staff record for effective capabilities, grants, restrictions and history."
            title="Staff roster"
          >
            {staff.length === 0 ? (
              <AdminEmpty>
                No staff records are recorded. The guarded bootstrap command
                creates the first Platform Owner in an authorized environment.
              </AdminEmpty>
            ) : (
              <ul className="grid gap-3">
                {staff.map((member) => (
                  <li
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border px-3 py-3"
                    key={member.id}
                  >
                    <div>
                      <Link
                        className="font-semibold text-brand-teal hover:underline"
                        href={`/admin/users/${member.userId}`}
                      >
                        Staff record {member.id}
                      </Link>
                      <p className="mt-1 text-xs text-muted-foreground">
                        User {member.userId} · roles:{" "}
                        {member.roles.length > 0
                          ? member.roles.join(", ")
                          : "none"}{" "}
                        · updated {formatDateTime(member.updatedAt)}
                      </p>
                    </div>
                    <AdminBadge tone={statusTone(member.status)}>
                      {member.status}
                    </AdminBadge>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>

          <AdminSection
            description="Invitations are single-use, expiring and revocable. Pending staff receive no active permissions."
            title="Staff invitations"
          >
            {invitations.length === 0 ? (
              <AdminEmpty>No staff invitations are recorded.</AdminEmpty>
            ) : (
              <ul className="grid gap-3">
                {invitations.map((invitation) => (
                  <li
                    className="rounded-lg border border-border px-3 py-3"
                    key={invitation.id}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {invitation.intendedEmail}
                      </span>
                      <Badge tone={statusTone(invitation.status)}>
                        {invitation.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Roles: {invitation.roles.join(", ")} · expires{" "}
                      {formatDateTime(invitation.expiresAt)} · invited by{" "}
                      {invitation.invitedByUserId}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Reason: {invitation.reason}
                    </p>
                    {invitation.status === "pending" && has("staff.manage") ? (
                      <form
                        action={revokeStaffInvitationAction}
                        className="mt-2 flex flex-wrap items-end gap-2"
                      >
                        <input
                          name="returnTo"
                          type="hidden"
                          value="/admin/users"
                        />
                        <input
                          name="invitationId"
                          type="hidden"
                          value={invitation.id}
                        />
                        <label className="grid gap-1 text-sm">
                          Revocation reason
                          <input
                            className="h-9 rounded-lg border border-input bg-background px-3"
                            name="reason"
                            required
                          />
                        </label>
                        <button
                          className="min-h-9 rounded-lg border border-coral px-3 text-sm font-semibold text-coral"
                          type="submit"
                        >
                          Revoke invitation
                        </button>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>

          {has("staff.manage") ? (
            <AdminSection
              description="Creates a pending invitation bound to the intended verified identity. Requires fresh multi-factor verification."
              title="Create pending staff invitation"
            >
              <InviteStaffForm />
            </AdminSection>
          ) : null}
        </div>
      )}
    </AdminShell>
  );
}
