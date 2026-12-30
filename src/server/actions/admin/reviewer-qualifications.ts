"use server";
import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { requireOperationalAudit } from "../../application/composition/audit-oversight";
import { getPlatformOperationsRuntime } from "../../application/composition/platform-operations";
import { dispatchNotice } from "../../application/notifications/events";
import { pendingNotice } from "../../infrastructure/persistence/mongodb/notice-delivery";
import {
  changeQualification,
  createReviewerQualification,
  type ReviewerQualification,
  reviewerDomains,
} from "../../modules/governance";
import { validateSuccessor } from "../../modules/governance/domain/review/reviewer-qualification";
import { ContentRegistryMongoRepository } from "../../modules/governance/infrastructure/persistence/mongodb/content-registry-mongo-repository";
import { ReviewerQualificationMongoRepository } from "../../modules/governance/infrastructure/persistence/mongodb/reviewer-qualification-mongo-repository";
import {
  ApprovalMongoRepository,
  createWorkItem,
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
      ...(record.predecessor ? { predecessor: record.predecessor } : {}),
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
          const current = ["create", "renew", "expand"].includes(operation)
            ? null
            : await repo.find(readFormString(form, "id"));
          const subject = await staff.findStaffById(
            current?.staffId ?? readFormString(form, "staffId"),
          );
          if (
            !subject ||
            subject.userId === actorId ||
            (!["create", "renew", "expand"].includes(operation) && !current)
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
            const predecessor =
              operation === "create"
                ? null
                : await repo.find(readFormString(form, "predecessor"));
            if (operation !== "create" && !predecessor)
              throw new Error("Predecessor required");
            const record = createReviewerQualification(
              {
                id: randomUUID(),
                staffId: subject.id,
                ...(predecessor
                  ? {
                      predecessor: {
                        id: predecessor.id,
                        revision: predecessor.revision,
                        operation: z.enum(["renew", "expand"]).parse(operation),
                      },
                    }
                  : {}),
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
            if (predecessor) validateSuccessor(predecessor, record, now);
            await repo.create(record);
            await log("reviewer.qualification.created", record.id);
            return null;
          }
          if (
            current.supersededBy ||
            String(current.revision) !== readFormString(form, "revision")
          )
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
        if (
          record.predecessor &&
          record.status === "pending" &&
          status === "verified"
        ) {
          const previous = await repo.find(record.predecessor.id);
          if (!previous) throw new Error("Predecessor unavailable");
          validateSuccessor(previous, record, new Date());
          await repo.supersede(previous, record);
        }
        if (status === "revoked") {
          const key = "reassessment:" + record.id;
          const item = createWorkItem({
            id: key,
            title: "Reassess historical reviews for qualification " + record.id,
            queue: "governance",
            priority: "P1",
            sourceEventKey: key,
            createdByUserId: actor.actorUserId,
            createdAt: new Date(),
          });
          await runtime.database
            .collection<{ _id: string } & Record<string, unknown>>(
              "vc_operational_work_items",
            )
            .insertOne(
              { _id: key, ...item, notice: pendingNotice(item.revision) },
              { session },
            );
        }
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

export async function recordExternalReview(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const actor = await requireStaffCapability("content.governance", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      const contentId = required.parse(form.get("contentId"));
      const versionId = required.parse(form.get("versionId"));
      const expertise = z.enum(reviewerDomains).parse(form.get("expertise"));
      const reason = required.parse(form.get("reason"));
      await runtime.withAuditTransaction(async (session, audit) => {
        const staff = new StaffMongoRepository(runtime.database, session);
        const resolved = await resolveStaffCapabilities(actor.actorUserId, {
          ...runtime.approvalDeps,
          staff,
        });
        if (
          !resolved.staff?.roles.includes("content_academic_administrator") ||
          !resolved.capabilityCodes.includes("content.governance")
        )
          throw new Error("Unauthorized");
        const record = await new ContentRegistryMongoRepository(
          runtime.database,
          session,
        ).findById(contentId);
        if (
          !record?.currentVersion ||
          record.currentVersion.versionId !== versionId ||
          record.createdByUserId === actor.actorUserId ||
          (expertise !== "content-rights" && record.reviewDomain !== expertise)
        )
          throw new Error("Independent exact-version review required");
        const repo = new ReviewerQualificationMongoRepository(
          runtime.database,
          session,
        );
        const validatedAt = new Date();
        const qualification = await repo.verify(
          resolved.staff.id,
          expertise,
          validatedAt,
        );
        const id = randomUUID();
        await repo.recordExternalEvidence({
          id,
          version: record.currentVersion,
          expertise,
          reviewerIdentityReference: required.parse(form.get("identity")),
          companyVerificationReference: required.parse(
            form.get("verification"),
          ),
          evidenceReference: required.parse(form.get("evidence")),
          validatedByUserId: actor.actorUserId,
          validatedAt,
          qualification,
        });
        await audit({
          actorKind: "user",
          actorId: actor.actorUserId,
          action: "reviewer.external_evidence.recorded",
          resourceId: id,
          resourceType: "external_review",
          reason,
          outcome: "success",
        });
      });
      return "External evidence recorded for this version.";
    },
  });
}

export async function recordReassessment(form: FormData) {
  await runAdminAction({
    returnTo: path,
    run: async () => {
      const actor = await requireStaffCapability("content.governance", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      const id = required.parse(form.get("id"));
      const source = z
        .enum([
          "governance_content_reviews",
          "governance_content_permissions",
          "governance_review_snapshots",
          "governance_approval_review_snapshots",
          "governance_external_review_evidence",
        ])
        .parse(form.get("source"));
      const reference = required.parse(form.get("reference"));
      const reason = required.parse(form.get("reason"));
      const outcome = z
        .enum(["confirmed", "escalated"])
        .parse(form.get("outcome"));
      await runtime.withAuditTransaction(async (session, audit) => {
        const db = runtime.database;
        const staff = new StaffMongoRepository(db, session);
        const current = await resolveStaffCapabilities(actor.actorUserId, {
          ...runtime.approvalDeps,
          staff,
        });
        if (
          !current.staff?.roles.includes("content_academic_administrator") ||
          !current.capabilityCodes.includes("content.governance")
        )
          throw new Error("Academic authority required");
        const repo = new ReviewerQualificationMongoRepository(db, session);
        const previous = await repo.find(id);
        if (
          previous?.status !== "revoked" ||
          previous.staffId === current.staff.id
        )
          throw new Error("Independent reassessment required");
        const row = await db
          .collection<{
            _id: string | ObjectId;
            expertise?: string;
            contentId: string;
          }>(source)
          .findOne(
            {
              _id:
                source === "governance_content_reviews" ||
                source === "governance_content_permissions"
                  ? new ObjectId(reference)
                  : reference,
              "qualification.qualificationId": id,
            },
            { session },
          );
        if (!row) throw new Error("Decision unavailable");
        const domain =
          source === "governance_content_permissions"
            ? "content-rights"
            : source === "governance_external_review_evidence"
              ? row.expertise
              : source === "governance_content_reviews"
                ? (
                    await new ContentRegistryMongoRepository(
                      db,
                      session,
                    ).findById(row.contentId)
                  )?.reviewDomain
                : (
                    await new ApprovalMongoRepository(db, session).findById(
                      reference,
                    )
                  )?.payload.domain;
        const expertise = z.enum(reviewerDomains).parse(domain);
        const at = new Date();
        const qualification = await repo.verify(
          current.staff.id,
          expertise,
          at,
        );
        const key = JSON.stringify([source, reference]);
        await db
          .collection<{ _id: string } & Record<string, unknown>>(
            "governance_reassessments",
          )
          .insertOne(
            {
              _id: key,
              source,
              reference,
              previousId: id,
              qualification,
              actorId: actor.actorUserId,
              at,
              reason,
              outcome,
            },
            { session },
          );
        if (outcome === "escalated") {
          const work = createWorkItem({
            id: "corrective:" + reference,
            title: "Review corrective action for " + reference,
            queue: "governance",
            priority: "P1",
            sourceEventKey: key,
            createdByUserId: actor.actorUserId,
            createdAt: at,
          });
          await db
            .collection<{ _id: string } & Record<string, unknown>>(
              "vc_operational_work_items",
            )
            .insertOne(
              { _id: work.id, ...work, notice: pendingNotice(work.revision) },
              { session },
            );
        }
        await audit({
          actorId: actor.actorUserId,
          actorKind: "user",
          action: "reviewer.reassessment." + outcome,
          resourceType: "reviewer_qualification",
          resourceId: id,
          outcome: "success",
          reason,
        });
      });
      return "Reassessment recorded.";
    },
  });
}
