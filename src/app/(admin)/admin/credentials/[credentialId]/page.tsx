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
  labelize,
  statusTone,
} from "@/features/admin/components/admin-ui";
import {
  requestCredentialCorrectionAction,
  requestCredentialStatusChangeAction,
} from "@/server/actions/admin/credentials-admin-actions";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";

export const metadata: Metadata = {
  title: "Credential record | Platform Operations | VocaClin",
};

export const instant = false;

export default async function AdminCredentialDetailPage(
  props: PageProps<"/admin/credentials/[credentialId]">,
) {
  const [{ credentialId }, searchParams, context] = await Promise.all([
    props.params,
    props.searchParams,
    evaluateCurrentStaffAccess("credentials.read"),
  ]);
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath={`/admin/credentials/${credentialId}`}
      />
    );
  }
  const actor = context.outcome.actor;
  const capabilities = context.permissions.map((permission) => permission.code);
  const has = (code: string) => capabilities.includes(code);
  const runtime = await getCredentialsRuntime();
  const credential = await runtime.credentials.findById(credentialId);
  const returnTo = `/admin/credentials/${credentialId}`;
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="Credential Management"
      activePath="/admin/credentials"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <p className="mb-3 text-sm">
        <Link
          className="text-brand-teal hover:underline"
          href="/admin/credentials"
        >
          ← Back to Credential Management
        </Link>
      </p>
      {children}
    </AdminShell>
  );
  if (!credential) {
    return shell(
      <PageHeading
        description="The VocaClin completion record was not found."
        title="Credential record not found"
      />,
    );
  }
  const history = await runtime.credentials.listHistory(credential.id);
  const canManage = has("credentials.manage");

  return shell(
    <>
      <PageHeading
        description="Evidence: course completion only. This record is not language proficiency, a CEFR rating or an official external qualification."
        title={credential.displayTitle}
      />
      <AdminFeedback searchParams={searchParams} />

      <div className="grid gap-6">
        <AdminSection
          action={
            <AdminBadge tone={statusTone(credential.status)}>
              {credential.status}
            </AdminBadge>
          }
          title="Record"
        >
          <AdminKeyValues
            entries={[
              ["Record", credential.id],
              ["Learner user", credential.learnerUserId],
              ["Issuing authority", "VocaClin"],
              ["Category", credential.category],
              ["Evidence", labelize(credential.evidence)],
              [
                "Course version",
                `${credential.completionSource.curriculumTitle} (v${credential.completionSource.curriculumVersion})`,
              ],
              ["Issued", formatDateTime(credential.issuedAt)],
              ["Revision", String(credential.revision)],
            ]}
          />
        </AdminSection>

        <AdminSection
          description="Append-only credential history: issuance, status changes and neutral corrections."
          title="History"
        >
          {history.length === 0 ? (
            <AdminEmpty>No history events are recorded.</AdminEmpty>
          ) : (
            <ul className="grid gap-2">
              {history.map((event) => (
                <li
                  className="rounded-lg border border-border px-3 py-2"
                  key={event.id}
                >
                  <p className="text-sm font-semibold">
                    {labelize(event.type)} · {labelize(event.actorKind)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(event.at)}
                    {event.reason ? ` · ${event.reason}` : ""}
                    {event.fromStatus
                      ? ` · ${event.fromStatus} → ${event.toStatus}`
                      : ""}
                    {event.newDisplayTitle
                      ? ` · title "${event.newDisplayTitle}"`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        {canManage ? (
          <div className="grid gap-6 md:grid-cols-2">
            <AdminSection
              description="Active → suspended or revoked; suspended → active or revoked; revoked is terminal. Requires independent approval before execution."
              title="Request status change"
            >
              <form
                action={requestCredentialStatusChangeAction}
                className="grid gap-3"
              >
                <input name="returnTo" type="hidden" value={returnTo} />
                <input
                  name="credentialId"
                  type="hidden"
                  value={credential.id}
                />
                <input
                  name="expectedRevision"
                  type="hidden"
                  value={credential.revision}
                />
                <label className="grid gap-1 text-sm">
                  Next status
                  <select
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    name="to"
                  >
                    <option value="suspended">Suspended</option>
                    <option value="revoked">Revoked</option>
                    {credential.status === "suspended" ? (
                      <option value="active">Active (restore)</option>
                    ) : null}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  Documented reason
                  <textarea
                    className="rounded-lg border border-input bg-background px-3 py-2"
                    name="reason"
                    required
                    rows={2}
                  />
                </label>
                <button
                  className="min-h-9 w-fit rounded-lg bg-brand-teal px-3 text-sm font-semibold text-white"
                  type="submit"
                >
                  Request approval
                </button>
              </form>
            </AdminSection>
            <AdminSection
              description="Corrections are limited to neutral presentation errors such as the completion-record display title. Issuer, classification, evidence, eligibility and ownership can never change."
              title="Request presentation correction"
            >
              <form
                action={requestCredentialCorrectionAction}
                className="grid gap-3"
              >
                <input name="returnTo" type="hidden" value={returnTo} />
                <input
                  name="credentialId"
                  type="hidden"
                  value={credential.id}
                />
                <input
                  name="expectedRevision"
                  type="hidden"
                  value={credential.revision}
                />
                <label className="grid gap-1 text-sm">
                  Corrected display title
                  <input
                    className="h-9 rounded-lg border border-input bg-background px-3"
                    defaultValue={credential.displayTitle}
                    name="displayTitle"
                    required
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Documented reason
                  <textarea
                    className="rounded-lg border border-input bg-background px-3 py-2"
                    name="reason"
                    required
                    rows={2}
                  />
                </label>
                <button
                  className="min-h-9 w-fit rounded-lg border border-border px-3 text-sm font-semibold"
                  type="submit"
                >
                  Request approval
                </button>
              </form>
            </AdminSection>
          </div>
        ) : null}
      </div>
    </>,
  );
}
