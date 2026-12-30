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
  formatDate,
  formatDateTime,
  statusTone,
} from "@/features/admin/components/admin-ui";
import {
  addAccessReviewCorrectiveActionAction,
  completeAccessReviewAction,
  openAccessReviewAction,
  recordAccessReviewFindingsAction,
} from "@/server/actions/admin/staff-actions";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import {
  accessReviewIsOverdue,
  accessReviewQuarters,
  staffPermissionDefinitions,
} from "@/server/modules/platform-operations";

export const metadata: Metadata = {
  title: "Staff governance | Platform Operations | VocaClin",
  description: "Staff access reviews, roles, grants and restrictions.",
};

export const instant = false;

export default async function AdminStaffGovernancePage(
  props: PageProps<"/admin/settings/staff">,
) {
  const searchParams = await props.searchParams;
  const context = await evaluateCurrentStaffAccess("staff.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/settings/staff"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const runtime = await getPlatformOperationsRuntime();
  const [reviews, staff, grants, restrictions] = await Promise.all([
    runtime.staff.listAccessReviews(),
    runtime.staff.listStaff(),
    runtime.staff.listAllGrants(),
    runtime.staff.listAllRestrictions(),
  ]);
  const now = new Date();
  const year = now.getUTCFullYear();
  const canReview = has("access_review.manage");

  return (
    <AdminShell
      activeLabel="Staff & Settings"
      activePath="/admin/settings"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <p className="mb-3 text-sm">
        <Link
          className="text-brand-teal hover:underline"
          href="/admin/settings"
        >
          ← Back to Staff &amp; Settings
        </Link>
      </p>
      {has("reviewer_qualifications.manage") && (
        <Link
          href="/admin/content/reviewers"
          className="text-brand-teal hover:underline"
        >
          Reviewer qualifications
        </Link>
      )}
      <PageHeading
        description="On-demand access reviews of active roles, grants, restrictions and expiration dates. Overdue reviews never automatically revoke valid access; explicit restrictions, revocations and grant expiry apply immediately at evaluation."
        title="Staff governance and access reviews"
      />
      <AdminFeedback searchParams={searchParams} />

      <div className="grid gap-6">
        <AdminSection
          description="Quarterly access-review responsibility is recorded as review periods. Automated quarterly task creation awaits the approved scheduling infrastructure."
          title="Access reviews"
        >
          {reviews.length === 0 ? (
            <AdminEmpty>No access reviews are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-3">
              {reviews.map((review) => (
                <li
                  className="rounded-lg border border-border px-3 py-3"
                  key={review.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {review.title} — {review.periodQuarter}{" "}
                      {review.periodYear}
                    </span>
                    <div className="flex gap-2">
                      {accessReviewIsOverdue(review, now) ? (
                        <AdminBadge tone="warning">Overdue review</AdminBadge>
                      ) : null}
                      <AdminBadge tone={statusTone(review.status)}>
                        {review.status}
                      </AdminBadge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Opened {formatDateTime(review.openedAt)} by{" "}
                    {review.openedByUserId} · due {formatDate(review.dueAt)} ·{" "}
                    {review.reviewedStaffUserIds.length} staff member(s) in
                    scope
                  </p>
                  {review.findings ? (
                    <p className="mt-2 text-sm">Findings: {review.findings}</p>
                  ) : null}
                  {review.correctiveActions.length > 0 ? (
                    <ul className="mt-2 grid gap-1">
                      {review.correctiveActions.map((action) => (
                        <li className="text-sm" key={action.id}>
                          Corrective action: {action.description} (
                          {action.status})
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {canReview && review.status === "open" ? (
                    <div className="mt-3 grid gap-2">
                      <form
                        action={recordAccessReviewFindingsAction}
                        className="flex flex-wrap items-end gap-2"
                      >
                        <input
                          name="returnTo"
                          type="hidden"
                          value="/admin/settings/staff"
                        />
                        <input
                          name="reviewId"
                          type="hidden"
                          value={review.id}
                        />
                        <label className="grid min-w-64 flex-1 gap-1 text-sm">
                          Review findings
                          <input
                            className="h-9 rounded-lg border border-input bg-background px-3"
                            name="findings"
                            required
                          />
                        </label>
                        <button
                          className="min-h-9 rounded-lg border border-border px-3 text-sm font-semibold"
                          type="submit"
                        >
                          Record findings
                        </button>
                      </form>
                      <form
                        action={addAccessReviewCorrectiveActionAction}
                        className="flex flex-wrap items-end gap-2"
                      >
                        <input
                          name="returnTo"
                          type="hidden"
                          value="/admin/settings/staff"
                        />
                        <input
                          name="reviewId"
                          type="hidden"
                          value={review.id}
                        />
                        <label className="grid min-w-64 flex-1 gap-1 text-sm">
                          Corrective action
                          <input
                            className="h-9 rounded-lg border border-input bg-background px-3"
                            name="description"
                            required
                          />
                        </label>
                        <button
                          className="min-h-9 rounded-lg border border-border px-3 text-sm font-semibold"
                          type="submit"
                        >
                          Add corrective action
                        </button>
                      </form>
                      <form action={completeAccessReviewAction}>
                        <input
                          name="returnTo"
                          type="hidden"
                          value="/admin/settings/staff"
                        />
                        <input
                          name="reviewId"
                          type="hidden"
                          value={review.id}
                        />
                        <button
                          className="min-h-9 rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                          type="submit"
                        >
                          Complete review
                        </button>
                      </form>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {canReview ? (
            <form action={openAccessReviewAction} className="mt-4 grid gap-3">
              <input
                name="returnTo"
                type="hidden"
                value="/admin/settings/staff"
              />
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="grid gap-1 text-sm">
                  Review title
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="title"
                    required
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Quarter
                  <select
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="periodQuarter"
                  >
                    {accessReviewQuarters.map((quarter) => (
                      <option key={quarter} value={quarter}>
                        {quarter}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Year
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    defaultValue={year}
                    name="periodYear"
                    type="number"
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Review due (UTC, optional)
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="dueAt"
                    type="datetime-local"
                  />
                </label>
              </div>
              <button
                className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                type="submit"
              >
                Open access review
              </button>
            </form>
          ) : null}
        </AdminSection>

        <AdminSection
          description="Active grants and restrictions across the staff roster. Individual grants expire. Reviewer designation requires independent approval and an eligible role."
          title="Grants and restrictions overview"
        >
          {grants.length === 0 && restrictions.length === 0 ? (
            <AdminEmpty>
              No individual grants or restrictions are recorded.
            </AdminEmpty>
          ) : (
            <div className="grid gap-4">
              {grants.map((grant) => (
                <p className="text-sm" key={grant.id}>
                  <Link
                    className="font-semibold text-brand-teal hover:underline"
                    href={`/admin/users/${grant.userId}`}
                  >
                    {grant.userId}
                  </Link>{" "}
                  · grant {grant.code} ({grant.capability}) · expires{" "}
                  {formatDateTime(grant.expiresAt)}
                  {grant.revokedAt
                    ? ` · revoked ${formatDateTime(grant.revokedAt)}`
                    : ""}
                </p>
              ))}
              {restrictions.map((restriction) => (
                <p className="text-sm" key={restriction.id}>
                  <Link
                    className="font-semibold text-brand-teal hover:underline"
                    href={`/admin/users/${restriction.userId}`}
                  >
                    {restriction.userId}
                  </Link>{" "}
                  · restriction {restriction.code} ({restriction.capability})
                  {restriction.liftedAt
                    ? ` · lifted ${formatDateTime(restriction.liftedAt)}`
                    : " · active"}
                </p>
              ))}
            </div>
          )}
        </AdminSection>

        <AdminSection
          description={`${staff.length} staff record(s). ${staffPermissionDefinitions.length} explicit capabilities in the approved matrix.`}
          title="Staff roster"
        >
          <p className="text-sm">
            <Link
              className="font-semibold text-brand-teal hover:underline"
              href="/admin/users"
            >
              Manage staff accounts, roles and invitations →
            </Link>
          </p>
        </AdminSection>
      </div>
    </AdminShell>
  );
}
