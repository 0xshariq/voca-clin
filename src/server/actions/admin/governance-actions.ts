"use server";

import { z } from "zod";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { limitRequest } from "@/server/application/request-limits";
import {
  decideApproval,
  decidePrivilegedLearnerDataAccess,
  executePrivilegedLearnerDataAccessGrant,
  invokeEmergencyAccess,
  requestPrivilegedLearnerDataAccess,
  reviewEmergencyAccessById,
  revokeEmergencyAccessById,
  revokePrivilegedAccessGrantById,
} from "@/server/modules/platform-operations";
import { requireOperationalAudit } from "../../application/composition/audit-oversight";
import { dispatchNotice } from "../../application/notifications/events";
import { academicDomains } from "../../modules/governance";
import { ReviewerQualificationMongoRepository } from "../../modules/governance/infrastructure/persistence/mongodb/reviewer-qualification-mongo-repository";
import {
  readFormInt,
  readFormOptionalString,
  readFormString,
  requireStaffCapability,
  runAdminAction,
  safeAdminReturnPath,
} from "./action-helpers";

export async function decideApprovalRequestAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/approvals"),
    run: async () => {
      const context = await requireStaffCapability("approvals.read", {
        sensitive: true,
      });
      await limitRequest("decision", context.actorUserId);
      const decision = readFormString(formData, "decision");
      if (decision !== "approved" && decision !== "rejected") {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose approve or reject.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const request = await runtime.withPrivilegedTransaction(
        async (deps, audit, session) => {
          const requestId = readFormString(formData, "requestId");
          const stored = await deps.approvals.findById(requestId);
          if (
            decision === "approved" &&
            stored &&
            [
              "content_rights_activation",
              "competency_change",
              "reference_data_change",
            ].includes(stored.actionType)
          ) {
            const reviewer = await deps.staff.findByUserId(context.actorUserId);
            if (
              !reviewer?.roles.includes("content_academic_administrator") ||
              reviewer.status !== "active"
            )
              throw new Error("Qualified reviewer required.");
            const domain =
              stored.actionType === "content_rights_activation"
                ? "content-rights"
                : z.enum(academicDomains).parse(stored.payload.domain);
            const qualificationId =
              stored.actionType === "content_rights_activation"
                ? undefined
                : z
                    .string()
                    .min(1)
                    .parse(
                      stored.payload.reviewerId ??
                        stored.payload.reviewReference,
                    );
            const qualification =
              await new ReviewerQualificationMongoRepository(
                runtime.database,
                session,
              ).verify(reviewer.id, domain, new Date(), qualificationId);
            await runtime.database
              .collection<{ _id: string; qualification: typeof qualification }>(
                "governance_approval_review_snapshots",
              )
              .insertOne({ _id: stored.id, qualification }, { session });
          }
          const decide =
            stored?.actionType === "privileged_learner_data_access"
              ? decidePrivilegedLearnerDataAccess
              : decideApproval;
          const request = await decide(
            {
              requestId,
              decision,
              approverUserId: context.actorUserId,
              note: readFormOptionalString(formData, "note") ?? undefined,
            },
            deps,
          );
          await audit({
            actorId: context.actorUserId,
            actorKind: "user",
            action: `approval.${request.status}`,
            resourceType: "approval_request",
            resourceId: request.id,
            outcome: "success",
            reason: `Approval request ${request.status} for ${request.actionType}.`,
          });
          return request;
        },
      );
      await dispatchNotice("approval", request.id);
      return `Approval request ${request.status}.`;
    },
  });
}

export async function requestPrivilegedAccessAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/approvals"),
    run: async () => {
      const context = await requireStaffCapability(
        "privileged_access.request",
        { sensitive: true },
      );
      await limitRequest("access", context.actorUserId);
      const category = readFormString(formData, "category");
      const hours = readFormInt(formData, "durationHours") ?? 1;
      if (!["B", "C", "D", "E"].includes(category)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved learner-data category.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const request = await runtime.withPrivilegedTransaction(
        async (deps, audit) => {
          const { request } = await requestPrivilegedLearnerDataAccess(
            {
              requestedByUserId: context.actorUserId,
              target: {
                learnerUserId: readFormString(formData, "learnerUserId").trim(),
                organizationId: readFormOptionalString(
                  formData,
                  "organizationId",
                ),
                resourceId: readFormString(formData, "resourceId").trim(),
              },
              recipientUserId: readFormString(formData, "recipientUserId"),
              category: category as "A" | "B" | "C" | "D" | "E" | "F",
              caseId: readFormOptionalString(formData, "caseId"),
              durationMs: Math.max(1, hours) * 60 * 60 * 1000,
              reason: readFormString(formData, "reason"),
            },
            deps,
          );
          await audit({
            actorId: context.actorUserId,
            actorKind: "user",
            action: "privileged_access.requested",
            resourceType: "approval_request",
            resourceId: request.id,
            outcome: "success",
            reason: `Privileged access requested for Category ${category}.`,
          });
          return request;
        },
      );
      await dispatchNotice("approval", request.id);
      return "Privileged access request submitted for independent approval.";
    },
  });
}

export async function decidePrivilegedAccessAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/approvals"),
    run: async () => {
      const context = await requireStaffCapability("approvals.read", {
        sensitive: true,
      });
      const decision = readFormString(formData, "decision");
      if (decision !== "approved" && decision !== "rejected") {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose approve or reject.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const request = await runtime.withPrivilegedTransaction(
        async (deps, audit) => {
          const request = await decidePrivilegedLearnerDataAccess(
            {
              requestId: readFormString(formData, "requestId"),
              decision,
              approverUserId: context.actorUserId,
              note: readFormOptionalString(formData, "note") ?? undefined,
            },
            deps,
          );
          await audit({
            actorId: context.actorUserId,
            actorKind: "user",
            action: `approval.${request.status}`,
            resourceType: "approval_request",
            resourceId: request.id,
            outcome: "success",
            reason: `Privileged learner-data access ${request.status}.`,
          });
          return request;
        },
      );
      await dispatchNotice("approval", request.id);
      return `Privileged access request ${request.status}.`;
    },
  });
}

export async function executePrivilegedAccessGrantAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/approvals"),
    run: async () => {
      const context = await requireStaffCapability(
        "privileged_access.request",
        { sensitive: true },
      );
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      return runtime.withPrivilegedTransaction(
        async (privilegedDeps, audit) => {
          const grant = await executePrivilegedLearnerDataAccessGrant(
            {
              approvalRequestId: readFormString(formData, "approvalRequestId"),
              executorUserId: context.actorUserId,
            },
            privilegedDeps,
          );
          await audit({
            actorId: context.actorUserId,
            actorKind: "user",
            action: "privileged_access.granted",
            resourceType: "privileged_access_grant",
            resourceId: grant.id,
            outcome: "success",
            reason: `Privileged learner-data access granted: Category ${grant.category}, view only, expires ${grant.expiresAt.toISOString()}.`,
          });
          await audit({
            actorId: context.actorUserId,
            actorKind: "user",
            action: "approval.executed",
            resourceType: "approval_request",
            resourceId: grant.approvalRequestId,
            outcome: "success",
            reason:
              "Privileged learner-data access approval executed for the named recipient.",
          });
          return "The time-bound privileged access grant is active for the named recipient.";
        },
      );
    },
  });
}

export async function revokePrivilegedAccessGrantAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/approvals"),
    run: async () => {
      const context = await requireStaffCapability("approvals.read", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withPrivilegedTransaction(async (deps, audit) => {
        const grant = await revokePrivilegedAccessGrantById(
          {
            grantId: readFormString(formData, "grantId"),
            revokedByUserId: context.actorUserId,
            reason: readFormString(formData, "reason"),
          },
          deps,
        );
        await audit({
          actorId: context.actorUserId,
          actorKind: "user",
          action: "privileged_access.revoked",
          resourceType: "privileged_access_grant",
          resourceId: grant.id,
          outcome: "success",
          reason: "Privileged learner-data access revoked.",
        });
      });
      return "The privileged access grant was revoked.";
    },
  });
}

export async function invokeEmergencyAccessAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/approvals"),
    run: async () => {
      const context = await requireStaffCapability("emergency_access.invoke", {
        sensitive: true,
      });
      const category = readFormString(formData, "category");
      const minutes = readFormInt(formData, "durationMinutes") ?? 60;
      if (!["B", "C", "D", "E"].includes(category)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved emergency data category (Category F is prohibited).",
        );
      }
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      const invoked = await runtime.withPrivilegedTransaction(
        async (privilegedDeps, audit) => {
          const grant = await invokeEmergencyAccess(
            {
              invokerUserId: context.actorUserId,
              target: {
                learnerUserId: readFormString(formData, "learnerUserId").trim(),
                organizationId: readFormOptionalString(
                  formData,
                  "organizationId",
                ),
                resourceId: readFormString(formData, "resourceId").trim(),
              },
              recipientUserId: readFormString(formData, "recipientUserId"),
              category: category as "A" | "B" | "C" | "D" | "E",
              caseId: readFormOptionalString(formData, "caseId"),
              durationMs: Math.min(Math.max(1, minutes), 240) * 60 * 1000,
              reason: readFormString(formData, "reason"),
              scope: readFormString(formData, "scope"),
            },
            privilegedDeps,
          );
          await audit({
            actorId: context.actorUserId,
            actorKind: "user",
            action: "emergency_access.invoked",
            resourceType: "emergency_access_grant",
            resourceId: grant.id,
            outcome: "success",
            reason: `Emergency access invoked for Category ${grant.category}; retrospective review due ${grant.retrospectiveReview.dueAt.toISOString()}.`,
          });
          return grant;
        },
      );
      await dispatchNotice("emergency", invoked.id);
      return "Emergency access recorded. Independent retrospective review is due within 24 hours.";
    },
  });
}

export async function reviewEmergencyAccessAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/approvals"),
    run: async () => {
      const context = await requireStaffCapability("emergency_access.review", {
        sensitive: true,
      });
      const decision = readFormString(formData, "decision");
      if (!["upheld", "modified", "overturned"].includes(decision)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose the retrospective review outcome.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withPrivilegedTransaction(async (deps, audit) => {
        const grant = await reviewEmergencyAccessById(
          {
            grantId: readFormString(formData, "grantId"),
            reviewerUserId: context.actorUserId,
            decision: decision as "upheld" | "modified" | "overturned",
            notes: readFormString(formData, "notes"),
          },
          deps,
        );
        await audit({
          actorId: context.actorUserId,
          actorKind: "user",
          action: "emergency_access.reviewed",
          resourceType: "emergency_access_grant",
          resourceId: grant.id,
          outcome: "success",
          reason: `Emergency access retrospective review: ${decision}.`,
        });
      });
      return "The retrospective review was recorded.";
    },
  });
}

export async function revokeEmergencyAccessAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/approvals"),
    run: async () => {
      const context = await requireStaffCapability("emergency_access.invoke", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withPrivilegedTransaction(async (deps, audit) => {
        const grant = await revokeEmergencyAccessById(
          {
            grantId: readFormString(formData, "grantId"),
            revokedByUserId: context.actorUserId,
            reason: readFormString(formData, "reason"),
          },
          deps,
        );
        await audit({
          actorId: context.actorUserId,
          actorKind: "user",
          action: "emergency_access.revoked",
          resourceType: "emergency_access_grant",
          resourceId: grant.id,
          outcome: "success",
          reason: "Emergency access revoked.",
        });
      });
      return "The emergency access grant was revoked.";
    },
  });
}

export async function viewProtectedRecord(grantId: string, emergency: boolean) {
  if (
    typeof grantId !== "string" ||
    grantId.length > 160 ||
    typeof emergency !== "boolean"
  )
    return null;
  const { readProtectedRecord } = await import(
    "../../application/composition/protected-reader"
  );
  return readProtectedRecord(grantId, emergency);
}
