"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireOperationalAudit } from "../../application/composition/audit-oversight";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
import { dispatchNotice } from "../../application/notifications/events";
import {
  changeQualification,
  createReviewerQualification,
  type ReviewerQualification,
  reviewerDomains,
} from "../../modules/governance";
import { ReviewerQualificationMongoRepository } from "../../modules/governance/infrastructure/persistence/mongodb/reviewer-qualification-mongo-repository";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  resolveStaffCapabilities,
  StaffMongoRepository,
} from "../../modules/platform-operations";
import {
  readFormDate,
  readFormString,
  requireStaffCapability,
  runAdminAction,
} from "./action-helpers";

const path = "/admin/content/reviewers";
const required = z.string().trim().min(1).max(1000);
const decisions = z.enum(["verified", "rejected", "suspended", "revoked"]);
function target(
  record: ReviewerQualification,
  status: "verified" | "revoked",
  evidence: string,
) {
  return {
    actionType: "reviewer_qualification_change" as const,
    targetType: "reviewer_qualification",
    targetId: record.id,
    targetVersion: String(record.revision),
    scope: status,
    payload: {
      staffId: record.staffId,
      domains: record.domains,
      evidence,
      expiresAt: record.expiresAt?.toISOString() ?? null,
    },
  };
}

export async function manageReviewer(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const context = await requireStaffCapability(
        "reviewer_qualifications.manage",
        { sensitive: true },
      );
      const runtime = await getPlatformOperationsRuntime();
      const actorId = context.actorUserId;
      const operation = readFormString(form, "operation");
      if (operation !== "suspended") await requireOperationalAudit();
      const result = await runtime.withAuditTransaction(
        async (session, audit) => {
          const staff = new StaffMongoRepository(runtime.database, session);
          const approvals = new ApprovalMongoRepository(
            runtime.database,
            session,
          );
          const deps = { ...runtime.approvalDeps, staff, approvals };
          const actor = await resolveStaffCapabilities(actorId, deps);
          if (
            !actor.staff ||
            !actor.capabilityCodes.includes("reviewer_qualifications.manage")
          )
            throw new Error("Designation unavailable.");
          const repo = new ReviewerQualificationMongoRepository(
            runtime.database,
            session,
          );
          const current =
            operation === "create"
              ? null
              : await repo.find(readFormString(form, "id"));
          const subject = await staff.findStaffById(
            current?.staffId ?? readFormString(form, "staffId"),
          );
          if (
            !subject ||
            subject.userId === actorId ||
            (operation !== "create" && !current)
          )
            throw new Error("Invalid subject.");
          const now = new Date();
          const reason = required.parse(form.get("reason"));
          const evidence = required.parse(form.get("evidence"));
          const notes = `${reason} · ${evidence}`;
          const log = (action: string, id: string) =>
            audit({
              actorId,
              actorKind: "user",
              action,
              resourceType: "reviewer_qualification",
              resourceId: id,
              outcome: "success",
              reason,
            });
          if (!current) {
            if (
              subject.status !== "active" ||
              !subject.roles.includes("content_academic_administrator")
            )
              throw new Error("Reviewer unavailable.");
            const domains = z
              .array(z.enum(reviewerDomains))
              .min(1)
              .parse(form.getAll("domains"));
            const record = createReviewerQualification(
              {
                id: randomUUID(),
                staffId: subject.id,
                category: domains.includes("content-rights")
                  ? "content-rights"
                  : "academic",
                domains,
                expertise: readFormString(form, "expertise"),
                qualifications: readFormString(form, "qualifications"),
                registration: readFormString(form, "registration") || undefined,
                notes: reason,
                evidence: [evidence],
                expiresAt: readFormDate(form, "expiresAt"),
              },
              actorId,
              now,
            );
            await repo.create(record);
            await log("reviewer.qualification.created", record.id);
            return null;
          }
          if (String(current.revision) !== readFormString(form, "revision"))
            throw new Error("Qualification changed.");
          const status = decisions.parse(operation);
          const change = {
            actorId,
            actorStaffId: actor.staff.id,
            subjectUserId: subject.userId,
            at: now,
            notes,
          };
          if (status === "rejected" || status === "suspended") {
            await repo.save(
              changeQualification(current, { ...change, status }),
            );
            await log(`reviewer.qualification.${status}`, current.id);
            return null;
          }
          if (status === "revoked" && current.status === "verified") {
            const suspended = changeQualification(current, {
              ...change,
              status: "suspended",
            });
            await repo.save(suspended);
            await log("reviewer.qualification.suspended", current.id);
            return null;
          }
          if (
            status === "verified" &&
            (!subject.roles.includes("content_academic_administrator") ||
              subject.status !== "active" ||
              (current.expiresAt && current.expiresAt <= now))
          )
            throw new Error("Reviewer unavailable.");
          if (status === "revoked" && current.status !== "suspended")
            throw new Error("Suspend first.");
          if (
            status === "verified" &&
            !["pending", "suspended"].includes(current.status)
          )
            throw new Error("Invalid state.");
          const request = await requestApproval(
            {
              ...target(current, status, evidence),
              requesterUserId: actorId,
              subjectUserIds: [subject.userId],
              summary: `${status === "verified" ? "Verify" : "Revoke"} reviewer qualification for ${subject.userId}`,
              reason,
            },
            deps,
          );
          await log("reviewer.qualification.requested", current.id);
          return request.id;
        },
      );
      if (result) await dispatchNotice("approval", result);
      return result
        ? "Submitted for independent approval."
        : "Qualification record updated.";
    },
  });
}

export async function executeReviewerDecision(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const actor = await requireStaffCapability(
        "reviewer_qualifications.manage",
        { sensitive: true },
      );
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        const staff = new StaffMongoRepository(runtime.database, session);
        const approvals = new ApprovalMongoRepository(
          runtime.database,
          session,
        );
        const deps = { ...runtime.approvalDeps, staff, approvals };
        const request = await approvals.findById(
          readFormString(form, "requestId"),
        );
        if (
          request?.requesterUserId !== actor.actorUserId ||
          request.actionType !== "reviewer_qualification_change" ||
          !request.decidedByUserId ||
          !actor.staff
        )
          throw new Error("Approval unavailable.");
        const repo = new ReviewerQualificationMongoRepository(
          runtime.database,
          session,
        );
        const record = await repo.find(request.targetId);
        if (!record) throw new Error("Qualification unavailable.");
        const subject = await staff.findStaffById(record.staffId);
        const status = z.enum(["verified", "revoked"]).parse(request.scope);
        if (
          !subject ||
          !request.subjectUserIds.includes(subject.userId) ||
          (status === "verified" &&
            (subject.status !== "active" ||
              !subject.roles.includes("content_academic_administrator")))
        )
          throw new Error("Subject changed.");
        const evidence = required.parse(request.payload.evidence);
        const approval = await requireApprovedExecution(
          {
            ...target(record, status, evidence),
            approvalRequestId: request.id,
            executorUserId: actor.actorUserId,
          },
          deps,
        );
        await repo.save(
          changeQualification(record, {
            actorId: actor.actorUserId,
            actorStaffId: actor.staff.id,
            subjectUserId: subject.userId,
            status,
            notes: `${request.reason} · ${evidence}`,
            at: new Date(),
            approvedBy: request.decidedByUserId,
          }),
        );
        await markApprovalExecutedRecord(
          approval,
          { executedByUserId: actor.actorUserId },
          deps,
        );
        await audit({
          actorId: actor.actorUserId,
          actorKind: "user",
          action: `reviewer.qualification.${status}`,
          resourceType: "reviewer_qualification",
          resourceId: record.id,
          outcome: "success",
          reason: request.reason,
        });
      });
      return "Qualification decision applied.";
    },
  });
}
