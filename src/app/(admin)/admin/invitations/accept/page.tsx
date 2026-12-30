import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/vocaclin/button";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { AdminNotice } from "@/features/admin/components/admin-ui";
import { acceptStaffInvitationAction } from "@/server/actions/admin/staff-actions";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";

export const metadata: Metadata = {
  title: "Accept staff invitation | VocaClin",
  description: "Activate a pending VocaClin staff invitation.",
};

export const instant = false;

export default async function AcceptStaffInvitationPage(
  props: PageProps<"/admin/invitations/accept">,
) {
  const searchParams = await props.searchParams;
  const token =
    typeof searchParams.token === "string" ? searchParams.token : "";
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  return (
    <AdminShell
      activeLabel="Accept staff invitation"
      activePath="/admin/invitations/accept"
      capabilities={[]}
    >
      <PageHeading
        description="The invitation is single-use and expiring. Activation requires signing in with the intended verified identity; possessing the link never grants authority."
        title="Accept staff invitation"
      />
      {searchParams.error ? (
        <AdminNotice tone="critical">
          {typeof searchParams.error === "string"
            ? searchParams.error
            : "Activation failed."}
        </AdminNotice>
      ) : null}
      {!actor ? (
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm">
            Sign in with the identity that received the invitation, then return
            to your invitation.
          </p>
          <Link
            className={`${buttonVariants()} mt-4 inline-flex`}
            href={`/admin/sign-in?redirect_url=${encodeURIComponent(`/admin/invitations/accept?token=${encodeURIComponent(token)}`)}`}
          >
            Staff sign-in
          </Link>
        </div>
      ) : !token ? (
        <div className="rounded-xl border border-border bg-card p-5 text-sm">
          This page requires a complete invitation link. Ask the inviting staff
          administrator to share it again out of band.
        </div>
      ) : (
        <form
          action={acceptStaffInvitationAction}
          className="grid max-w-md gap-4 rounded-xl border border-border bg-card p-5"
        >
          <input name="returnTo" type="hidden" value="/admin" />
          <input name="token" type="hidden" value={token} />
          <label>
            <input name="adult" type="checkbox" value="yes" required /> I am at
            least 18 years old.
          </label>
          <p className="text-sm">
            Signed in as internal user {actor.userId}. Your verified primary
            email must match the invitation&apos;s intended recipient and you
            must satisfy the staff MFA requirement.
          </p>
          <button
            className="min-h-10 w-fit rounded-lg bg-brand-teal px-4 text-sm font-semibold text-white"
            type="submit"
          >
            Activate my staff access
          </button>
        </form>
      )}
    </AdminShell>
  );
}
