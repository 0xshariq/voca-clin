"use server";
import { getGovernanceRuntime } from "../../application/composition/governance";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
import { examStore } from "../../modules/examinations";
import { requireStaffCapability } from "./action-helpers";

export async function inspectExamVersion(id: string, version: string) {
  const context = await requireStaffCapability("examinations.governance", {
    sensitive: true,
  });
  if (!context.staff?.roles.includes("content_academic_administrator"))
    return null;
  const runtime = await getPlatformOperationsRuntime();
  const governance = await getGovernanceRuntime();
  return runtime.withAuditTransaction(async (session, audit) => {
    const repositories = governance.unitOfWork.repositories(session);
    const record = await repositories.content.findById(id);
    if (
      record?.status !== "in-review" ||
      record.currentVersion?.module !== "examinations" ||
      record.currentVersion.versionId !== version ||
      !record.activeReviewId ||
      !record.reviewDomain ||
      !repositories.reviewerAuthority
    )
      return null;
    const review = await repositories.reviews.findById(record.activeReviewId);
    if (
      review?.decision !== "pending" ||
      review.assignedReviewerId !== context.actorUserId ||
      review.version.versionId !== version ||
      review.version.contentId !== id
    )
      return null;
    await repositories.reviewerAuthority.verify(
      context.actorUserId,
      record.reviewDomain,
      new Date(),
    );
    const candidate = await examStore(runtime.database, session).version(
      id,
      version,
    );
    if (candidate?.owner.kind !== "platform") return null;
    await audit({
      actorId: context.actorUserId,
      actorKind: "user",
      action: "examination.version.inspected",
      resourceType: "examination",
      resourceId: id,
      outcome: "success",
      reason: `Assigned examination review of version ${version}`,
    });
    return candidate.questions.map((q) => ({
      id: q.id,
      version: q.version,
      prompt: q.content.prompt,
      fields: q.content.fields,
      key: q.key,
    }));
  });
}
