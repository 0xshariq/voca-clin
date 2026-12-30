"use server";

import { currentUser } from "@clerk/nextjs/server";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { limitRequest } from "@/server/application/request-limits";
import {
  hasFreshSensitiveReauthentication,
  resolveAuthenticatedActor,
} from "@/server/modules/identity-access";
import {
  ApprovalMongoRepository,
  acceptStaffInvitationByToken,
  addStaffAccessReviewCorrectiveAction,
  assignStaffRoles,
  completeStaffAccessReviewById,
  createStaffInvitationForTarget,
  grantIndividualCapability,
  liftRestrictionById,
  offboardStaffMember,
  openStaffAccessReview,
  recordStaffAccessReviewFindings,
  requestApproval,
  restrictIndividualCapability,
  revokeGrantById,
  revokeStaffInvitationById,
  StaffMongoRepository,
  type StaffRole,
  setStaffMemberStatus,
} from "@/server/modules/platform-operations";
import { requireOperationalAudit } from "../../application/composition/audit-oversight";
import { dispatchNotice } from "../../application/notifications/events";
import { verifiedInvitationRecipient } from "../../application/notifications/invitation-recipient";
import {
  mapAdminActionError,
  readFormDate,
  readFormInt,
  readFormList,
  readFormOptionalString,
  readFormString,
  requireStaffCapability,
  runAdminAction,
  safeAdminReturnPath,
} from "./action-helpers";

type Runtime = Awaited<ReturnType<typeof getPlatformOperationsRuntime>>;
async function auditedStaff<T>(
  runtime: Runtime,
  run: (
    deps: Runtime["staffDeps"],
    audit: (entry: Parameters<Runtime["recordAudit"]>[0]) => Promise<unknown>,
  ) => Promise<T>,
) {
  return runtime.withAuditTransaction(async (session, audit) => {
    const repository = new StaffMongoRepository(runtime.database, session);
    const approvals = new ApprovalMongoRepository(runtime.database, session);
    return run({ ...runtime.staffDeps, repository, approvals }, audit);
  });
}

export type InvitationActionState = Readonly<{
  status: "idle" | "created" | "error";
  message?: string;
  invitationLink?: string;
}>;

/**
 * One-time invitation creation. The raw token is returned once to the
 * authorized inviter for out-of-band sharing and only its SHA-256 hash is
 * stored; possessing the link never grants authority without the matching
 * verified identity.
 */
export async function createStaffInvitationAction(
  _previous: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  try {
    const context = await requireStaffCapability("staff.manage", {
      sensitive: true,
    });
    if (context.outcome.status !== "authorized") {
      return { status: "error", message: "Not authorized." };
    }
    const runtime = await getPlatformOperationsRuntime();
    await limitRequest("staffInvite", context.actorUserId);
    const intendedUserId = await verifiedInvitationRecipient(
      readFormString(formData, "intendedEmail"),
    );
    if (!intendedUserId)
      return {
        status: "error",
        message: "A verified recipient account is required.",
      };
    const { invitation, token } = await auditedStaff(
      runtime,
      async (deps, audit) => {
        const { invitation, token } = await createStaffInvitationForTarget(
          {
            intendedUserId,
            intendedEmail: readFormString(formData, "intendedEmail"),
            roles: readFormList(formData, "roles") as StaffRole[],
            reason: readFormString(formData, "reason"),
            actorUserId: context.actorUserId,
          },
          deps,
        );
        await audit({
          actorId: context.actorUserId,
          actorKind: "user",
          action: "staff.invitation.created",
          resourceType: "staff_invitation",
          resourceId: invitation.id,
          outcome: "success",
          reason: `Pending staff invitation created for ${invitation.roles.join(", ")}.`,
        });
        return { invitation, token };
      },
    );
    await dispatchNotice("staffInvitation", invitation.id);
    return {
      status: "created",
      message: `Pending invitation created for ${invitation.intendedEmail}. Share this single-use link out of band; it expires ${invitation.expiresAt.toISOString()}.`,
      invitationLink: `/admin/invitations/accept?token=${token}`,
    };
  } catch (error) {
    return { status: "error", message: mapAdminActionError(error) };
  }
}

export async function revokeStaffInvitationAction(formData: FormData) {
  const fallback = "/admin/users";
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, fallback),
    run: async () => {
      const context = await requireStaffCapability("staff.manage", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      await auditedStaff(runtime, async (deps, audit) => {
        const invitation = await revokeStaffInvitationById(
          {
            invitationId: readFormString(formData, "invitationId"),
            reason: readFormString(formData, "reason"),
            actorUserId: context.actorUserId,
          },
          deps,
        );
        await audit({
          actorId: context.actorUserId,
          actorKind: "user",
          action: "staff.invitation.revoked",
          resourceType: "staff_invitation",
          resourceId: invitation.id,
          outcome: "success",
          reason: `Staff invitation revoked: ${invitation.revokedReason}`,
        });
        return invitation;
      });
      return "The staff invitation was revoked.";
    },
  });
}

export async function assignStaffRolesAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/users"),
    run: async () => {
      const context = await requireStaffCapability("staff.manage", {
        sensitive: true,
      });
      const actorUserId = context.actorUserId;
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        const approvals = new ApprovalMongoRepository(
          runtime.database,
          session,
        );
        const staff = new StaffMongoRepository(runtime.database, session);
        const staffDeps = {
          ...runtime.staffDeps,
          repository: staff,
          approvals,
        };
        const staffId = readFormString(formData, "staffId");
        const roles = readFormList(formData, "roles") as StaffRole[];
        if (formData.get("requestRoleApproval") === "yes") {
          const member = await staff.findStaffById(staffId);
          if (!member || member.userId === actorUserId)
            throw new Error("Unavailable");
          const reason = readFormString(formData, "reason");
          const approval = await requestApproval(
            {
              actionType: "staff_owner_admin_change",
              targetType: "staff_member",
              targetId: member.id,
              targetVersion: null,
              scope: "staff-roles",
              payload: {
                staffId: member.id,
                staffUserId: member.userId,
                previousRoles: [...member.roles].sort(),
                nextRoles: [...roles].sort(),
                reason,
              },
              summary: "Protected staff role change",
              reason,
              requesterUserId: actorUserId,
              subjectUserIds: [member.userId],
            },
            { ...staffDeps, staff },
          );
          await audit({
            actorId: actorUserId,
            actorKind: "user",
            action: "staff.role.requested",
            resourceType: "approval_request",
            resourceId: approval.id,
            outcome: "success",
            reason,
          });
          return;
        }
        const updated = await assignStaffRoles(
          {
            staffId,
            roles,
            reason: readFormString(formData, "reason"),
            actorUserId,
            approvalRequestId: readFormOptionalString(
              formData,
              "approvalRequestId",
            ),
          },
          staffDeps,
        );
        const privileged =
          updated.roles.includes("platform_owner") ||
          updated.roles.includes("platform_administrator");
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: privileged
            ? "staff.role.protected-changed"
            : "staff.role.changed",
          resourceType: "staff_member",
          resourceId: updated.id,
          outcome: "success",
          reason: `Staff roles set to ${updated.roles.join(", ") || "none"}.`,
        });
      });
      return formData.get("requestRoleApproval") === "yes"
        ? "Independent approval requested."
        : "Staff roles were updated.";
    },
  });
}

export async function setStaffStatusAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/users"),
    run: async () => {
      const context = await requireStaffCapability("staff.manage", {
        sensitive: true,
      });
      const actorUserId = context.actorUserId;
      const runtime = await getPlatformOperationsRuntime();
      const status = readFormString(formData, "status");
      if (status !== "active" && status !== "suspended") {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "The requested staff status is not approved.",
        );
      }
      const updated = await auditedStaff(runtime, async (deps, audit) => {
        const updated = await setStaffMemberStatus(
          {
            staffId: readFormString(formData, "staffId"),
            status,
            reason: readFormString(formData, "reason"),
            actorUserId,
            approvalRequestId: readFormOptionalString(
              formData,
              "approvalRequestId",
            ),
          },
          deps,
        );
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: "staff.status.changed",
          resourceType: "staff_member",
          resourceId: updated.id,
          outcome: "success",
          reason: `Staff status changed to ${updated.status}.`,
        });
        return updated;
      });
      return `Staff status set to ${updated.status}.`;
    },
  });
}

export async function offboardStaffMemberAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/users"),
    run: async () => {
      const context = await requireStaffCapability("staff.manage", {
        sensitive: true,
      });
      const actorUserId = context.actorUserId;
      const runtime = await getPlatformOperationsRuntime();
      const result = await auditedStaff(runtime, async (deps, audit) => {
        const result = await offboardStaffMember(
          {
            staffId: readFormString(formData, "staffId"),
            reason: readFormString(formData, "reason"),
            actorUserId,
            approvalRequestId: readFormOptionalString(
              formData,
              "approvalRequestId",
            ),
          },
          deps,
        );
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: "staff.offboarded",
          resourceType: "staff_member",
          resourceId: result.staffMember.id,
          outcome: "success",
          reason: `Staff offboarded; ${result.revokedGrants.length} grant(s) terminated; session revocation: ${result.sessionRevocation}.`,
        });
        return result;
      });
      return `Staff member offboarded. Session revocation: ${result.sessionRevocation}.`;
    },
  });
}

export async function grantIndividualCapabilityAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/users"),
    run: async () => {
      const context = await requireStaffCapability("staff.manage", {
        sensitive: true,
      });
      const actorUserId = context.actorUserId;
      const expiresAt = readFormDate(formData, "expiresAt");
      if (!expiresAt) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Individual grants require an expiration.",
        );
      }
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      const requestId = await runtime.withAuditTransaction(
        async (session, audit) => {
          const approvals = new ApprovalMongoRepository(
            runtime.database,
            session,
          );
          const staff = new StaffMongoRepository(runtime.database, session);
          const staffDeps = {
            ...runtime.staffDeps,
            repository: staff,
            approvals,
          };
          const code = readFormString(formData, "code");
          const targetUserId = readFormString(formData, "targetUserId");
          if (
            code === "reviewer_qualifications.manage" &&
            !readFormOptionalString(formData, "approvalRequestId")
          ) {
            const target = await staff.findByUserId(targetUserId);
            const reason = readFormString(formData, "reason").trim();
            if (
              !target ||
              target.status !== "active" ||
              target.userId === actorUserId ||
              !target.roles.some(
                (role) =>
                  role === "platform_owner" ||
                  role === "platform_administrator",
              ) ||
              !reason ||
              expiresAt <= new Date() ||
              expiresAt.getTime() - Date.now() > 30 * 86400000
            )
              throw new Error("Invalid designation.");
            const request = await requestApproval(
              {
                actionType: "staff_high_impact_grant_or_restriction",
                targetType: "staff_grant",
                targetId: `${targetUserId}:${code}`,
                targetVersion: null,
                scope: "platform",
                payload: {
                  targetUserId,
                  code,
                  capability: "write",
                  scope: "platform",
                  expiresAt: expiresAt.toISOString(),
                  reason,
                },
                requesterUserId: actorUserId,
                subjectUserIds: [targetUserId],
                reason,
                summary: "Designate reviewer qualification manager",
              },
              { ...runtime.approvalDeps, approvals, staff },
            );
            await audit({
              actorId: actorUserId,
              actorKind: "user",
              action: "staff.grant.requested",
              resourceType: "approval_request",
              resourceId: request.id,
              outcome: "success",
              reason,
            });
            return request.id;
          }
          const grant = await grantIndividualCapability(
            {
              targetUserId: readFormString(formData, "targetUserId"),
              code: readFormString(formData, "code"),
              scope: readFormString(formData, "scope") || "platform",
              reason: readFormString(formData, "reason"),
              expiresAt,
              actorUserId,
              approvalRequestId: readFormOptionalString(
                formData,
                "approvalRequestId",
              ),
            },
            staffDeps,
          );
          await audit({
            actorId: actorUserId,
            actorKind: "user",
            action: "staff.grant.added",
            resourceType: "staff_grant",
            resourceId: grant.id,
            outcome: "success",
            reason: `Individual capability ${grant.code} granted with expiration.`,
          });
          return null;
        },
      );
      if (requestId) {
        await dispatchNotice("approval", requestId);
        return "Designation sent to the Approval Center.";
      }
      return "The individual grant was recorded.";
    },
  });
}

export async function revokeGrantAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/users"),
    run: async () => {
      const context = await requireStaffCapability("staff.manage", {
        sensitive: true,
      });
      const actorUserId = context.actorUserId;
      const runtime = await getPlatformOperationsRuntime();
      await auditedStaff(runtime, async (deps, audit) => {
        const grant = await revokeGrantById(
          {
            grantId: readFormString(formData, "grantId"),
            reason: readFormString(formData, "reason"),
            actorUserId,
          },
          deps,
        );
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: "staff.grant.revoked",
          resourceType: "staff_grant",
          resourceId: grant.id,
          outcome: "success",
          reason: "Individual grant revoked.",
        });
        return grant;
      });
      return "The individual grant was revoked.";
    },
  });
}

export async function restrictIndividualCapabilityAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/users"),
    run: async () => {
      const context = await requireStaffCapability("staff.manage", {
        sensitive: true,
      });
      const actorUserId = context.actorUserId;
      const runtime = await getPlatformOperationsRuntime();
      await auditedStaff(runtime, async (deps, audit) => {
        const restriction = await restrictIndividualCapability(
          {
            targetUserId: readFormString(formData, "targetUserId"),
            code: readFormString(formData, "code"),
            scope: readFormString(formData, "scope") || "platform",
            reason: readFormString(formData, "reason"),
            expiresAt: readFormDate(formData, "expiresAt"),
            actorUserId,
          },
          deps,
        );
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: "staff.restriction.added",
          resourceType: "staff_restriction",
          resourceId: restriction.id,
          outcome: "success",
          reason: `Individual restriction recorded for ${restriction.code}.`,
        });
        return restriction;
      });
      return "The individual restriction was recorded and applies immediately.";
    },
  });
}

export async function liftRestrictionAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/users"),
    run: async () => {
      const context = await requireStaffCapability("staff.manage", {
        sensitive: true,
      });
      const actorUserId = context.actorUserId;
      await requireOperationalAudit();
      const runtime = await getPlatformOperationsRuntime();
      await auditedStaff(runtime, async (deps, audit) => {
        const restriction = await liftRestrictionById(
          {
            restrictionId: readFormString(formData, "restrictionId"),
            actorUserId,
          },
          deps,
        );
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: "staff.restriction.lifted",
          resourceType: "staff_restriction",
          resourceId: restriction.id,
          outcome: "success",
          reason: "Individual restriction lifted.",
        });
        return restriction;
      });
      return "The individual restriction was lifted.";
    },
  });
}

export async function openAccessReviewAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings/staff"),
    run: async () => {
      const context = await requireStaffCapability("access_review.manage");
      const actorUserId = context.actorUserId;
      const quarter = readFormString(formData, "periodQuarter");
      const year =
        readFormInt(formData, "periodYear") ?? new Date().getUTCFullYear();
      if (!["Q1", "Q2", "Q3", "Q4"].includes(quarter)) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          "Choose an approved review quarter.",
        );
      }
      const runtime = await getPlatformOperationsRuntime();
      await auditedStaff(runtime, async (deps, audit) => {
        const review = await openStaffAccessReview(
          {
            title: readFormString(formData, "title"),
            periodQuarter: quarter as "Q1" | "Q2" | "Q3" | "Q4",
            periodYear: year,
            dueAt: readFormDate(formData, "dueAt"),
            actorUserId,
          },
          deps,
        );
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: "access_review.opened",
          resourceType: "staff_access_review",
          resourceId: review.id,
          outcome: "success",
          reason: `Staff access review opened for ${review.periodQuarter} ${review.periodYear}.`,
        });
        return review;
      });
      return "The staff access review was opened.";
    },
  });
}

export async function recordAccessReviewFindingsAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings/staff"),
    run: async () => {
      const context = await requireStaffCapability("access_review.manage");
      const actorUserId = context.actorUserId;
      const runtime = await getPlatformOperationsRuntime();
      await auditedStaff(runtime, async (deps, audit) => {
        const review = await recordStaffAccessReviewFindings(
          {
            reviewId: readFormString(formData, "reviewId"),
            findings: readFormString(formData, "findings"),
            actorUserId,
          },
          deps,
        );
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: "access_review.findings.recorded",
          resourceType: "staff_access_review",
          resourceId: review.id,
          outcome: "success",
          reason: "Access review findings recorded.",
        });
        return review;
      });
      return "Access review findings were recorded.";
    },
  });
}

export async function addAccessReviewCorrectiveActionAction(
  formData: FormData,
) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings/staff"),
    run: async () => {
      const context = await requireStaffCapability("access_review.manage");
      const actorUserId = context.actorUserId;
      const runtime = await getPlatformOperationsRuntime();
      await auditedStaff(runtime, async (deps, audit) => {
        const review = await addStaffAccessReviewCorrectiveAction(
          {
            reviewId: readFormString(formData, "reviewId"),
            description: readFormString(formData, "description"),
            actorUserId,
          },
          deps,
        );
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: "access_review.corrective-action.recorded",
          resourceType: "staff_access_review",
          resourceId: review.id,
          outcome: "success",
          reason: "Access review corrective action recorded.",
        });
        return review;
      });
      return "The corrective action was recorded.";
    },
  });
}

export async function completeAccessReviewAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin/settings/staff"),
    run: async () => {
      const context = await requireStaffCapability("access_review.manage");
      const actorUserId = context.actorUserId;
      const runtime = await getPlatformOperationsRuntime();
      await auditedStaff(runtime, async (deps, audit) => {
        const review = await completeStaffAccessReviewById(
          {
            reviewId: readFormString(formData, "reviewId"),
            actorUserId,
          },
          deps,
        );
        await audit({
          actorId: actorUserId,
          actorKind: "user",
          action: "access_review.completed",
          resourceType: "staff_access_review",
          resourceId: review.id,
          outcome: "success",
          reason: "Access review completed.",
        });
        return review;
      });
      return "The access review was completed.";
    },
  });
}

export async function acceptStaffInvitationAction(formData: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(formData, "/admin"),
    run: async () => {
      if (formData.get("adult") !== "yes")
        throw new Error("Age confirmation required.");
      const [identityRuntime] = await Promise.all([getIdentityAccessRuntime()]);
      const actor = await resolveAuthenticatedActor(identityRuntime);
      if (!actor) {
        throw new ApplicationError(
          applicationErrorCodes.unauthenticated,
          "Sign in with the intended staff identity to accept the invitation.",
        );
      }
      if (!hasFreshSensitiveReauthentication(actor))
        throw new Error("Fresh approved MFA required.");
      const user = await currentUser();
      const verifiedEmail =
        user?.emailAddresses.find(
          (address) =>
            address.id === user.primaryEmailAddressId &&
            address.verification?.status === "verified",
        )?.emailAddress ?? null;
      const runtime = await getPlatformOperationsRuntime();
      await auditedStaff(runtime, async (deps, audit) => {
        const result = await acceptStaffInvitationByToken(
          {
            token: readFormString(formData, "token"),
            verifiedEmail,
            userId: actor.userId,
          },
          deps,
        );
        await audit({
          actorId: actor.userId,
          actorKind: "user",
          action: "staff.invitation.accepted",
          resourceType: "staff_member",
          resourceId: result.staffMember.id,
          outcome: "success",
          reason:
            "Pending staff invitation activated for the verified recipient.",
        });
        return result;
      });
      return "Your staff access has been activated. Open Platform Operations to continue.";
    },
  });
}
