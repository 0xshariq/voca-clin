"use server";

import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  ApprovalMongoRepository,
  mapApprovalError,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  StaffMongoRepository,
} from "@/server/modules/platform-operations";
import { requireOperationalAudit } from "../../application/composition/audit-oversight";
import {
  readFormInt,
  readFormString,
  requireStaffCapability,
  runAdminAction,
  safeAdminReturnPath,
} from "./action-helpers";

const credentialStatuses = ["active", "suspended", "revoked"] as const;
type CredentialStatusValue = (typeof credentialStatuses)[number];

export async function requestCredentialStatusChangeAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/credentials"),
    run: async () => {
      const context = await requireStaffCapability("credentials.manage");
      const credentialId = readFormString(formData, "credentialId");
      const to = readFormString(formData, "to");
      const reason = readFormString(formData, "reason");
      const expectedRevision = readFormInt(formData, "expectedRevision");
      if (!credentialStatuses.includes(to as CredentialStatusValue)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved credential status.",
        );
      }
      if (expectedRevision === null || expectedRevision < 0) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "The credential revision is required.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const request = await requestApproval(
        {
          actionType: "credential_status_change",
          summary: `Change VocaClin completion record status to ${to}`,
          reason,
          targetType: "credential",
          targetId: credentialId,
          targetVersion: String(expectedRevision),
          scope: "credential-administration",
          payload: {
            operation: "status_change",
            credentialId,
            expectedRevision,
            to,
            reason,
          },
          requesterUserId: context.actorUserId,
        },
        runtime.approvalDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "credentials.status-change.requested",
        resourceType: "credential",
        resourceId: credentialId,
        outcome: "success",
        reason: "Credential status change requested for independent approval.",
      });
      return `Status change request ${request.id} submitted for independent approval.`;
    },
  });
}

export async function requestCredentialCorrectionAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/credentials"),
    run: async () => {
      const context = await requireStaffCapability("credentials.manage");
      const credentialId = readFormString(formData, "credentialId");
      const displayTitle = readFormString(formData, "displayTitle");
      const reason = readFormString(formData, "reason");
      const expectedRevision = readFormInt(formData, "expectedRevision");
      if (expectedRevision === null || expectedRevision < 0) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "The credential revision is required.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      const request = await requestApproval(
        {
          actionType: "credential_correction",
          summary: "Correct a neutral completion-record display title",
          reason,
          targetType: "credential",
          targetId: credentialId,
          targetVersion: String(expectedRevision),
          scope: "credential-administration",
          payload: {
            operation: "correction",
            credentialId,
            expectedRevision,
            displayTitle,
            reason,
          },
          requesterUserId: context.actorUserId,
        },
        runtime.approvalDeps,
      );
      await runtime.recordAudit({
        actorId: context.actorUserId,
        actorKind: "user",
        action: "credentials.correction.requested",
        resourceType: "credential",
        resourceId: credentialId,
        outcome: "success",
        reason:
          "Credential presentation correction requested for independent approval.",
      });
      return `Correction request ${request.id} submitted for independent approval.`;
    },
  });
}

/**
 * Explicit execution of an approved credential administration request. The
 * Phase 12 credential use cases remain the only writers of credential state
 * and history; the credential module re-checks the staff capability gate.
 */
export async function executeCredentialApprovalAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/approvals"),
    run: async () => {
      const context = await requireStaffCapability("credentials.manage", {
        sensitive: true,
      });
      const approvalRequestId = readFormString(formData, "approvalRequestId");
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        const approvals = new ApprovalMongoRepository(
          runtime.database,
          session,
        );
        const staff = new StaffMongoRepository(runtime.database, session);
        const approvalDeps = { ...runtime.approvalDeps, staff, approvals };
        const request =
          await approvalDeps.approvals.findById(approvalRequestId);
        if (!request) {
          throw new ApplicationError(
            applicationErrorCodes.notFound,
            "The approval request was not found.",
          );
        }
        if (
          request.actionType !== "credential_status_change" &&
          request.actionType !== "credential_correction"
        ) {
          throw new ApplicationError(
            applicationErrorCodes.validation,
            "This approval is not a credential administration request.",
          );
        }
        const payload = request.payload as {
          credentialId?: string;
          expectedRevision?: number;
          to?: CredentialStatusValue;
          displayTitle?: string;
          reason?: string;
        };
        let approval: Awaited<ReturnType<typeof requireApprovedExecution>>;
        try {
          approval = await requireApprovedExecution(
            {
              approvalRequestId,
              executorUserId: context.actorUserId,
              actionType: request.actionType,
              targetType: request.targetType,
              targetId: request.targetId,
              targetVersion: request.targetVersion,
              scope: request.scope,
              payload: request.payload,
            },
            approvalDeps,
          );
        } catch (error) {
          mapApprovalError(error);
        }
        if (
          !payload.credentialId ||
          typeof payload.expectedRevision !== "number" ||
          !payload.reason
        ) {
          throw new ApplicationError(
            applicationErrorCodes.validation,
            "The approved credential payload is incomplete.",
          );
        }
        const credentials = await getCredentialsRuntime(session);
        let auditAction: string;
        let resourceId = payload.credentialId;
        if (request.actionType === "credential_status_change") {
          if (!payload.to || !credentialStatuses.includes(payload.to)) {
            throw new ApplicationError(
              applicationErrorCodes.validation,
              "The approved credential status is invalid.",
            );
          }
          const result = await credentials.changeStatus({
            actorUserId: context.actorUserId,
            credentialId: payload.credentialId,
            expectedRevision: payload.expectedRevision,
            to: payload.to,
            reason: payload.reason,
          });
          resourceId = result.credential.id;
          auditAction = "credentials.status-changed";
        } else {
          if (!payload.displayTitle) {
            throw new ApplicationError(
              applicationErrorCodes.validation,
              "The approved correction has no display title.",
            );
          }
          const result = await credentials.correct({
            actorUserId: context.actorUserId,
            credentialId: payload.credentialId,
            expectedRevision: payload.expectedRevision,
            displayTitle: payload.displayTitle,
            reason: payload.reason,
          });
          resourceId = result.credential.id;
          auditAction = "credentials.corrected";
        }
        await markApprovalExecutedRecord(
          approval,
          { executedByUserId: context.actorUserId },
          approvalDeps,
        );
        await audit({
          actorId: context.actorUserId,
          actorKind: "user",
          action: auditAction,
          resourceType: "credential",
          resourceId,
          outcome: "success",
          reason:
            "Credential administration executed after independent approval; history preserved.",
        });
        await audit({
          actorId: context.actorUserId,
          actorKind: "user",
          action: "approval.executed",
          resourceType: "approval_request",
          resourceId: approval.id,
          outcome: "success",
          reason:
            "Credential administration approval executed and requires review.",
        });
      });
      return "The approved credential administration change was applied.";
    },
  });
}
