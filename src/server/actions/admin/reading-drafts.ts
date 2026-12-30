"use server";
import { ObjectId } from "mongodb";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurriculumRuntime } from "../../application/composition/curriculum";
import { getGovernanceRuntime } from "../../application/composition/governance";
import { createReadingDraft } from "../../application/composition/reading-drafts";
import { ApplicationError } from "../../application/errors/application-error";
import { applicationErrorCodes } from "../../application/errors/error-code";
import { getDatabase } from "../../infrastructure/persistence/mongodb";
import {
  academicDomains,
  recordReviewDecision,
  startContentReview,
} from "../../modules/governance";
import {
  mapAdminActionError,
  readFormString,
  runAdminAction,
} from "./action-helpers";
import { requireContentAuthor } from "./content-author";

const details = z.object({
  reviewDomain: z.enum(academicDomains),
  title: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(50000),
  reason: z.string().trim().min(1).max(1000),
});
export async function saveReadingDraft(form: FormData) {
  let path: string;
  try {
    const actorId = await requireContentAuthor();
    const result = details.safeParse({
      reviewDomain: form.get("reviewDomain"),
      title: readFormString(form, "title"),
      text: readFormString(form, "text"),
      reason: readFormString(form, "reason"),
    });
    if (!result.success)
      throw new ApplicationError(
        applicationErrorCodes.validation,
        "Enter a title, reading text and reason within the stated limits.",
      );
    const record = await createReadingDraft(await getDatabase(), {
      ...result.data,
      structured: form.get("format") === "structured",
      actorId,
    });
    path = `/admin/content/${record.id}?notice=Activity+draft+saved`;
  } catch (error) {
    path =
      "/admin/content/new?error=" +
      encodeURIComponent(mapAdminActionError(error));
  }
  redirect(path);
}

export async function submitDraftReview(form: FormData) {
  const id = readFormString(form, "id");
  await runAdminAction({
    returnTo: ObjectId.isValid(id) ? `/admin/content/${id}` : "/admin/content",
    run: async () => {
      const actorId = await requireContentAuthor();
      const runtime = await getGovernanceRuntime();
      const record = await runtime.content.findById(id);
      const reason = readFormString(form, "reason").trim();
      if (
        !reason ||
        reason.length > 1000 ||
        !record ||
        !["reading", "activity", "curriculum", "examination"].includes(
          record.contentType,
        ) ||
        record.owner.type !== "platform" ||
        record.currentVersion?.module !==
          (record.contentType === "curriculum"
            ? "curriculum"
            : record.contentType === "examination"
              ? "examinations"
              : "learning") ||
        record.currentVersion.contentId !== record.id ||
        record.currentVersion.versionId !== readFormString(form, "version")
      )
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Check the draft version and review reason.",
        );
      if (
        record.contentType === "examination" &&
        !(await (
          await getDatabase()
        )
          .collection<{ _id: string }>("platform_exam_authors")
          .findOne({ _id: id, userId: actorId }))
      )
        throw new Error("Examination unavailable.");
      if (record.contentType === "curriculum") {
        const curriculum = await (
          await getCurriculumRuntime()
        ).curricula.findById({
          id,
          version: Number(record.currentVersion.versionId),
        });
        if (
          !curriculum?.nodes.length ||
          curriculum.nodes.some((node) => !node.content.length)
        )
          throw new ApplicationError(
            applicationErrorCodes.validation,
            "Add published activities to each section before submitting the curriculum.",
          );
      }
      await startContentReview(
        {
          id: new ObjectId().toHexString(),
          contentId: id,
          reason,
          expectedVersion: record.currentVersion,
          assignedReviewerId:
            record.contentType === "examination"
              ? readFormString(form, "reviewer").trim()
              : undefined,
        },
        {
          unitOfWork: runtime.unitOfWork,
          accessPolicy: { authorize: async () => ({ userId: actorId }) },
        },
      );
      return "Draft submitted for review.";
    },
  });
}

export async function decideDraftReview(form: FormData) {
  const id = readFormString(form, "id");
  await runAdminAction({
    returnTo: ObjectId.isValid(id) ? `/admin/content/${id}` : "/admin/content",
    run: async () => {
      const actorId = await requireContentAuthor();
      const runtime = await getGovernanceRuntime();
      const record = await runtime.content.findById(id);
      if (
        !record ||
        record.owner.type !== "platform" ||
        record.activeReviewId !== readFormString(form, "reviewId") ||
        !record.activeReviewId ||
        record.currentVersion?.versionId !== readFormString(form, "version")
      )
        throw new Error("Review unavailable.");
      const decision = z
        .enum(["approved", "rejected"])
        .parse(form.get("decision"));
      const reason = z
        .string()
        .trim()
        .min(1)
        .max(1000)
        .parse(form.get("reason"));
      if (
        decision === "approved" &&
        [
          "accuracy",
          "clinicalSafety",
          "language",
          "accessibility",
          "rights",
        ].some((key) => form.get(key) !== "on")
      )
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Confirm each review dimension before approving.",
        );
      await recordReviewDecision(
        { reviewId: record.activeReviewId, decision, reason },
        {
          unitOfWork: runtime.unitOfWork,
          accessPolicy: { authorize: async () => ({ userId: actorId }) },
        },
      );
      return "Review decision recorded.";
    },
  });
}
