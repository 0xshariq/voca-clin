import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminEmpty,
  AdminNotice,
  AdminSection,
} from "@/features/admin/components/admin-ui";
import { manageReviewer } from "@/server/actions/admin/reviewer-qualifications";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import {
  qualificationStatus,
  reviewerDomains,
} from "@/server/modules/governance";
import { ReviewerQualificationMongoRepository } from "@/server/modules/governance/infrastructure/persistence/mongodb/reviewer-qualification-mongo-repository";
export const metadata = { title: "Reviewer qualifications | VocaClin" };
export default async function ReviewerPage(
  props: PageProps<"/admin/content/reviewers">,
) {
  const manager = await evaluateCurrentStaffAccess(
    "reviewer_qualifications.manage",
    { sensitive: true },
  );
  const canManage = manager.outcome.status === "authorized";
  const context = canManage
    ? manager
    : await evaluateCurrentStaffAccess("content.governance");
  if (context.outcome.status !== "authorized")
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/content/reviewers"
      />
    );
  const visible =
    context.staff &&
    (canManage ||
      context.staff.roles.includes("content_academic_administrator"));
  const runtime = await getPlatformOperationsRuntime();
  const rows = visible
    ? await new ReviewerQualificationMongoRepository(runtime.database).list(
        canManage ? undefined : context.staff?.id,
      )
    : [];
  const staff = canManage
    ? (await runtime.staff.listStaff()).filter(
        (s) =>
          s.status === "active" &&
          s.roles.includes("content_academic_administrator") &&
          s.id !== context.staff?.id,
      )
    : [];
  return (
    <AdminShell
      activeLabel="Content"
      activePath="/admin/content"
      capabilities={context.permissions.map((p) => p.code)}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        title="Reviewer qualifications"
        description="Use company-confirmed evidence. Academic and content-rights qualifications require separate records."
      />
      <AdminFeedback searchParams={await props.searchParams} />
      {!visible && (
        <AdminNotice tone="critical">
          Reviewer records require a designation or your own academic staff
          profile.
        </AdminNotice>
      )}
      {canManage && (
        <AdminSection title="New pending qualification">
          <form action={manageReviewer} className="grid gap-3">
            <input type="hidden" name="operation" value="create" />
            <Label htmlFor="staffId">Reviewer</Label>
            <select
              id="staffId"
              name="staffId"
              required
              className="rounded-lg border p-2"
            >
              <option value="">Select staff member</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.userId}
                </option>
              ))}
            </select>
            <fieldset className="grid gap-2">
              <legend className="font-medium">Approved domains</legend>
              {reviewerDomains.map((d) => (
                <label key={d} className="flex items-center gap-2">
                  <input type="checkbox" name="domains" value={d} />
                  {d.replaceAll("-", " ")}
                </label>
              ))}
            </fieldset>
            <Label htmlFor="expertise">Expertise</Label>
            <Input id="expertise" name="expertise" required maxLength={1000} />
            <Label htmlFor="qualifications">
              Education and professional qualifications
            </Label>
            <Input
              id="qualifications"
              name="qualifications"
              required
              maxLength={1000}
            />
            <Label htmlFor="registration">
              Registration or licence, required for medicine and nursing
            </Label>
            <Input id="registration" name="registration" maxLength={1000} />
            <Label htmlFor="expiresAt">Expiry in UTC, when applicable</Label>
            <Input id="expiresAt" type="datetime-local" name="expiresAt" />
            <Label htmlFor="evidence">Company evidence reference</Label>
            <Input id="evidence" name="evidence" required maxLength={1000} />
            <Label htmlFor="reason">Verification notes</Label>
            <Input id="reason" name="reason" required maxLength={1000} />
            <Button className="justify-self-start">
              Create pending record
            </Button>
          </form>
        </AdminSection>
      )}
      {visible && (
        <AdminSection title="Qualification history">
          {rows.length === 0 ? (
            <AdminEmpty>No qualification records.</AdminEmpty>
          ) : (
            <ul className="grid gap-3">
              {rows.map((row) => {
                const status = qualificationStatus(row, new Date());
                return (
                  <li
                    key={row.id}
                    className="grid gap-2 rounded-lg border p-4 text-sm break-words"
                  >
                    <h3 className="font-semibold">
                      {row.domains.join(", ")} · {status}
                    </h3>
                    <p>
                      {row.staffId} · {row.expertise}
                    </p>
                    <p>{row.qualifications}</p>
                    <p>
                      {row.expiresAt?.toISOString() ?? "No expiry recorded"}
                    </p>
                    {canManage && (
                      <details>
                        <summary>Verification history</summary>
                        <p>{row.evidence.join(", ")}</p>
                        {row.history.map((event) => (
                          <p key={event.at.toISOString()}>
                            {event.status} · {event.actorId} ·{" "}
                            {event.at.toISOString()} · {event.notes}
                          </p>
                        ))}
                      </details>
                    )}
                    {canManage &&
                      row.staffId !== context.staff?.id &&
                      ["pending", "verified", "suspended"].includes(status) && (
                        <form action={manageReviewer} className="grid gap-2">
                          <input type="hidden" name="id" value={row.id} />
                          <input
                            type="hidden"
                            name="revision"
                            value={row.revision}
                          />
                          <Label htmlFor={`proof-${row.id}`}>
                            Company decision reference
                          </Label>
                          <Input
                            id={`proof-${row.id}`}
                            name="evidence"
                            required
                            maxLength={1000}
                          />
                          <Label htmlFor={`reason-${row.id}`}>Reason</Label>
                          <Input
                            id={`reason-${row.id}`}
                            name="reason"
                            required
                            maxLength={1000}
                          />
                          <div className="flex flex-wrap gap-2">
                            {status === "verified" ? (
                              <Button name="operation" value="suspended">
                                Suspend now
                              </Button>
                            ) : (
                              <Button name="operation" value="verified">
                                {status === "pending"
                                  ? "Request verification"
                                  : "Request reinstatement"}
                              </Button>
                            )}
                            {status === "pending" && (
                              <Button
                                name="operation"
                                value="rejected"
                                variant="outline"
                              >
                                Reject
                              </Button>
                            )}
                            {status === "suspended" && (
                              <Button
                                name="operation"
                                value="revoked"
                                variant="outline"
                              >
                                Request revocation
                              </Button>
                            )}
                          </div>
                        </form>
                      )}
                  </li>
                );
              })}
            </ul>
          )}
        </AdminSection>
      )}
    </AdminShell>
  );
}
