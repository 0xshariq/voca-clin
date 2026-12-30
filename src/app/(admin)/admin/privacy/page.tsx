import { Input } from "@/components/ui/input";
import { Button } from "@/components/vocaclin/button";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { processPrivacyAction } from "@/server/actions/privacy";
import { privacyRequests } from "@/server/application/composition/privacy";
import { retentionCategories } from "@/server/application/composition/profile-retention";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export default async function AdminPrivacy({
  searchParams,
}: PageProps<"/admin/privacy">) {
  const manager = await evaluateCurrentStaffAccess("privacy.process", {
    sensitive: true,
  });
  const context =
    manager.outcome.status === "authorized"
      ? manager
      : await evaluateCurrentStaffAccess("privacy.triage", { sensitive: true });
  if (context.outcome.status !== "authorized")
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/privacy"
      />
    );
  const actor = context.outcome.actor;
  const process = manager.outcome.status === "authorized";
  const query = await searchParams;
  const learner = typeof query.learner === "string" ? query.learner : null;
  const records = await (await privacyRequests())
    .find({
      userId: { $ne: actor.userId, ...(learner ? { $eq: learner } : {}) },
      ...(process ? {} : { assignedTo: actor.userId }),
    })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  return (
    <AdminShell
      activeLabel="Privacy requests"
      activePath="/admin/privacy"
      capabilities={context.permissions.map((item) => item.code)}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <h1 className="text-2xl font-semibold">Privacy requests</h1>
      <AdminFeedback searchParams={await searchParams} />
      {!records.length && <p>No requests available.</p>}
      {records.map((item) => (
        <article key={item._id} className="space-y-3 rounded border p-4">
          <h2 className="font-semibold">
            {item.kind} · {item.status} ·{" "}
            {item.createdAt.toISOString().slice(0, 10)}
          </h2>
          <p>{item.details}</p>
          <p>{item.response}</p>
          {process && item.erasureCategory && (
            <p>
              {item.erasureCategory} ·{" "}
              {item.verifiedAt
                ? "Independently verified"
                : "Awaiting independent verification"}
            </p>
          )}
          {process &&
            item.erasureCategory &&
            !item.verifiedAt &&
            item.erasedBy !== actor.userId && (
              <form action={processPrivacyAction} className="grid gap-2">
                <input type="hidden" name="id" value={item._id} />
                <input type="hidden" name="revision" value={item.revision} />
                <Input
                  name="reason"
                  aria-label="Verification evidence"
                  maxLength={500}
                  required
                />
                <Button type="submit" name="operation" value="verifyErasure">
                  Verify erasure
                </Button>
              </form>
            )}
          {process && (
            <p>
              Requester {item.userId} · Assigned to{" "}
              {item.assignedTo || "Nobody"}
            </p>
          )}
          {(!["delivered", "declined"].includes(item.status) ||
            (process &&
              item.status === "delivered" &&
              ["Access", "Export"].includes(item.kind))) &&
            (process || item.status === "submitted") && (
              <form action={processPrivacyAction} className="grid gap-3">
                <input type="hidden" name="id" value={item._id} />
                <input type="hidden" name="revision" value={item.revision} />
                <label htmlFor={item._id + "-reason"}>
                  Reason {process && "or response to requester"}
                  <Input
                    id={item._id + "-reason"}
                    name="reason"
                    required
                    maxLength={500}
                  />
                </label>
                {process && (
                  <label htmlFor={item._id + "-assignedTo"}>
                    Support specialist user ID
                    <Input id={item._id + "-assignedTo"} name="assignedTo" />
                  </label>
                )}
                <div className="flex flex-wrap gap-2">
                  {process ? (
                    <>
                      <Button type="submit" name="operation" value="assign">
                        Assign
                      </Button>
                      <Button type="submit" name="operation" value="review">
                        Record review
                      </Button>
                      <Button type="submit" name="operation" value="decline">
                        Decline
                      </Button>
                      {item.kind === "Account closure" &&
                        item.status === "reviewed" && (
                          <>
                            <Button
                              type="submit"
                              name="operation"
                              value="requestClosure"
                            >
                              Request independent closure approval
                            </Button>
                            {item.approvalId && (
                              <Button
                                type="submit"
                                name="operation"
                                value="close"
                              >
                                Execute approved closure
                              </Button>
                            )}
                          </>
                        )}
                      {item.kind === "Erasure" &&
                        item.status === "reviewed" && (
                          <div className="grid gap-2">
                            <label htmlFor={item._id + "-legal"}>
                              Legal review reference for learner profile
                              <Input
                                id={item._id + "-legal"}
                                name="legalReference"
                                maxLength={200}
                              />
                            </label>
                            <label>
                              Data category
                              <select
                                className="block rounded border p-2"
                                name="category"
                              >
                                {retentionCategories.map((c) => (
                                  <option key={c}>{c}</option>
                                ))}
                              </select>
                            </label>
                            <Button
                              type="submit"
                              name="operation"
                              value="requestHold"
                            >
                              Request profile hold
                            </Button>
                            <Button
                              type="submit"
                              name="operation"
                              value="requestRelease"
                            >
                              Request hold release
                            </Button>
                            <Button
                              type="submit"
                              name="operation"
                              value="requestErasure"
                            >
                              Request category erasure after closure
                            </Button>
                            {item.approvalId && (
                              <Button
                                type="submit"
                                name="operation"
                                value="applyRetention"
                              >
                                Apply approved profile decision
                              </Button>
                            )}
                          </div>
                        )}
                      {item.status === "reviewed" &&
                        item.kind === "Correction" && (
                          <>
                            <Input
                              name="displayName"
                              aria-label="Corrected display name"
                              maxLength={100}
                            />
                            <Button
                              type="submit"
                              name="operation"
                              value="correct"
                            >
                              Apply correction
                            </Button>
                          </>
                        )}
                      {item.status === "reviewed" &&
                        item.kind === "Consent withdrawal" && (
                          <Button
                            type="submit"
                            name="operation"
                            value="withdraw"
                          >
                            Withdraw selected consent
                          </Button>
                        )}
                      {item.status === "reviewed" &&
                        item.kind === "Grievance" && (
                          <Button
                            type="submit"
                            name="operation"
                            value="resolve"
                          >
                            Resolve with recorded response
                          </Button>
                        )}
                      {["Access", "Export"].includes(item.kind) && (
                        <Button type="submit" name="operation" value="prepare">
                          Authorize profile download
                        </Button>
                      )}
                    </>
                  ) : (
                    <Button type="submit" name="operation" value="triage">
                      Record triage
                    </Button>
                  )}
                </div>
              </form>
            )}
        </article>
      ))}
    </AdminShell>
  );
}
