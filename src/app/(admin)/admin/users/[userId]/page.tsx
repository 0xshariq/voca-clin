import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminEmpty,
  AdminKeyValues,
  AdminSection,
  formatDateTime,
  statusTone,
} from "@/features/admin/components/admin-ui";
import { LearnerAccount } from "@/features/admin/components/learner-accounts";
import {
  assignStaffRolesAction,
  grantIndividualCapabilityAction,
  liftRestrictionAction,
  offboardStaffMemberAction,
  restrictIndividualCapabilityAction,
  revokeGrantAction,
  setStaffStatusAction,
} from "@/server/actions/admin/staff-actions";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import {
  resolveStaffCapabilities,
  staffPermissionDefinitions,
  staffRoles,
} from "@/server/modules/platform-operations";

export const metadata: Metadata = {
  title: "Staff access and permission history | Platform Operations | VocaClin",
};

export const instant = false;

export default async function StaffAccessDetailPage(
  props: PageProps<"/admin/users/[userId]">,
) {
  let [{ userId }, searchParams, context] = await Promise.all([
    props.params,
    props.searchParams,
    evaluateCurrentStaffAccess("staff.read"),
  ]);
  if (context.outcome.status !== "authorized")
    context = await evaluateCurrentStaffAccess("users.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath={`/admin/users/${userId}`}
      />
    );
  }
  const actor = context.outcome.actor;
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const runtime = await getPlatformOperationsRuntime();
  const staff = await runtime.staff.findByUserId(userId);
  const returnTo = `/admin/users/${userId}`;
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="User Management"
      activePath="/admin/users"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <p className="mb-3 text-sm">
        <Link className="text-brand-teal hover:underline" href="/admin/users">
          ← Back to User Management
        </Link>
      </p>
      {children}
    </AdminShell>
  );
  if (!staff && has("users.read"))
    return shell(
      <>
        <AdminFeedback searchParams={searchParams} />
        <LearnerAccount userId={userId} capabilities={capabilities} />
      </>,
    );
  if (!staff || !has("staff.read")) {
    return shell(
      <PageHeading
        description="No staff record exists for this internal user. Pending invitations create staff records only after verified activation."
        title="Staff record not found"
      />,
    );
  }
  const resolved = await resolveStaffCapabilities(userId, {
    staff: runtime.staff,
    catalog: runtime.catalog,
  });
  const [allGrants, allRestrictions] = await Promise.all([
    runtime.staff.listAllGrants(),
    runtime.staff.listAllRestrictions(),
  ]);
  const grants = allGrants.filter((grant) => grant.userId === userId);
  const restrictions = allRestrictions.filter(
    (restriction) => restriction.userId === userId,
  );
  const grantableCodes = staffPermissionDefinitions
    .filter(
      (definition) =>
        definition.grantable &&
        (definition.code !== "reviewer_qualifications.manage" ||
          staff.roles.some(
            (role) =>
              role === "platform_owner" || role === "platform_administrator",
          )),
    )
    .map((definition) => definition.code);
  const canManage = has("staff.manage");

  return shell(
    <>
      <PageHeading
        description={`Separate recorded role history from current effective access. Internal user ${staff.userId}.`}
        title="Staff access and permission history"
      />
      <AdminFeedback searchParams={searchParams} />

      <div className="grid gap-6">
        <AdminSection
          action={
            <AdminBadge tone={statusTone(staff.status)}>
              {staff.status}
            </AdminBadge>
          }
          title="Staff record"
        >
          <AdminKeyValues
            entries={[
              ["Staff record", staff.id],
              ["Status", staff.status],
              [
                "Recorded roles",
                staff.roles.length > 0 ? staff.roles.join(", ") : "None",
              ],
              ["Created", formatDateTime(staff.createdAt)],
              ["Updated", formatDateTime(staff.updatedAt)],
              [
                "Staff MFA",
                "Required — verified second factor assurance needed for every staff operation",
              ],
            ]}
          />
        </AdminSection>

        <AdminSection
          description="Role capabilities, then active individual grants, then overriding restrictions. Expired grants and lifted restrictions are ignored."
          title="Effective access"
        >
          {resolved.permissions.length === 0 ? (
            <AdminEmpty>
              This staff member currently has no effective capabilities.
            </AdminEmpty>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {resolved.permissions.map((permission) => (
                <li
                  key={`${permission.code}:${permission.scope}:${permission.capability}`}
                >
                  <AdminBadge tone="info">
                    {permission.code} ({permission.capability})
                  </AdminBadge>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection title="Individual grants and restrictions">
          {grants.length === 0 && restrictions.length === 0 ? (
            <AdminEmpty>
              No individual grants or restrictions are recorded.
            </AdminEmpty>
          ) : (
            <div className="grid gap-4">
              {grants.map((grant) => (
                <div
                  className="rounded-lg border border-border p-3"
                  key={grant.id}
                >
                  <p className="text-sm font-semibold">
                    Grant: {grant.code} ({grant.capability}) · scope{" "}
                    {grant.scope}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Reason: {grant.reason} · expires{" "}
                    {formatDateTime(grant.expiresAt)}
                    {grant.revokedAt
                      ? ` · revoked ${formatDateTime(grant.revokedAt)}`
                      : ""}
                  </p>
                  {canManage && !grant.revokedAt ? (
                    <form
                      action={revokeGrantAction}
                      className="mt-2 flex flex-wrap items-end gap-2"
                    >
                      <input name="returnTo" type="hidden" value={returnTo} />
                      <input name="grantId" type="hidden" value={grant.id} />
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
                        Revoke grant
                      </button>
                    </form>
                  ) : null}
                </div>
              ))}
              {restrictions.map((restriction) => (
                <div
                  className="rounded-lg border border-border p-3"
                  key={restriction.id}
                >
                  <p className="text-sm font-semibold">
                    Restriction: {restriction.code} ({restriction.capability}) ·
                    scope {restriction.scope}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Reason: {restriction.reason} · recorded{" "}
                    {formatDateTime(restriction.createdAt)}
                    {restriction.expiresAt
                      ? ` · expires ${formatDateTime(restriction.expiresAt)}`
                      : ""}
                    {restriction.liftedAt
                      ? ` · lifted ${formatDateTime(restriction.liftedAt)}`
                      : ""}
                  </p>
                  {canManage && !restriction.liftedAt ? (
                    <form action={liftRestrictionAction} className="mt-2">
                      <input name="returnTo" type="hidden" value={returnTo} />
                      <input
                        name="restrictionId"
                        type="hidden"
                        value={restriction.id}
                      />
                      <button
                        className="min-h-9 rounded-lg border border-border px-3 text-sm font-semibold"
                        type="submit"
                      >
                        Lift restriction
                      </button>
                    </form>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </AdminSection>

        {canManage ? (
          <>
            <AdminSection
              description="Protected Platform Owner/Admin changes require Platform Owner authority and an approved independent approval request. Nobody can change their own roles."
              title="Manage roles"
            >
              <form action={assignStaffRolesAction} className="grid gap-3">
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="staffId" type="hidden" value={staff.id} />
                <fieldset className="grid gap-1 sm:grid-cols-2">
                  <legend className="mb-1 text-sm font-semibold">Roles</legend>
                  {staffRoles.map((role) => (
                    <label
                      className="flex items-center gap-2 text-sm"
                      key={role}
                    >
                      <input
                        defaultChecked={staff.roles.includes(role)}
                        name="roles"
                        type="checkbox"
                        value={role}
                      />
                      {role}
                    </label>
                  ))}
                </fieldset>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm">
                    Reason
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="reason"
                      required
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Approval request ID (required for Owner/Admin changes)
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="approvalRequestId"
                    />
                  </label>
                </div>
                {has("staff.owner_manage") && (
                  <button
                    type="submit"
                    name="requestRoleApproval"
                    value="yes"
                    className="rounded border p-2"
                  >
                    Request protected role approval
                  </button>
                )}
                <button
                  className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                  type="submit"
                >
                  Save roles
                </button>
              </form>
            </AdminSection>

            <div className="grid gap-6 md:grid-cols-2">
              <AdminSection title="Suspend or reactivate">
                <form action={setStaffStatusAction} className="grid gap-3">
                  <input name="returnTo" type="hidden" value={returnTo} />
                  <input name="staffId" type="hidden" value={staff.id} />
                  <label className="grid gap-1 text-sm">
                    New status
                    <select
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="status"
                    >
                      <option value="suspended">Suspended</option>
                      <option value="active">Active</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">
                    Reason
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="reason"
                      required
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Approval request ID (privileged records only)
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="approvalRequestId"
                    />
                  </label>
                  <button
                    className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                    type="submit"
                  >
                    Update status
                  </button>
                </form>
              </AdminSection>

              <AdminSection
                description="Staff offboarding revokes staff status, removes roles, terminates grants, revokes provider sessions where supported and preserves history. The personal learner account is not disabled."
                title="Offboard staff member"
              >
                <form action={offboardStaffMemberAction} className="grid gap-3">
                  <input name="returnTo" type="hidden" value={returnTo} />
                  <input name="staffId" type="hidden" value={staff.id} />
                  <label className="grid gap-1 text-sm">
                    Reason
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="reason"
                      required
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Approval request ID (privileged records only)
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="approvalRequestId"
                    />
                  </label>
                  <button
                    className="min-h-9 w-fit rounded-lg border border-coral px-3 text-sm font-semibold text-coral"
                    type="submit"
                  >
                    Offboard staff member
                  </button>
                </form>
              </AdminSection>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <AdminSection
                description="Only non-security-sensitive capabilities can be granted individually; grants always expire within 30 days and never assign protected roles."
                title="Grant individual capability"
              >
                <form
                  action={grantIndividualCapabilityAction}
                  className="grid gap-3"
                >
                  <input name="returnTo" type="hidden" value={returnTo} />
                  <input name="targetUserId" type="hidden" value={userId} />
                  <label className="grid gap-1 text-sm">
                    Capability
                    <select
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="code"
                    >
                      {grantableCodes.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">
                    Expires at (UTC)
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="expiresAt"
                      required
                      type="datetime-local"
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Reason
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="reason"
                      required
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Approval request ID (privileged staff only)
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="approvalRequestId"
                    />
                  </label>
                  <button
                    className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                    type="submit"
                  >
                    Record grant
                  </button>
                </form>
              </AdminSection>

              <AdminSection
                description="Explicit restrictions always outrank grants and apply immediately at evaluation."
                title="Record individual restriction"
              >
                <form
                  action={restrictIndividualCapabilityAction}
                  className="grid gap-3"
                >
                  <input name="returnTo" type="hidden" value={returnTo} />
                  <input name="targetUserId" type="hidden" value={userId} />
                  <label className="grid gap-1 text-sm">
                    Capability
                    <select
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="code"
                    >
                      {staffPermissionDefinitions.map((definition) => (
                        <option key={definition.code} value={definition.code}>
                          {definition.code}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">
                    Optional expiry (UTC)
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="expiresAt"
                      type="datetime-local"
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Reason
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="reason"
                      required
                    />
                  </label>
                  <button
                    className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                    type="submit"
                  >
                    Record restriction
                  </button>
                </form>
              </AdminSection>
            </div>
          </>
        ) : null}
      </div>
    </>,
  );
}
