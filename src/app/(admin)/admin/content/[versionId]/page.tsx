import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminKeyValues,
  AdminSection,
  formatDateTime,
  statusTone,
} from "@/features/admin/components/admin-ui";
import { PlatformReview } from "@/features/examinations/components/platform-review";
import {
  requestRelease,
  revokeRights,
} from "@/server/actions/admin/content-release";
import {
  decideDraftReview,
  submitDraftReview,
} from "@/server/actions/admin/reading-drafts";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { LearningActivityMongoRepository } from "@/server/modules/learning";

export const metadata: Metadata = {
  title: "Content version governance | Platform Operations | VocaClin",
};

export const instant = false;

export default async function AdminContentDetailPage(
  props: PageProps<"/admin/content/[versionId]">,
) {
  const [{ versionId }, context] = await Promise.all([
    props.params,
    evaluateCurrentStaffAccess("content.governance"),
  ]);
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath={`/admin/content/${versionId}`}
      />
    );
  }
  const actor = context.outcome.actor;
  const capabilities = context.permissions.map((permission) => permission.code);
  const runtime = await getGovernanceRuntime();
  const record = await runtime.content.findById(versionId);
  const draft =
    (record?.contentType === "reading" || record?.contentType === "activity") &&
    record.owner.type === "platform" &&
    record.currentVersion?.module === "learning" &&
    record.currentVersion.contentId === record.id
      ? (
          await new LearningActivityMongoRepository(
            await getDatabase(),
          ).findByPublishedVersion({
            activityId: record.id,
            publishedVersionId: record.currentVersion.versionId,
          })
        )?.activity
      : null;
  const activity = draft?.content;
  const review = record?.activeReviewId
    ? await runtime.reviews.findById(record.activeReviewId)
    : null;
  const rights = record?.currentVersion
    ? await runtime.rights.listForContentVersion(
        record.id,
        record.currentVersion,
      )
    : [];
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="Content"
      activePath="/admin/content"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <p className="mb-3 text-sm">
        <Link className="text-brand-teal hover:underline" href="/admin/content">
          ← Back to Content
        </Link>
      </p>
      {children}
    </AdminShell>
  );
  if (!record) {
    return shell(
      <PageHeading
        description="The content record was not found."
        title="Content record not found"
      />,
    );
  }
  return shell(
    <>
      <AdminFeedback searchParams={await props.searchParams} />
      <PageHeading
        description="Exact-version governance view. Publication decisions are owned by the governance module and require approved independent publication approval."
        title={activity?.title ?? `Content record ${record.id}`}
      />
      <AdminSection
        action={
          <AdminBadge tone={statusTone(record.status)}>
            {record.status}
          </AdminBadge>
        }
        title="Record"
      >
        <AdminKeyValues
          entries={[
            ["Content type", record.contentType],
            ["Academic domain", record.reviewDomain ?? "Unspecified"],
            ["Owner", `${record.owner.type} (${record.owner.id})`],
            [
              "Source",
              record.source
                ? `${record.source.type}:${record.source.id}`
                : "None",
            ],
            [
              "Current version",
              record.currentVersion
                ? `${record.currentVersion.module} v${record.currentVersion.versionId}`
                : "None",
            ],
            ["Active review", record.activeReviewId ?? "None"],
            ["Created", formatDateTime(record.createdAt)],
            ["Updated", formatDateTime(record.updatedAt)],
          ]}
        />
      </AdminSection>
      {activity?.type === "reading" && (
        <AdminSection title="Reading preview">
          <div className="grid gap-3 whitespace-pre-wrap break-words">
            {activity.payload.blocks
              .map((block) =>
                "text" in block ? block.text : block.items.join("\n"),
              )
              .join("\n\n")}
          </div>
        </AdminSection>
      )}
      {activity && activity.type !== "reading" && (
        <AdminSection title="Activity preview">
          <pre className="whitespace-pre-wrap break-words">
            {JSON.stringify(activity.payload, null, 2)}
          </pre>
        </AdminSection>
      )}
      {draft?.evaluation &&
        context.staff?.roles.includes("content_academic_administrator") && (
          <AdminSection title="Protected evaluation">
            <pre className="whitespace-pre-wrap break-words">
              {JSON.stringify(draft.evaluation.answerKey, null, 2)}
            </pre>
          </AdminSection>
        )}
      {(activity ||
        record.contentType === "curriculum" ||
        record.contentType === "examination") &&
        record.status === "draft" &&
        context.staff?.roles.includes("content_academic_administrator") && (
          <form action={submitDraftReview} className="mt-5 grid gap-3">
            <input type="hidden" name="id" value={record.id} />
            <input
              type="hidden"
              name="version"
              value={record.currentVersion?.versionId}
            />
            {record.contentType === "examination" && (
              <>
                <Label htmlFor="reviewer">Qualified reviewer user ID</Label>
                <Input id="reviewer" name="reviewer" required maxLength={128} />
              </>
            )}
            <Label htmlFor="reason">Reason for review</Label>
            <Textarea id="reason" name="reason" required maxLength={1000} />
            <Button className="justify-self-start">Submit for review</Button>
          </form>
        )}
      {review && (
        <AdminSection title="Academic review">
          {review.assignedReviewerId === actor.userId &&
            review.decision === "pending" &&
            record.currentVersion?.module === "examinations" && (
              <PlatformReview
                id={record.id}
                version={record.currentVersion.versionId}
              />
            )}
          <p className="text-sm">
            {review.decision} {review.decisionReason}
          </p>
          {review.qualification && (
            <p className="text-sm break-words">
              Qualification {review.qualification.qualificationId} ·{" "}
              {review.qualification.domains.join(", ")}
            </p>
          )}
          {review.decision === "pending" &&
            context.staff?.roles.includes("content_academic_administrator") &&
            (!review.assignedReviewerId ||
              review.assignedReviewerId === actor.userId) &&
            actor.userId !== review.startedByUserId &&
            actor.userId !== record.createdByUserId && (
              <form action={decideDraftReview} className="grid gap-3">
                <input type="hidden" name="id" value={record.id} />
                <input
                  type="hidden"
                  name="version"
                  value={record.currentVersion?.versionId}
                />
                <input type="hidden" name="reviewId" value={review.id} />
                <fieldset className="grid gap-2">
                  <legend className="font-semibold">
                    Confirm before approval
                  </legend>
                  {Object.entries({
                    accuracy: "Accuracy",
                    clinicalSafety: "Clinical safety",
                    language: "Language quality",
                    accessibility: "Accessibility",
                    rights: "Rights and attribution",
                  }).map(([key, label]) => (
                    <label className="flex items-center gap-2" key={key}>
                      <input type="checkbox" name={key} />
                      {label}
                    </label>
                  ))}
                </fieldset>
                <Label htmlFor="decisionReason">Decision reason</Label>
                <Textarea
                  id="decisionReason"
                  name="reason"
                  required
                  maxLength={1000}
                />
                <div className="flex gap-3">
                  <Button name="decision" value="approved">
                    Approve review
                  </Button>
                  <Button variant="outline" name="decision" value="rejected">
                    Reject review
                  </Button>
                </div>
              </form>
            )}
        </AdminSection>
      )}
      {record.owner.type === "platform" &&
        record.currentVersion &&
        ["learning", "curriculum", "examinations"].includes(
          record.currentVersion.module,
        ) && (
          <AdminSection title="Rights and release">
            {rights.map((right) => (
              <div
                className="grid gap-2 rounded-lg border p-3 break-words text-sm"
                key={right.id}
              >
                <p>
                  {right.permittedUse} · {right.status} ·{" "}
                  {right.expiresAt?.toISOString() ?? "No expiry recorded"}
                </p>
                <p>
                  {right.licence?.holder} · {right.permissionEvidenceReference}
                </p>
                {right.status === "recorded" &&
                  context.staff?.roles.includes(
                    "content_academic_administrator",
                  ) && (
                    <form action={revokeRights} className="grid gap-2">
                      <input type="hidden" name="rightsId" value={right.id} />
                      <Label htmlFor={right.id}>Revocation reason</Label>
                      <Input
                        name="reason"
                        id={right.id}
                        required
                        maxLength={500}
                      />
                      <Button
                        variant="destructive"
                        className="justify-self-start"
                      >
                        Revoke rights
                      </Button>
                    </form>
                  )}
              </div>
            ))}
            {context.staff?.roles.includes("content_academic_administrator") &&
              record.status !== "retired" && (
                <>
                  <details>
                    <summary className="cursor-pointer py-3 font-medium text-brand-teal">
                      Propose rights activation
                    </summary>
                    <form action={requestRelease} className="grid gap-3">
                      <input type="hidden" name="id" value={record.id} />
                      <input
                        type="hidden"
                        name="version"
                        value={record.currentVersion.versionId}
                      />
                      <input type="hidden" name="operation" value="activate" />
                      {Object.entries({
                        source: "Source",
                        holder: "Rights holder",
                        permittedUse: "Permitted operations",
                        attribution: "Attribution requirements",
                        restrictions: "Restrictions",
                        approvalReference:
                          "Written company or legal approval reference",
                        permissionEvidenceReference:
                          "Licence evidence reference",
                        reason: "Reason for activation",
                      }).map(([key, name]) => (
                        <div key={key} className="grid gap-2">
                          <Label htmlFor={key}>{name}</Label>
                          <Input id={key} name={key} maxLength={500} required />
                        </div>
                      ))}
                      <Label htmlFor="expiresAt">Expiry in UTC</Label>
                      <Input
                        id="expiresAt"
                        type="datetime-local"
                        name="expiresAt"
                      />
                      <label className="flex gap-2 text-sm">
                        <input name="openEnded" type="checkbox" />
                        The approved licence permits use without a fixed expiry.
                      </label>
                      <Button className="justify-self-start">
                        Request rights approval
                      </Button>
                    </form>
                  </details>
                  <form action={requestRelease} className="grid gap-3">
                    <input type="hidden" name="id" value={record.id} />
                    <input
                      type="hidden"
                      name="version"
                      value={record.currentVersion.versionId}
                    />
                    <Label htmlFor="releaseReason">
                      Reason for release decision
                    </Label>
                    <Textarea
                      name="reason"
                      id="releaseReason"
                      maxLength={500}
                      required
                    />
                    <div className="flex flex-wrap gap-3">
                      {review?.decision === "approved" &&
                        record.status === "in-review" && (
                          <Button name="operation" value="publish">
                            Request publication
                          </Button>
                        )}
                      {record.status === "published" && (
                        <Button name="operation" value="unpublish">
                          Request unpublication
                        </Button>
                      )}
                      <Button name="operation" value="retire" variant="outline">
                        Request retirement
                      </Button>
                    </div>
                  </form>
                </>
              )}
          </AdminSection>
        )}
    </>,
  );
}
