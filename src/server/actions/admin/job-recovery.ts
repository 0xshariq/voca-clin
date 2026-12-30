"use server";
import { z } from "zod";
import { recoverJob } from "@/server/application/composition/job-recovery";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { requireStaffCapability, runAdminAction } from "./action-helpers";
export async function reviewJob(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/settings",
    run: async () => {
      const verify = form.get("decision") === "verify";
      const actor = await requireStaffCapability(
        verify ? "audit.corrective.verify" : "delivery.recover",
        { sensitive: true },
      );
      if (!verify && !actor.staff?.roles.includes("platform_administrator"))
        throw new Error("Forbidden");
      const runtime = await getPlatformOperationsRuntime();
      const data = z
        .object({
          source: z.string().max(50),
          id: z.string().min(1).max(512),
          failure: z.string().regex(/^\d+$/),
          reason: z.string().trim().min(1).max(500),
        })
        .parse(Object.fromEntries(form));
      await runtime.withAuditTransaction(async (session, audit) => {
        const key = await recoverJob(runtime.database, session, {
          ...data,
          actor: actor.actorUserId,
          verify,
        });
        await audit({
          actorKind: "user",
          actorId: actor.actorUserId,
          action: verify
            ? "operations.recovery.verified"
            : "operations.recovery.requeued",
          resourceType: "recovery",
          resourceId: key,
          outcome: "success",
          reason: data.reason,
        });
      });
      return verify ? "Recovery verified." : "Work queued for recovery.";
    },
  });
}
