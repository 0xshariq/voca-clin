"use server";
import { z } from "zod";
import { requireOperationalAudit } from "../../application/composition/audit-oversight";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
import { dispatchNotice } from "../../application/notifications/events";
import {
  createReferenceItem,
  type ReferenceItem,
  referenceDataCategories,
} from "../../modules/curriculum";
import { ReferenceDataMongoRepository } from "../../modules/curriculum/infrastructure/persistence/mongodb/reference-data-mongo-repository";
import { academicDomains } from "../../modules/governance";
import { ReviewerQualificationMongoRepository } from "../../modules/governance/infrastructure/persistence/mongodb/reviewer-qualification-mongo-repository";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  StaffMongoRepository,
} from "../../modules/platform-operations";
import { readFormString, runAdminAction } from "./action-helpers";
import { requireContentAuthor } from "./content-author";

const path = "/admin/content/reference-data";
const detail = z.string().trim().min(1).max(1000);
const operation = z.enum(["activate", "retire"]);
function target(
  item: ReferenceItem,
  change: "activate" | "retire",
  reviewReference: string,
  domain: string,
) {
  return {
    actionType: "reference_data_change" as const,
    targetType: "academic_reference",
    targetId: item.id,
    targetVersion: item.updatedAt.toISOString(),
    scope: change,
    payload: {
      category: item.category,
      label: item.label,
      reviewReference,
      domain,
    },
  };
}

export async function createReferenceDraft(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const actorId = await requireContentAuthor();
      const item = createReferenceItem({
        id: readFormString(form, "id").trim().toLowerCase(),
        label: readFormString(form, "label"),
        category: z.enum(referenceDataCategories).parse(form.get("category")),
        status: "inactive",
        sortOrder: 0,
      });
      const reason = detail.parse(form.get("reason"));
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        await new ReferenceDataMongoRepository(
          runtime.database,
          session,
        ).insertDraft(item);
        await audit({
          actorId,
          actorKind: "user",
          action: "reference.draft.created",
          resourceType: "academic_reference",
          resourceId: item.id,
          outcome: "success",
          reason,
        });
      });
      return "Reference draft saved.";
    },
  });
}

export async function requestReferenceChange(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const actorId = await requireContentAuthor();
      const change = operation.parse(form.get("operation"));
      const reason = detail.parse(form.get("reason"));
      const evidence = detail.parse(form.get("reviewReference"));
      const runtime = await getPlatformOperationsRuntime();
      const id = await runtime.withAuditTransaction(async (session, audit) => {
        const item = await new ReferenceDataMongoRepository(
          runtime.database,
          session,
        ).findForGovernance(readFormString(form, "id"));
        if (
          !item ||
          item.updatedAt.toISOString() !== form.get("version") ||
          (change === "activate"
            ? item.editorialState !== "draft"
            : item.status !== "active")
        )
          throw new Error("Reference changed");
        const approval = await requestApproval(
          {
            ...target(
              item,
              change,
              evidence,
              z.enum(academicDomains).parse(form.get("domain")),
            ),
            summary: `${change === "activate" ? "Activate" : "Retire"} ${item.label} (${item.category})`,
            reason,
            requesterUserId: actorId,
          },
          {
            ...runtime.approvalDeps,
            approvals: new ApprovalMongoRepository(runtime.database, session),
            staff: new StaffMongoRepository(runtime.database, session),
          },
        );
        await audit({
          actorId,
          actorKind: "user",
          action: "reference.change.requested",
          resourceType: "approval_request",
          resourceId: approval.id,
          outcome: "success",
          reason,
        });
        return approval.id;
      });
      await dispatchNotice("approval", id);
      return "Change submitted to the Approval Center.";
    },
  });
}

export async function executeReferenceChange(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const actorId = await requireContentAuthor();
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        const approvals = new ApprovalMongoRepository(
          runtime.database,
          session,
        );
        const deps = {
          ...runtime.approvalDeps,
          approvals,
          staff: new StaffMongoRepository(runtime.database, session),
        };
        const request = await approvals.findById(
          readFormString(form, "requestId"),
        );
        if (
          !request ||
          request.actionType !== "reference_data_change" ||
          request.requesterUserId !== actorId
        )
          throw new Error("Approval unavailable");
        const repo = new ReferenceDataMongoRepository(
          runtime.database,
          session,
        );
        const item = await repo.findForGovernance(request.targetId);
        if (!item) throw new Error("Reference unavailable");
        const change = operation.parse(request.scope);
        const approval = await requireApprovedExecution(
          {
            ...target(
              item,
              change,
              detail.parse(request.payload.reviewReference),
              z.enum(academicDomains).parse(request.payload.domain),
            ),
            approvalRequestId: request.id,
            executorUserId: actorId,
          },
          deps,
        );
        const qualificationRepo = new ReviewerQualificationMongoRepository(
          runtime.database,
          session,
        );
        const evidence = await qualificationRepo.find(
          detail.parse(request.payload.reviewReference),
        );
        const reviewer =
          evidence && (await deps.staff.findStaffById(evidence.staffId));
        if (
          !reviewer?.roles.includes("content_academic_administrator") ||
          reviewer.status !== "active" ||
          reviewer.userId === actorId ||
          !evidence ||
          evidence.category !== "academic"
        )
          throw new Error(
            "A current independent academic reviewer is required.",
          );
        const reviewedDomain = z
          .enum(academicDomains)
          .parse(request.payload.domain);
        if (reviewer.userId !== request.decidedByUserId)
          throw new Error("The independent reviewer must approve this change.");
        const snapshot = await qualificationRepo.verify(
          reviewer.id,
          reviewedDomain,
          new Date(),
          evidence.id,
        );
        if (!(await repo.applyChange(item, change, snapshot)))
          throw new Error("Reference changed");
        await markApprovalExecutedRecord(
          approval,
          { executedByUserId: actorId },
          deps,
        );
        await audit({
          actorId,
          actorKind: "user",
          action: `reference.${change}`,
          resourceType: "academic_reference",
          resourceId: item.id,
          outcome: "success",
          reason: request.reason,
        });
      });
      return "Reference data updated.";
    },
  });
}
