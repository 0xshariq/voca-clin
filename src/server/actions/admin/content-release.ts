"use server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { requireOperationalAudit } from "../../application/composition/audit-oversight";
import { publishedActivityTitle } from "../../application/composition/curriculum-authoring";
import { assessmentPolicy } from "../../application/composition/examinations";
import { getGovernanceRuntime } from "../../application/composition/governance";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
import { dispatchNotice } from "../../application/notifications/events";
import { GovernanceCurriculumPublicationGate } from "../../application/workflows/governance-curriculum-publication-gate";
import { publishCurriculum, retireCurriculum } from "../../modules/curriculum";
import { CurriculumMongoRepository } from "../../modules/curriculum/infrastructure/persistence/mongodb";
import { engine, examStore } from "../../modules/examinations";
import {
  type ContentRecord,
  publishContentVersion,
  recordContentPermission,
  retireContent,
  revokeContentPermission,
  unpublishContent,
} from "../../modules/governance";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  StaffMongoRepository,
} from "../../modules/platform-operations";
import { readFormDate, readFormString, runAdminAction } from "./action-helpers";
import { requireContentAuthor } from "./content-author";

const field = z.string().trim().min(1).max(500);
const licence = z.object({
  source: field,
  holder: field,
  attribution: field,
  restrictions: field,
  approvalReference: field,
  permissionEvidenceReference: field,
  permittedUse: field,
  expiresAt: z.iso.datetime().nullable(),
});
const operation = z.enum(["activate", "publish", "retire", "unpublish"]);
function target(
  record: ContentRecord,
  scope: z.infer<typeof operation>,
  data?: z.infer<typeof licence>,
) {
  if (
    record.owner.type !== "platform" ||
    !record.currentVersion ||
    record.currentVersion.contentId !== record.id ||
    !["learning", "curriculum", "examinations"].includes(
      record.currentVersion.module,
    )
  )
    throw new Error("Content unavailable.");
  return {
    actionType:
      scope === "activate"
        ? ("content_rights_activation" as const)
        : scope === "publish"
          ? ("content_publication" as const)
          : ("content_unpublication_or_retirement" as const),
    targetType: record.currentVersion.module,
    targetId: record.id,
    targetVersion: record.currentVersion.versionId,
    scope,
    payload: {
      reviewId: record.activeReviewId,
      ...(data ? { licence: data } : {}),
    },
  };
}
export async function requestRelease(form: FormData) {
  const id = readFormString(form, "id");
  await runAdminAction({
    returnTo: ObjectId.isValid(id) ? `/admin/content/${id}` : "/admin/content",
    run: async () => {
      const actorId = await requireContentAuthor();
      const scope = operation.parse(form.get("operation"));
      const reason = field.parse(form.get("reason"));
      const runtime = await getPlatformOperationsRuntime();
      const governance = await getGovernanceRuntime();
      const expiresAt = readFormDate(form, "expiresAt");
      const data =
        scope === "activate"
          ? licence.parse({
              source: form.get("source"),
              holder: form.get("holder"),
              attribution: form.get("attribution"),
              restrictions: form.get("restrictions"),
              approvalReference: form.get("approvalReference"),
              permissionEvidenceReference: form.get(
                "permissionEvidenceReference",
              ),
              permittedUse: form.get("permittedUse"),
              expiresAt: expiresAt?.toISOString() ?? null,
            })
          : undefined;
      if (
        data &&
        ((!expiresAt && form.get("openEnded") !== "on") ||
          (expiresAt && expiresAt <= new Date()))
      )
        throw new Error("Invalid licence period.");
      const requestId = await runtime.withAuditTransaction(
        async (session, audit) => {
          const repositories = governance.unitOfWork.repositories(session);
          const record = await repositories.content.findById(id);
          if (
            !record ||
            record.currentVersion?.versionId !==
              readFormString(form, "version") ||
            record.status === "retired"
          )
            throw new Error("Content changed.");
          const review = record.activeReviewId
            ? await repositories.reviews.findById(record.activeReviewId)
            : null;
          if (
            scope === "publish" &&
            (review?.decision !== "approved" ||
              !review.qualification ||
              !record.currentVersion)
          )
            throw new Error("Review required.");
          const request = await requestApproval(
            {
              ...target(record, scope, data),
              requesterUserId: actorId,
              conflictedUserIds: [
                record.createdByUserId,
                ...(review?.reviewerUserId ? [review.reviewerUserId] : []),
              ],
              summary: `${scope === "activate" ? "Activate rights for" : scope} ${record.contentType} ${id}`,
              reason,
            },
            {
              ...runtime.approvalDeps,
              staff: new StaffMongoRepository(runtime.database, session),
              approvals: new ApprovalMongoRepository(runtime.database, session),
            },
          );
          await audit({
            actorId,
            actorKind: "user",
            action: "governance.release.requested",
            resourceType: "approval_request",
            resourceId: request.id,
            outcome: "success",
            reason,
          });
          return request.id;
        },
      );
      await dispatchNotice("approval", requestId);
      return "Request submitted to the Approval Center.";
    },
  });
}

export async function executeRelease(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/content",
    run: async () => {
      const actorId = await requireContentAuthor();
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      const governance = await getGovernanceRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        const approvals = new ApprovalMongoRepository(
          runtime.database,
          session,
        );
        const staff = new StaffMongoRepository(runtime.database, session);
        const deps = { ...runtime.approvalDeps, approvals, staff };
        const request = await approvals.findById(
          readFormString(form, "requestId"),
        );
        if (
          !request ||
          request.requesterUserId !== actorId ||
          !request.decidedByUserId
        )
          throw new Error("Approval unavailable.");
        const repositories = governance.unitOfWork.repositories(session);
        const record = await repositories.content.findById(request.targetId);
        if (!record?.currentVersion || record.status === "retired")
          throw new Error("Content unavailable.");
        const scope = operation.parse(request.scope);
        const data =
          scope === "activate"
            ? licence.parse(request.payload.licence)
            : undefined;
        const approval = await requireApprovedExecution(
          {
            ...target(record, scope, data),
            approvalRequestId: request.id,
            executorUserId: actorId,
          },
          deps,
        );
        const unitOfWork = {
          transact: async <T>(
            work: (repos: typeof repositories) => Promise<T>,
          ) => work(repositories),
        };
        const accessPolicy = { authorize: async () => ({ userId: actorId }) };
        const input = {
          decisionId: new ObjectId().toHexString(),
          contentId: record.id,
          reason: request.reason,
        };
        const curriculum = record.currentVersion.module === "curriculum";
        const curriculumWork = {
          transact: async <T>(
            work: (
              repositories: import("../../modules/curriculum").CurriculumRepositories,
            ) => Promise<T>,
          ) =>
            work({
              curricula: new CurriculumMongoRepository(
                runtime.database,
                session,
              ),
              governanceContent: repositories.content,
              auditRecords: repositories.auditRecords,
            }),
        };
        if (data) {
          const {
            permissionEvidenceReference,
            permittedUse,
            expiresAt,
            ...details
          } = data;
          await recordContentPermission(
            {
              id: new ObjectId().toHexString(),
              contentId: record.id,
              version: record.currentVersion,
              reason: request.reason,
              permissionEvidenceReference,
              permittedUse,
              expiresAt: expiresAt ? new Date(expiresAt) : null,
              licence: details,
            },
            {
              unitOfWork,
              accessPolicy: {
                authorize: async () => ({
                  userId: request.decidedByUserId as string,
                }),
              },
            },
          );
        } else if (scope === "publish") {
          const review = record.activeReviewId
            ? await repositories.reviews.findById(record.activeReviewId)
            : null;
          if (
            !review?.qualification ||
            review.decision !== "approved" ||
            review.version.versionId !== record.currentVersion.versionId
          )
            throw new Error("Review unavailable.");
          if (curriculum) {
            const gate = new GovernanceCurriculumPublicationGate(repositories, {
              isPublished: async (ref) =>
                Boolean(await publishedActivityTitle(ref)),
            });
            await publishCurriculum(
              {
                id: record.id,
                version: Number(record.currentVersion.versionId),
                reason: request.reason,
              },
              {
                accessPolicy,
                publicationGate: gate,
                unitOfWork: curriculumWork,
              },
            );
          } else
            await publishContentVersion(input, { accessPolicy, unitOfWork });
        } else if (scope === "unpublish") {
          await unpublishContent(input, { accessPolicy, unitOfWork });
          if (
            curriculum &&
            !(await repositories.curricula.unpublishPublishedVersion({
              id: record.id,
              version: Number(record.currentVersion.versionId),
              updatedAt: new Date(),
            }))
          )
            throw new Error("Curriculum changed.");
        } else {
          if (curriculum)
            await retireCurriculum(
              {
                id: record.id,
                version: Number(record.currentVersion.versionId),
                reason: request.reason,
              },
              { accessPolicy, unitOfWork: curriculumWork },
            );
          await retireContent(input, { accessPolicy, unitOfWork });
        }
        if (record.currentVersion.module === "examinations" && !data) {
          const repo = examStore(runtime.database, session);
          const exam = await repo.get(record.id);
          const version = await repo.version(
            record.id,
            record.currentVersion.versionId,
          );
          if (
            exam?.owner.kind !== "platform" ||
            version?.owner.kind !== "platform" ||
            exam.owner.id !== version.owner.id ||
            exam.retired
          )
            throw new Error("Examination unavailable.");
          if (scope === "publish") {
            const policy = await assessmentPolicy(runtime.database);
            await engine(repo, actorId, {
              ...policy,
              author: async (owner) =>
                owner.kind === "platform" && owner.id === exam.owner.id,
              publish: async (v) =>
                v.id === record.id &&
                v.version === record.currentVersion?.versionId,
            }).publishPlatform(record.id, version.version);
          } else {
            if (scope === "unpublish" && exam.active !== version.version)
              throw new Error("Version changed.");
            await repo.write({
              ...exam,
              active: null,
              retired: scope === "retire",
              revision: exam.revision + 1,
            });
          }
        }
        await markApprovalExecutedRecord(
          approval,
          { executedByUserId: actorId },
          deps,
        );
        await audit({
          actorId,
          actorKind: "user",
          action: "approval.executed",
          resourceType: "approval_request",
          resourceId: approval.id,
          outcome: "success",
          reason: request.reason,
        });
      });
      return "Approved content change applied.";
    },
  });
}

export async function revokeRights(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/content",
    run: async () => {
      const actorId = await requireContentAuthor();
      const runtime = await getGovernanceRuntime();
      await revokeContentPermission(
        {
          id: readFormString(form, "rightsId"),
          reason: field.parse(form.get("reason")),
        },
        {
          unitOfWork: runtime.unitOfWork,
          accessPolicy: { authorize: async () => ({ userId: actorId }) },
        },
      );
      return "Permission revoked.";
    },
  });
}
