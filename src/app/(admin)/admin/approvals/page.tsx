import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/vocaclin/badge";
import { Button } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminEmpty,
  AdminKeyValues,
  AdminSection,
  formatDateTime,
  labelize,
  statusTone,
} from "@/features/admin/components/admin-ui";
import { ProtectedView } from "@/features/admin/components/protected-view";
import { replaceAttempt } from "@/server/actions/admin/attempt-replacement";
import { changeCapacity } from "@/server/actions/admin/capacity";
import { requestDiscovery } from "@/server/actions/admin/discovery";
import { manageExamEligibility } from "@/server/actions/admin/exam-eligibility";
import {
  invokeEmergencyAccessAction,
  requestPrivilegedAccessAction,
  reviewEmergencyAccessAction,
} from "@/server/actions/admin/governance-actions";
import { managePilot } from "@/server/actions/admin/pilot";
import { pilotRequests } from "@/server/application/composition/pilot";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import {
  approvalActionPolicies,
  getApprovalRequestState,
  learnerDataCategoryPolicies,
} from "@/server/modules/platform-operations";

export const metadata: Metadata = {
  title: "Approval Center | Platform Operations | VocaClin",
  description:
    "Independent two-person approval requests, privileged learner-data access and emergency access review.",
};

export const instant = false;

export default async function ApprovalCenterPage(
  props: PageProps<"/admin/approvals">,
) {
  const searchParams = await props.searchParams;
  const context = await evaluateCurrentStaffAccess("approvals.read");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/approvals"
      />
    );
  }
  const actorUserId = context.outcome.actor.userId;
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const runtime = await getPlatformOperationsRuntime();
  const now = new Date();
  const [requests, grants, emergencyGrants] = await Promise.all([
    runtime.approvals.list(),
    runtime.privilegedAccess.listGrants(),
    runtime.privilegedAccess.listEmergencyGrants(),
  ]);

  return (
    <AdminShell
      activeLabel="Approval Center"
      activePath="/admin/approvals"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      {context.permissions.some(
        (p) => p.code === "examinations.governance",
      ) && (
        <AdminSection title="Replacement attempt">
          <form action={replaceAttempt} className="grid gap-3">
            <Input
              name="attempt"
              aria-label="Original attempt ID"
              placeholder="Original attempt ID"
              required
            />
            <Input
              name="evidence"
              aria-label="Resolved incident or overturned appeal ID"
              placeholder="Resolved incident or overturned appeal ID"
              required
            />
            <Input
              name="reason"
              aria-label="Reason for replacement"
              placeholder="Reason for replacement"
              required
              maxLength={500}
            />
            <Button type="submit">Request replacement attempt</Button>
          </form>
        </AdminSection>
      )}
      {context.permissions.some((p) => p.code === "settings.manage") && (
        <AdminSection title="Capacity changes">
          <form action={changeCapacity} className="grid gap-3">
            <select
              name="kind"
              aria-label="Scope"
              className="rounded border p-2"
            >
              <option value="pilot">Pilot</option>
              <option value="institution">Institution</option>
              <option value="personal">Personal</option>
            </select>
            <Input
              name="owner"
              aria-label="Owner ID"
              placeholder="Owner ID or india-pilot-1"
              required
            />
            <select
              name="resource"
              aria-label="Limit"
              className="rounded border p-2"
            >
              {[
                "maximumInstitutions",
                "maximumParticipants",
                "maximumSeats",
                "maximumLearners",
                "maximumStaff",
                "maximumInvitations",
                "cohorts",
                "cohortLearners",
                "goals",
                "banks",
                "questions",
                "examinations",
                "assignments",
                "attempts",
              ].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <Input
              name="maximum"
              type="number"
              min={1}
              aria-label="New limit"
              placeholder="New limit"
              required
            />
            <Input
              name="reason"
              aria-label="Reason"
              placeholder="Reason"
              maxLength={500}
              required
            />
            <Button type="submit">Request capacity change</Button>
          </form>
        </AdminSection>
      )}
      {context.permissions.some((p) => p.code === "pilot.request") && (
        <AdminSection title="Individual examination eligibility">
          <form action={manageExamEligibility} className="grid gap-3">
            <label htmlFor="eligibility-learner">
              Learner ID
              <Input id="eligibility-learner" name="learner" required />
            </label>
            <label htmlFor="eligibility-examId">
              Examination ID
              <Input id="eligibility-examId" name="examId" required />
            </label>
            <label htmlFor="eligibility-version">
              Exact version
              <Input id="eligibility-version" name="version" required />
            </label>
            <label htmlFor="eligibility-reason">
              Reason
              <Input
                id="eligibility-reason"
                name="reason"
                maxLength={500}
                required
              />
            </label>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" name="operation" value="issue">
                Request eligibility
              </Button>
              <Button type="submit" name="operation" value="revoke">
                Request revocation
              </Button>
            </div>
          </form>
        </AdminSection>
      )}
      {context.permissions.some((p) => p.code === "pilot.request") && (
        <AdminSection title="Pilot access requests">
          {(
            await (
              await pilotRequests()
            )
              .find({ status: "pending" })
              .limit(100)
              .toArray()
          ).map((item) => (
            <form
              className="grid gap-3 rounded border p-4"
              key={item._id}
              action={managePilot}
            >
              <p>
                {item._id} · Adult and India residence confirmed{" "}
                {item.confirmedAt.toISOString().slice(0, 10)}
              </p>
              <input type="hidden" name="userId" value={item._id} />
              <label htmlFor={item._id + "-reason"}>
                Invitation and eligibility evidence
                <Input
                  id={item._id + "-reason"}
                  name="reason"
                  required
                  maxLength={500}
                />
              </label>
              <Button>Request independent approval</Button>
            </form>
          ))}
        </AdminSection>
      )}
      <PageHeading
        description="Two-person control: an authorized requester and one separate, independently authorized approver. Requesting, deciding and executing are separate steps."
        title="Approval Center"
      />
      <AdminFeedback searchParams={searchParams} />

      <div className="grid gap-6">
        {has("content.governance") &&
        context.outcome.actor.userId &&
        (
          await runtime.staff.findByUserId(context.outcome.actor.userId)
        )?.roles.includes("content_academic_administrator") ? (
          <AdminSection
            title="Public discovery"
            description="Request independent review for one published version."
          >
            <form
              action={requestDiscovery}
              className="grid gap-3 sm:grid-cols-2"
            >
              <label>
                Audience
                <select
                  name="audience"
                  className="block w-full rounded border p-2"
                >
                  <option value="public">Public</option>
                  <option value="learner">Signed-in learners</option>
                </select>
              </label>
              <label>
                Resource type
                <select className="block w-full rounded border p-2" name="kind">
                  <option value="curriculum">Curriculum</option>
                  <option value="learning">Activity</option>
                  <option value="examinations">Examination</option>
                </select>
              </label>
              <label htmlFor="discovery-resourceId">
                Resource ID
                <Input id="discovery-resourceId" name="resourceId" required />
              </label>
              <label htmlFor="discovery-version">
                Version
                <Input id="discovery-version" name="version" required />
              </label>
              <label htmlFor="discovery-reason">
                Reason
                <Input id="discovery-reason" name="reason" required />
              </label>
              <Button name="action" value="authorize" type="submit">
                Request authorization
              </Button>
              <Button name="action" value="revoke" type="submit">
                Request revocation
              </Button>
            </form>
          </AdminSection>
        ) : null}
        <AdminSection
          description="Requests keep their 72-hour validity. Expired requests cannot be approved, executed or silently renewed."
          title="Approval requests"
        >
          {requests.length === 0 ? (
            <AdminEmpty>No approval requests are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-3">
              {requests.map((request) => {
                const state = getApprovalRequestState(request, now);
                return (
                  <li
                    className="rounded-lg border border-border px-3 py-3"
                    key={request.id}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <Link
                        className="font-semibold text-brand-teal hover:underline"
                        href={`/admin/approvals/${request.id}`}
                      >
                        {request.summary}
                      </Link>
                      <Badge tone={statusTone(state)}>{labelize(state)}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {approvalActionPolicies[request.actionType].label} ·
                      Requested {formatDateTime(request.createdAt)} · Expires{" "}
                      {formatDateTime(request.expiresAt)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </AdminSection>

        {has("privileged_access.request") ? (
          <AdminSection
            description="Category A–E data is view-only, time-bound and limited to the named recipient. Category F is unavailable in Release 1."
            title="Privileged learner-data access request"
          >
            <form action={requestPrivilegedAccessAction} className="grid gap-4">
              <input name="returnTo" type="hidden" value="/admin/approvals" />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Recipient staff user ID
                  <input
                    className="h-10 rounded-lg border border-input bg-background px-3"
                    name="recipientUserId"
                    required
                  />
                </label>
                <ProtectedTargetFields />
                <label className="grid gap-1 text-sm">
                  Data category
                  <select
                    className="h-10 rounded-lg border border-input bg-background px-3"
                    name="category"
                  >
                    {Object.values(learnerDataCategoryPolicies)
                      .filter((policy) => policy.category !== "A")
                      .map((policy) => (
                        <option
                          disabled={policy.unavailableInRelease1}
                          key={policy.category}
                          value={policy.category}
                        >
                          {policy.category} — {policy.classification}
                          {policy.unavailableInRelease1 ? " (unavailable)" : ""}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Case ID (required for C–E)
                  <input
                    className="h-10 rounded-lg border border-input bg-background px-3"
                    name="caseId"
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Duration (hours, shortest required)
                  <input
                    className="h-10 rounded-lg border border-input bg-background px-3"
                    defaultValue="1"
                    min="1"
                    name="durationHours"
                    required
                    type="number"
                  />
                </label>
              </div>
              <label className="grid gap-1 text-sm">
                Reason
                <textarea
                  className="rounded-lg border border-input bg-background px-3 py-2"
                  name="reason"
                  required
                  rows={2}
                />
              </label>
              <button
                className="min-h-10 w-fit rounded-lg bg-brand-teal px-4 text-sm font-semibold text-white"
                type="submit"
              >
                Submit for independent approval
              </button>
            </form>
          </AdminSection>
        ) : null}

        <div className="grid gap-6 md:grid-cols-2">
          <AdminSection
            description="Active and historical time-bound grants. Access is revalidated on every protected request."
            title="Privileged access grants"
          >
            {grants.length === 0 ? (
              <AdminEmpty>No privileged access grants are recorded.</AdminEmpty>
            ) : (
              <ul className="grid gap-3">
                {grants.map((grant) => (
                  <li
                    className="rounded-lg border border-border px-3 py-2"
                    key={grant.id}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        className="font-semibold text-brand-teal hover:underline"
                        href={`/admin/approvals/${grant.approvalRequestId}`}
                      >
                        Category {grant.category} · view only
                      </Link>
                      <Badge tone={statusTone(grant.status)}>
                        {grant.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Recipient {grant.recipientUserId} · expires{" "}
                      {formatDateTime(grant.expiresAt)}
                    </p>
                    {grant.recipientUserId === actorUserId &&
                      grant.status === "active" && (
                        <ProtectedView grantId={grant.id} />
                      )}
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>

          <AdminSection
            description="Exceptional access limited to 4 hours with an independent retrospective review due within 24 hours."
            title="Emergency access"
          >
            {emergencyGrants.length === 0 ? (
              <AdminEmpty>
                No emergency access invocations are recorded.
              </AdminEmpty>
            ) : (
              <ul className="grid gap-3">
                {emergencyGrants.map((grant) => (
                  <li
                    className="rounded-lg border border-border px-3 py-2"
                    key={grant.id}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        Category {grant.category} for {grant.recipientUserId}
                      </span>
                      <Badge tone={statusTone(grant.status)}>
                        {grant.status}
                      </Badge>
                    </div>
                    <div className="mt-2">
                      <AdminKeyValues
                        entries={[
                          ["Invoker", grant.invokerUserId],
                          ["Expires", formatDateTime(grant.expiresAt)],
                          [
                            "Retrospective review",
                            `${labelize(grant.retrospectiveReview.status)}${
                              grant.retrospectiveReview.decision
                                ? ` — ${grant.retrospectiveReview.decision}`
                                : ""
                            }`,
                          ],
                          [
                            "Review due",
                            formatDateTime(grant.retrospectiveReview.dueAt),
                          ],
                        ]}
                      />
                    </div>
                    {grant.recipientUserId === actorUserId &&
                      grant.status === "active" && (
                        <ProtectedView grantId={grant.id} emergency />
                      )}
                    {grant.retrospectiveReview.status === "pending" &&
                    has("emergency_access.review") ? (
                      <form
                        action={reviewEmergencyAccessAction}
                        className="mt-3 grid gap-2"
                      >
                        <input
                          name="returnTo"
                          type="hidden"
                          value="/admin/approvals"
                        />
                        <input name="grantId" type="hidden" value={grant.id} />
                        <select
                          aria-label="Retrospective review outcome"
                          className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                          name="decision"
                        >
                          <option value="upheld">Upheld</option>
                          <option value="modified">Modified</option>
                          <option value="overturned">Overturned</option>
                        </select>
                        <textarea
                          aria-label="Review notes"
                          className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
                          name="notes"
                          placeholder="Documented review notes"
                          required
                          rows={2}
                        />
                        <button
                          className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                          type="submit"
                        >
                          Record retrospective review
                        </button>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {has("emergency_access.invoke") ? (
              <details className="mt-4 rounded-lg border border-border p-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  Invoke emergency access for another staff member
                </summary>
                <form
                  action={invokeEmergencyAccessAction}
                  className="mt-3 grid gap-3"
                >
                  <input
                    name="returnTo"
                    type="hidden"
                    value="/admin/approvals"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 text-sm">
                      Recipient user ID (not yourself)
                      <input
                        className="h-9 rounded-lg border border-input bg-background px-3"
                        name="recipientUserId"
                        required
                      />
                    </label>
                    <ProtectedTargetFields />
                    <label className="grid gap-1 text-sm">
                      Category (F prohibited)
                      <select
                        className="h-9 rounded-lg border border-input bg-background px-3"
                        name="category"
                      >
                        {["B", "C", "D", "E"].map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 text-sm">
                      Case ID (required for C–E)
                      <input
                        className="h-9 rounded-lg border border-input bg-background px-3"
                        name="caseId"
                      />
                    </label>
                    <label className="grid gap-1 text-sm">
                      Duration (minutes, max 240)
                      <input
                        className="h-9 rounded-lg border border-input bg-background px-3"
                        defaultValue="60"
                        max="240"
                        min="1"
                        name="durationMinutes"
                        type="number"
                      />
                    </label>
                  </div>
                  <label className="grid gap-1 text-sm">
                    Minimum necessary scope
                    <input
                      className="h-9 rounded-lg border border-input bg-background px-3"
                      name="scope"
                      required
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Mandatory reason
                    <textarea
                      className="rounded-lg border border-input bg-background px-3 py-2"
                      name="reason"
                      required
                      rows={2}
                    />
                  </label>
                  <button
                    className="min-h-9 w-fit rounded-lg bg-coral px-3 text-sm font-semibold text-white"
                    type="submit"
                  >
                    Invoke emergency access
                  </button>
                </form>
              </details>
            ) : null}
          </AdminSection>
        </div>
      </div>
    </AdminShell>
  );
}

function ProtectedTargetFields() {
  return (
    <>
      <label className="grid gap-1 text-sm">
        Target learner ID
        <input className="rounded border p-2" name="learnerUserId" required />
      </label>
      <label className="grid gap-1 text-sm">
        Institution ID (if applicable)
        <input className="rounded border p-2" name="organizationId" />
      </label>
      <label className="grid gap-1 text-sm">
        Exact resource ID
        <input className="rounded border p-2" name="resourceId" required />
      </label>
    </>
  );
}
