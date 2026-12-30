import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/vocaclin/button";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminKeyValues,
  AdminSection,
  formatDateTime,
  labelize,
  statusTone,
} from "@/features/admin/components/admin-ui";
import { requestRestoration } from "@/server/actions/admin/appeal-restoration";
import { replaceAttempt } from "@/server/actions/admin/attempt-replacement";
import { changeCapacity } from "@/server/actions/admin/capacity";
import { executeCompetency } from "@/server/actions/admin/competencies";
import { executeRelease } from "@/server/actions/admin/content-release";
import { executeCredentialApprovalAction } from "@/server/actions/admin/credentials-admin-actions";
import { executeDiscovery } from "@/server/actions/admin/discovery";
import { manageExamEligibility } from "@/server/actions/admin/exam-eligibility";
import {
  decideApprovalRequestAction,
  executePrivilegedAccessGrantAction,
} from "@/server/actions/admin/governance-actions";
import { reviewInstitution } from "@/server/actions/admin/institution-applications";
import { changeLearnerStatus } from "@/server/actions/admin/learner-account";
import {
  activateProcedureAction,
  applySettingChangeAction,
} from "@/server/actions/admin/operations-actions";
import { managePilot } from "@/server/actions/admin/pilot";
import { executeReferenceChange } from "@/server/actions/admin/reference-data";
import { executeReviewerDecision } from "@/server/actions/admin/reviewer-qualifications";
import { manageSponsorship } from "@/server/actions/admin/sponsorship";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import {
  approvalActionPolicies,
  getApprovalRequestState,
} from "@/server/modules/platform-operations";

export const metadata: Metadata = {
  title: "Approval request | Platform Operations | VocaClin",
};

export const instant = false;

export default async function ApprovalRequestPage(
  props: PageProps<"/admin/approvals/[requestId]">,
) {
  const [{ requestId }, searchParams, context] = await Promise.all([
    props.params,
    props.searchParams,
    evaluateCurrentStaffAccess("approvals.read"),
  ]);
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath={`/admin/approvals/${requestId}`}
      />
    );
  }
  const actor = context.outcome.actor;
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const actorUserId = actor.userId;
  const runtime = await getPlatformOperationsRuntime();
  const request = await runtime.approvals.findById(requestId);
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="Approval Center"
      activePath="/admin/approvals"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <p className="mb-3 text-sm">
        <Link
          className="text-brand-teal hover:underline"
          href="/admin/approvals"
        >
          ← Back to Approval Center
        </Link>
      </p>
      {children}
    </AdminShell>
  );

  if (!request) {
    return shell(
      <PageHeading
        description="The approval request was not found."
        title="Approval request not found"
      />,
    );
  }

  const now = new Date();
  const state = getApprovalRequestState(request, now);
  const policy = approvalActionPolicies[request.actionType];
  const returnTo = `/admin/approvals/${request.id}`;
  const payload = request.payload as Record<string, unknown>;

  return shell(
    <>
      <PageHeading description={policy.label} title={request.summary} />
      <AdminFeedback searchParams={searchParams} />

      <div className="grid gap-6">
        <AdminSection
          action={
            <AdminBadge tone={statusTone(state)}>{labelize(state)}</AdminBadge>
          }
          title="Request"
        >
          <AdminKeyValues
            entries={[
              ["Reason", request.reason],
              ["Requester", request.requesterUserId],
              ["Target", `${request.targetType}:${request.targetId}`],
              ["Target version", request.targetVersion ?? "Not versioned"],
              ["Scope", request.scope],
              ["Conflicted individuals", request.conflictedUserIds.join(", ")],
              ["Created", formatDateTime(request.createdAt)],
              ["Decision expires", formatDateTime(request.expiresAt)],
              [
                "Decided",
                request.decidedAt
                  ? `${formatDateTime(request.decidedAt)} by ${request.decidedByUserId}`
                  : "Not decided",
              ],
              ["Decision note", request.decisionNote ?? "Not recorded"],
              [
                "Execution authorization expires",
                request.executionExpiresAt
                  ? formatDateTime(request.executionExpiresAt)
                  : "Not approved",
              ],
              [
                "Executed",
                request.executedAt
                  ? `${formatDateTime(request.executedAt)} by ${request.executedByUserId}`
                  : "Not executed",
              ],
            ]}
          />
          {request.actionType === "content_rights_activation" && (
            <dl className="grid gap-2 text-sm">
              {Object.entries(
                (payload.licence ?? {}) as Record<string, unknown>,
              ).map(([key, value]) => (
                <div className="break-words" key={key}>
                  <dt className="font-semibold">{key}</dt>
                  <dd>{String(value ?? "No expiry")}</dd>
                </div>
              ))}
            </dl>
          )}
          {request.actionType === "competency_change" && (
            <dl className="grid gap-2 text-sm">
              {Object.entries(payload).map(([key, val]) => (
                <div className="break-words" key={key}>
                  <dt className="font-semibold">{key}</dt>
                  <dd>{String(val)}</dd>
                </div>
              ))}
            </dl>
          )}
          {request.actionType === "reviewer_qualification_change" && (
            <p className="text-sm break-words">
              Company evidence {String(payload.evidence)} ·{" "}
              {String(payload.domains)}
            </p>
          )}
          {request.actionType === "reference_data_change" && (
            <p className="mt-3 break-words text-sm">
              Reviewer qualification {String(payload.reviewReference)} ·{" "}
              {String(payload.domain)}
            </p>
          )}
          <p className="mt-3 break-all text-xs text-muted-foreground">
            Action payload fingerprint: {request.payloadFingerprint}
          </p>
        </AdminSection>

        {state === "pending" ? (
          <AdminSection
            description="A requester cannot approve their own request. Approvers cannot be conflicted individuals, and must hold the specific approving capability."
            title="Independent decision"
          >
            <form action={decideApprovalRequestAction} className="grid gap-3">
              <input name="returnTo" type="hidden" value={returnTo} />
              <input name="requestId" type="hidden" value={request.id} />
              <label className="grid gap-1 text-sm">
                Decision note (optional)
                <textarea
                  className="rounded-lg border border-input bg-background px-3 py-2"
                  name="note"
                  rows={2}
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  className="min-h-10 rounded-lg bg-brand-teal px-4 text-sm font-semibold text-white"
                  name="decision"
                  type="submit"
                  value="approved"
                >
                  Approve
                </button>
                <button
                  className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold"
                  name="decision"
                  type="submit"
                  value="rejected"
                >
                  Reject
                </button>
              </div>
            </form>
          </AdminSection>
        ) : null}

        {state === "approved" &&
          [
            "content_publication",
            "content_rights_activation",
            "content_unpublication_or_retirement",
          ].includes(request.actionType) &&
          ["learning", "curriculum", "examinations"].includes(
            request.targetType,
          ) &&
          actorUserId === request.requesterUserId &&
          context.staff?.roles.includes("content_academic_administrator") && (
            <form action={executeRelease}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                type="submit"
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
              >
                Apply approved content change
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "competency_change" &&
          actorUserId === request.requesterUserId &&
          context.staff?.roles.includes("content_academic_administrator") && (
            <form action={executeCompetency}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                type="submit"
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
              >
                Apply competency change
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "institution_sponsorship" &&
          actorUserId === request.requesterUserId &&
          has("pilot.request") && (
            <form action={manageSponsorship}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                type="submit"
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
              >
                Issue sponsored grants
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "attempt_replacement" &&
          actorUserId === request.requesterUserId &&
          has("examinations.governance") && (
            <form action={replaceAttempt}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                type="submit"
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
              >
                Authorize replacement attempt
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "appeal_restoration" &&
          actorUserId === request.requesterUserId &&
          has("trust_safety.investigate") && (
            <form action={requestRestoration}>
              <input name="requestId" type="hidden" value={request.id} />
              <button
                className="rounded bg-brand-teal px-4 py-2 text-white"
                type="submit"
              >
                Apply approved restoration
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "account_status" &&
          actorUserId === request.requesterUserId &&
          has("users.manage") && (
            <form action={changeLearnerStatus}>
              <input name="requestId" type="hidden" value={request.id} />
              <button
                className="rounded bg-brand-teal px-4 py-2 text-white"
                type="submit"
              >
                Apply approved account status
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "capacity_change" &&
          actorUserId === request.requesterUserId &&
          has("settings.manage") && (
            <form action={changeCapacity}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                type="submit"
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
              >
                Apply approved capacity change
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "exam_eligibility" &&
          actorUserId === request.requesterUserId &&
          has("pilot.request") && (
            <form action={manageExamEligibility}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                type="submit"
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
              >
                Apply approved eligibility change
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "pilot_access" &&
          actorUserId === request.requesterUserId &&
          has("pilot.request") && (
            <form action={managePilot}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                type="submit"
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
              >
                Issue pilot access
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "institution_activation" &&
          actorUserId === request.requesterUserId &&
          has("organizations.manage") && (
            <form action={reviewInstitution}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
                type="submit"
                name="operation"
                value="execute"
              >
                Activate pilot institution
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "reviewer_qualification_change" &&
          actorUserId === request.requesterUserId &&
          has("reviewer_qualifications.manage") && (
            <form action={executeReviewerDecision}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                type="submit"
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
              >
                Apply qualification decision
              </button>
            </form>
          )}
        {state === "approved" &&
          request.actionType === "reference_data_change" &&
          actorUserId === request.requesterUserId &&
          context.staff?.roles.includes("content_academic_administrator") && (
            <form action={executeReferenceChange}>
              <input type="hidden" name="requestId" value={request.id} />
              <button
                type="submit"
                className="rounded-lg bg-brand-teal px-4 py-2 text-white"
              >
                Apply reference change
              </button>
            </form>
          )}
        {state === "approved" &&
        request.actionType === "discovery_authorization" &&
        actorUserId === request.requesterUserId ? (
          <form action={executeDiscovery}>
            <input type="hidden" name="requestId" value={request.id} />
            <Button type="submit">Apply approved discovery change</Button>
          </form>
        ) : null}
        {state === "approved" ? (
          <AdminSection
            description="Approval alone never executes the operation. Execution validates the exact approved action, target, version, scope and current permissions, and prevents replay."
            title="Execute approved action"
          >
            {request.actionType === "privileged_learner_data_access" &&
            has("privileged_access.request") ? (
              <form action={executePrivilegedAccessGrantAction}>
                <input name="returnTo" type="hidden" value={returnTo} />
                <input
                  name="approvalRequestId"
                  type="hidden"
                  value={request.id}
                />
                <button
                  className="min-h-10 rounded-lg bg-brand-teal px-4 text-sm font-semibold text-white"
                  type="submit"
                >
                  Create time-bound grant for the named recipient
                </button>
              </form>
            ) : null}

            {(request.actionType === "credential_status_change" ||
              request.actionType === "credential_correction") &&
            has("credentials.manage") ? (
              <form action={executeCredentialApprovalAction}>
                <input name="returnTo" type="hidden" value={returnTo} />
                <input
                  name="approvalRequestId"
                  type="hidden"
                  value={request.id}
                />
                <button
                  className="min-h-10 rounded-lg bg-brand-teal px-4 text-sm font-semibold text-white"
                  type="submit"
                >
                  Apply credential change
                </button>
              </form>
            ) : null}

            {request.actionType === "procedure_activation" &&
            has("settings.manage") &&
            typeof payload.procedureId === "string" ? (
              <form action={activateProcedureAction}>
                <input name="returnTo" type="hidden" value={returnTo} />
                <input
                  name="procedureId"
                  type="hidden"
                  value={payload.procedureId}
                />
                <input
                  name="approvalRequestId"
                  type="hidden"
                  value={request.id}
                />
                <button
                  className="min-h-10 rounded-lg bg-brand-teal px-4 text-sm font-semibold text-white"
                  type="submit"
                >
                  Activate procedure version
                </button>
              </form>
            ) : null}

            {request.actionType === "platform_configuration_change" &&
            has("settings.manage") &&
            request.targetType === "platform_setting" &&
            typeof payload.key === "string" &&
            typeof payload.value === "string" ? (
              <form action={applySettingChangeAction}>
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="key" type="hidden" value={payload.key} />
                <input name="value" type="hidden" value={payload.value} />
                <input
                  name="approvalRequestId"
                  type="hidden"
                  value={request.id}
                />
                <button
                  className="min-h-10 rounded-lg bg-brand-teal px-4 text-sm font-semibold text-white"
                  type="submit"
                >
                  Apply approved operational setting
                </button>
              </form>
            ) : null}

            {request.actionType === "platform_configuration_change" &&
            request.targetType === "change_request" ? (
              <p className="text-sm text-muted-foreground">
                Execute from Staff &amp; Settings by marking the change request
                approved with this approval reference.
              </p>
            ) : null}

            {request.actionType === "staff_owner_admin_change" ? (
              <p className="text-sm text-muted-foreground">
                Executed from staff governance by a Platform Owner performing
                the exact approved role, status or offboarding change.
              </p>
            ) : null}

            {request.actionType === "staff_high_impact_grant_or_restriction" ? (
              <p className="text-sm text-muted-foreground">
                Executed from staff governance by recording the exact approved
                individual grant.
              </p>
            ) : null}

            {request.actionType === "enforcement_decision" ? (
              <p className="text-sm text-muted-foreground">
                Executed from Trust &amp; Safety when recording the exact
                approved enforcement decision.
              </p>
            ) : null}

            {request.actionType === "content_publication" ||
            request.actionType === "content_unpublication_or_retirement" ? (
              <p className="text-sm text-muted-foreground">
                This approval covers exact-version governance performed in the
                owning content workspace. No execution control is exposed here.
              </p>
            ) : null}
          </AdminSection>
        ) : null}

        <p className="text-xs text-muted-foreground">
          Signed in as {actorUserId}. Viewing an approval never grants approval
          or execution authority.
        </p>
      </div>
    </>,
  );
}
