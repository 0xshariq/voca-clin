"use server";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import {
  freshPrivacyActor,
  privacyKinds,
  privacyRequests,
} from "@/server/application/composition/privacy";
import { changeProfileRetention } from "@/server/application/composition/profile-retention";
import { dispatchNotice } from "@/server/application/notifications/events";
import { limitRequest } from "@/server/application/request-limits";
import { pendingNotice } from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import { IdentityMongoUnitOfWork } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/identity-mongo-unit-of-work";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  resolveStaffCapabilities,
  StaffMongoRepository,
} from "@/server/modules/platform-operations";
import { requireStaffCapability, runAdminAction } from "./admin/action-helpers";

export async function requestPrivacyAction(form: FormData) {
  const path = "/learn/settings/privacy";
  const actor = await freshPrivacyActor();
  if (!actor) redirect(path + "?error=reauth");
  const kind = z.enum(privacyKinds).safeParse(form.get("kind"));
  const details = z
    .string()
    .trim()
    .min(1)
    .max(2000)
    .safeParse(form.get("details"));
  if (!kind.success || !details.success) redirect(path + "?error=invalid");
  const runtime = await getPlatformOperationsRuntime();
  await limitRequest("privacy", actor.userId);
  const id = randomUUID();
  await runtime.withAuditTransaction(async (session, audit) => {
    await (await privacyRequests()).insertOne(
      {
        _id: id,
        userId: actor.userId,
        kind: kind.data,
        details: details.data,
        createdAt: new Date(),
        status: "submitted",
        revision: 1,
        notice: pendingNotice(1),
      },
      { session },
    );
    await audit({
      actorId: actor.userId,
      actorKind: "user",
      action: "privacy.request.submitted",
      resourceType: "privacy_request",
      resourceId: id,
      outcome: "success",
      reason: "Authenticated personal data request.",
    });
  });
  await dispatchNotice("privacy", id);
  redirect(path + "?saved=1");
}

export async function processPrivacyAction(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/privacy",
    run: async () => {
      const operation = z
        .enum([
          "assign",
          "triage",
          "review",
          "decline",
          "prepare",
          "requestClosure",
          "requestHold",
          "requestRelease",
          "requestErasure",
          "applyRetention",
          "close",
        ])
        .parse(form.get("operation"));
      const permission =
        operation === "triage" ? "privacy.triage" : "privacy.process";
      const actor = await requireStaffCapability(permission, {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      const id = String(form.get("id"));
      const reason = z
        .string()
        .trim()
        .min(1)
        .max(500)
        .parse(form.get("reason"));
      await runtime.withAuditTransaction(async (session, audit) => {
        const staff = new StaffMongoRepository(runtime.database, session);
        const deps = { ...runtime.approvalDeps, staff };
        const current = await resolveStaffCapabilities(actor.actorUserId, deps);
        const requests = await privacyRequests();
        const item = await requests.findOne(
          { _id: id, revision: Number(form.get("revision")) },
          { session },
        );
        if (
          !current.capabilityCodes.includes(permission) ||
          !item ||
          item.userId === actor.actorUserId ||
          ["declined", "delivered"].includes(item.status)
        )
          throw new Error("Unavailable");
        const change: Record<string, unknown> = {};
        if (
          [
            "requestHold",
            "requestRelease",
            "requestErasure",
            "applyRetention",
          ].includes(operation)
        ) {
          if (item.kind !== "Erasure" || item.status !== "reviewed")
            throw new Error("Review required.");
          const approvals = new ApprovalMongoRepository(
            runtime.database,
            session,
          );
          const dependencies = { ...deps, approvals };
          const stored = item.approvalId
            ? await approvals.findById(item.approvalId)
            : null;
          const executing = operation === "applyRetention";
          const decision = z
            .enum(["hold", "release", "erase"])
            .parse(
              executing
                ? stored?.payload.operation
                : operation === "requestHold"
                  ? "hold"
                  : operation === "requestRelease"
                    ? "release"
                    : "erase",
            );
          const evidence = z
            .string()
            .trim()
            .min(1)
            .max(200)
            .parse(
              executing ? stored?.payload.evidence : form.get("legalReference"),
            );
          const target = {
            actionType: "privacy_fulfilment" as const,
            targetType: "privacy_request",
            targetId: id,
            targetVersion: String(item.revision + (executing ? 0 : 1)),
            scope: "learner_profile",
            payload: { userId: item.userId, operation: decision, evidence },
          };
          if (!executing) {
            if (
              stored &&
              ["pending", "approved"].includes(stored.status) &&
              stored.expiresAt > new Date()
            )
              throw new Error("Pending approval.");
            const approval = await requestApproval(
              {
                ...target,
                summary: `Profile retention: ${decision}`,
                reason,
                requesterUserId: actor.actorUserId,
                subjectUserIds: [item.userId],
              },
              dependencies,
            );
            change.approvalId = approval.id;
          } else {
            if (!stored || stored.requesterUserId !== actor.actorUserId)
              throw new Error("Unavailable");
            const approval = await requireApprovedExecution(
              {
                ...target,
                approvalRequestId: stored.id,
                executorUserId: actor.actorUserId,
              },
              dependencies,
            );
            await changeProfileRetention(runtime.database, session, {
              userId: item.userId,
              actor: actor.actorUserId,
              reason: stored.reason,
              evidence,
              operation: decision,
              at: new Date(),
            });
            await markApprovalExecutedRecord(
              approval,
              { executedByUserId: actor.actorUserId },
              dependencies,
            );
            change.approvalId = null;
            change.response =
              decision === "hold"
                ? "Your profile is subject to a retention exception."
                : decision === "release"
                  ? "The profile retention exception has ended."
                  : "Your learner profile and preferences have been erased.";
            if (decision === "erase") change.status = "delivered";
          }
        } else if (operation === "requestClosure" || operation === "close") {
          if (item.kind !== "Account closure" || item.status !== "reviewed")
            throw new Error("Review required.");
          const approvals = new ApprovalMongoRepository(
            runtime.database,
            session,
          );
          const dependencies = { ...deps, approvals };
          const stored = item.approvalId
            ? await approvals.findById(item.approvalId)
            : null;
          const target = {
            actionType: "privacy_fulfilment" as const,
            targetType: "privacy_request",
            targetId: id,
            targetVersion: String(
              operation === "close" ? item.revision : item.revision + 1,
            ),
            scope: "closure",
            payload: { userId: item.userId, kind: item.kind },
          };
          if (operation === "requestClosure") {
            if (
              stored &&
              ["pending", "approved"].includes(stored.status) &&
              stored.expiresAt > new Date()
            )
              throw new Error("Pending approval.");
            const approval = await requestApproval(
              {
                ...target,
                summary: "Approve account closure",
                requesterUserId: actor.actorUserId,
                reason,
                subjectUserIds: [item.userId],
              },
              dependencies,
            );
            change.approvalId = approval.id;
          } else {
            if (!stored || stored.requesterUserId !== actor.actorUserId)
              throw new Error("Unavailable");
            const approval = await requireApprovedExecution(
              {
                ...target,
                approvalRequestId: stored.id,
                executorUserId: actor.actorUserId,
              },
              dependencies,
            );
            await new IdentityMongoUnitOfWork(runtime.database).closeAccount(
              item.userId,
              new Date(),
              session,
            );
            await markApprovalExecutedRecord(
              approval,
              { executedByUserId: actor.actorUserId },
              dependencies,
            );
            change.status = "delivered";
            change.response =
              "Account closed. Retention reconciliation is pending.";
          }
        } else if (operation === "assign") {
          const assignedTo = String(form.get("assignedTo")).trim();
          const assignee = await resolveStaffCapabilities(assignedTo, deps);
          if (
            !assignee.capabilityCodes.includes("privacy.triage") ||
            assignedTo === item.userId
          )
            throw new Error("Unavailable");
          change.assignedTo = assignedTo;
        } else if (operation === "triage") {
          if (
            item.assignedTo !== actor.actorUserId ||
            item.status !== "submitted"
          )
            throw new Error("Unavailable");
          change.status = "triaged";
        } else if (operation === "prepare") {
          if (item.kind !== "Export") throw new Error("Unavailable");
          change.status = "ready";
          change.readyUntil = new Date(Date.now() + 86400000);
          change.response =
            "Your profile export is ready for a single download.";
        } else {
          change.status = operation === "decline" ? "declined" : "reviewed";
          change.response = reason;
        }
        if (
          operation !== "assign" &&
          operation !== "triage" &&
          !operation.startsWith("request")
        )
          change.notice = pendingNotice(item.revision + 1);
        const saved = await requests.updateOne(
          { _id: id, revision: item.revision },
          { $set: change, $inc: { revision: 1 } },
          { session },
        );
        if (!saved.matchedCount) throw new Error("Changed");
        await audit({
          actorId: actor.actorUserId,
          actorKind: "user",
          action: "privacy.request." + operation,
          resourceType: "privacy_request",
          resourceId: id,
          outcome: "success",
          reason,
        });
      });
      await dispatchNotice("privacy", id);
      return "Privacy request updated.";
    },
  });
}
