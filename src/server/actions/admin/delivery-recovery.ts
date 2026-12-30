"use server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import {
  dispatchNotice,
  notifyAssignment,
} from "@/server/application/notifications/events";
import type { Delivery } from "@/server/infrastructure/integrations/email/send-email";
import { noticeSources } from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import { requireStaffCapability, runAdminAction } from "./action-helpers";

export async function recoverDelivery(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/settings",
    run: async () => {
      const actor = await requireStaffCapability("delivery.recover", {
        sensitive: true,
      });
      if (!actor.staff?.roles.includes("platform_administrator"))
        throw new Error("Forbidden");
      const id = z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .parse(form.get("id"));
      const decision = z
        .enum(["accepted", "delivered", "failed", "retry"])
        .parse(form.get("decision"));
      const evidence = z
        .string()
        .trim()
        .min(1)
        .max(300)
        .parse(form.get("evidence"));
      const runtime = await getPlatformOperationsRuntime();
      const recovery = await runtime.withAuditTransaction(
        async (session, audit) => {
          const records = runtime.database.collection<Delivery>(
            "vc_transactional_email",
          );
          const item = await records.findOne({ _id: id }, { session });
          if (
            !item ||
            !["pending", "uncertain", "accepted", "failed", "retry"].includes(
              item.status,
            )
          )
            throw new Error("Unavailable");
          const at = new Date();
          if (
            item.status === "pending" &&
            +at - +(item.updatedAt ?? item.createdAt) < 120000
          )
            throw new Error("Delivery in progress");
          if (
            item.status === "accepted" &&
            decision !== "delivered" &&
            decision !== "failed"
          )
            throw new Error("Already accepted");
          if (item.status === "failed" && decision !== "retry")
            throw new Error("Unavailable");
          let assignment: { organizationId: string; id: string } | undefined;
          if (decision === "retry") {
            const source = item.source;
            if (
              !source ||
              !["retry", "failed"].includes(item.status) ||
              item.attempts >= 5 ||
              (item.nextAttempt && item.nextAttempt > at)
            )
              throw new Error("Confirm provider failure first.");
            if (source.kind === "assignment") {
              const job = await runtime.database
                .collection<{
                  _id: string;
                  revision: number;
                  organizationId: string;
                  assignmentId: string;
                  state: string;
                }>("assignment_outbox")
                .findOneAndUpdate(
                  {
                    _id: source.id,
                    revision: source.revision,
                    state: { $in: ["completed", "failed", "retry"] },
                  },
                  { $set: { state: "retry", dueAt: at } },
                  { session },
                );
              if (!job) throw new Error("Job unavailable");
              assignment = {
                organizationId: job.organizationId,
                id: job.assignmentId,
              };
            } else {
              const key =
                source.kind === "institutionInvitation"
                  ? new ObjectId(source.id)
                  : source.id;
              const result = await runtime.database
                .collection<{ _id: string | ObjectId }>(
                  noticeSources[source.kind],
                )
                .updateOne(
                  {
                    _id: key,
                    "notice.version": source.revision,
                    "notice.state": { $in: ["completed", "failed", "retry"] },
                  },
                  { $set: { "notice.state": "retry", "notice.dueAt": at } },
                  { session },
                );
              if (!result.matchedCount) throw new Error("Source unavailable");
            }
          }
          const result = await records.updateOne(
            { _id: id, status: item.status, attempts: item.attempts },
            {
              $set: {
                status: decision,
                updatedAt: at,
                ...(decision === "retry" ? { nextAttempt: at } : {}),
              },
            },
            { session },
          );
          if (!result.matchedCount) throw new Error("Delivery changed");
          await audit({
            actorKind: "user",
            actorId: actor.actorUserId,
            action: "email.delivery." + decision,
            resourceType: "transactional_email",
            resourceId: id,
            outcome: "success",
            reason: evidence,
          });
          return { source: item.source, assignment };
        },
      );
      if (decision === "retry" && recovery.source) {
        if (recovery.assignment) await notifyAssignment(recovery.assignment);
        else if (recovery.source.kind !== "assignment")
          await dispatchNotice(recovery.source.kind, recovery.source.id);
      }
      return "Delivery review recorded.";
    },
  });
}

export async function confirmFallback(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/settings",
    run: async () => {
      const verify = form.get("operation") === "verify";
      const actor = await requireStaffCapability(
        verify ? "audit.corrective.verify" : "delivery.recover",
        { sensitive: true },
      );
      if (!verify && !actor.staff?.roles.includes("platform_administrator"))
        throw new Error("Forbidden");
      const id = z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .parse(form.get("id"));
      const evidence = z
        .string()
        .trim()
        .min(1)
        .max(300)
        .parse(form.get("evidence"));
      const runtime = await getPlatformOperationsRuntime();
      await runtime.withAuditTransaction(async (session, audit) => {
        const records = runtime.database.collection<{ _id: string }>(
          "vc_operational_work_items",
        );
        const at = new Date();
        const result = await records.updateOne(
          {
            _id: id,
            "mandatoryDelivery.state": verify ? "recorded" : "pending",
            "mandatoryDelivery.recipientUserId": { $ne: actor.actorUserId },
            ...(verify
              ? { "mandatoryDelivery.recordedBy": { $ne: actor.actorUserId } }
              : {}),
          },
          {
            $set: verify
              ? {
                  "mandatoryDelivery.state": "verified",
                  "mandatoryDelivery.verifiedBy": actor.actorUserId,
                  "mandatoryDelivery.verifiedAt": at,
                }
              : {
                  "mandatoryDelivery.state": "recorded",
                  "mandatoryDelivery.recordedBy": actor.actorUserId,
                  "mandatoryDelivery.recordedAt": at,
                  "mandatoryDelivery.evidence": evidence,
                },
          },
          { session },
        );
        if (!result.matchedCount)
          throw new Error("Unavailable or conflicting delivery review");
        await audit({
          actorId: actor.actorUserId,
          actorKind: "user",
          action: verify
            ? "email.fallback.verified"
            : "email.fallback.recorded",
          resourceType: "work_item",
          resourceId: id,
          reason: evidence,
          outcome: "success",
        });
      });
      return verify
        ? "Fallback independently verified."
        : "Manual communication recorded for independent review.";
    },
  });
}
