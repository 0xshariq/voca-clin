"use server";
import { z } from "zod";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { examStore } from "@/server/modules/examinations";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import { requireStaffCapability, runAdminAction } from "./action-helpers";

const identifier = z.string().trim().min(1).max(128);
export async function recoverWork(form: FormData) {
  await runAdminAction({
    returnTo:
      form.get("operation") === "deadline"
        ? "/admin/settings"
        : "/admin/content",
    run: async () => {
      const operation = z
        .enum(["deadline", "completion", "credential"])
        .parse(form.get("operation"));
      const actor = await requireStaffCapability(
        operation === "deadline" ? "deadlines.recover" : "learning.recover",
        { sensitive: true },
      );
      const id = identifier.parse(form.get("id"));
      const reason = z
        .string()
        .trim()
        .min(1)
        .max(500)
        .parse(form.get("reason"));
      const runtime = await getPlatformOperationsRuntime();
      const auditEntry = {
        actorId: actor.actorUserId,
        actorKind: "user" as const,
        action: `operations.recovery.${operation}`,
        resourceType: operation,
        resourceId: id,
        reason,
      };
      if (operation === "deadline") {
        await runtime.withAuditTransaction(async (session, audit) => {
          if (
            !(await examStore(runtime.database, session).retryParkedDeadline(
              id,
              Date.now(),
            ))
          )
            throw new Error("Deadline is not parked.");
          await audit({ ...auditEntry, outcome: "success" });
        });
        return "The parked deadline is ready for the next worker run.";
      }
      const learnerUserId = identifier.parse(form.get("learner"));
      if (
        learnerUserId === actor.actorUserId ||
        (
          await new UserMongoRepository(runtime.database).findById(
            learnerUserId,
          )
        )?.status !== "active"
      )
        throw new Error("Unavailable");
      await runtime.recordAudit({
        ...auditEntry,
        action: auditEntry.action + ".requested",
        outcome: "success",
      });
      try {
        if (operation === "completion") {
          const result = await (
            await getLearningDeliveryRuntime()
          ).recoverCompletion({ learnerUserId, learningEnrolmentId: id });
          if (result.status === "not-completed")
            throw new Error("Completion evidence unavailable.");
        } else {
          await (await getCredentialsRuntime()).issueForEnrolment({
            learnerUserId,
            enrolmentId: id,
          });
        }
      } catch (error) {
        await runtime.recordAudit({ ...auditEntry, outcome: "failure" });
        throw error;
      }
      await runtime.recordAudit({ ...auditEntry, outcome: "success" });
      return "Recovery completed.";
    },
  });
}
