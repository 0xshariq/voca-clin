"use server";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { pilotId, pilotRequests } from "@/server/application/composition/pilot";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";

export async function requestPilot(form: FormData) {
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  const user = await currentUser();
  if (
    !actor ||
    form.get("adult") !== "yes" ||
    form.get("country") !== "IN" ||
    user?.primaryEmailAddress?.verification?.status !== "verified"
  )
    redirect("/learn/settings/access?error=invalid");
  const runtime = await getPlatformOperationsRuntime();
  await runtime.withAuditTransaction(async (session, audit) => {
    const result = await (await pilotRequests()).updateOne(
      { _id: actor.userId },
      {
        $setOnInsert: {
          policy: pilotId,
          confirmedAt: new Date(),
          status: "pending",
        },
      },
      { session, upsert: true },
    );
    if (result.upsertedCount)
      await audit({
        actorId: actor.userId,
        actorKind: "user",
        action: "pilot.requested",
        resourceType: "pilot_request",
        resourceId: actor.userId,
        outcome: "success",
        reason: "Confirmed adult eligibility and residence in India.",
      });
  });
  redirect("/learn/settings/access");
}
