import { personalData } from "@/server/application/composition/personal-data";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import {
  freshPrivacyActor,
  privacyRequests,
} from "@/server/application/composition/privacy";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import { learnerProfilesCollectionName } from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/profile-mongo-repository";

export async function POST(request: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  const denied = () =>
    new Response("Download unavailable. Check the request and sign in again.", {
      status: 403,
      headers,
    });
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return denied();
  const actor = await freshPrivacyActor();
  if (!actor) return denied();
  const form = await request.formData().catch(() => null);
  const id = form?.get("id");
  if (typeof id !== "string" || id.length !== 36) return denied();
  const runtime = await getPlatformOperationsRuntime();
  const profile = await runtime.withAuditTransaction(async (session, audit) => {
    const user = await new UserMongoRepository(
      runtime.database,
      session,
    ).findById(actor.userId);
    if (user?.status !== "active") return null;
    const requests = await privacyRequests();
    const result = await requests.updateOne(
      {
        _id: id,
        userId: actor.userId,
        kind: { $in: ["Export", "Access"] },
        status: "ready",
        readyUntil: { $gt: new Date() },
      },
      {
        $set: {
          status: "delivered",
          response: "Personal data download issued.",
        },
        $inc: { revision: 1 },
      },
      { session },
    );
    if (!result.matchedCount) return null;
    const data = await runtime.database
      .collection(learnerProfilesCollectionName)
      .findOne(
        { userId: actor.userId },
        {
          session,
          projection: {
            _id: 0,
            displayName: 1,
            "preferences.interfaceLanguage": 1,
            "personalization.profession": 1,
            "personalization.specialty": 1,
            "personalization.stage": 1,
            "personalization.startingLevel": 1,
            "personalization.destination": 1,
            "personalization.timeZone": 1,
            createdAt: 1,
            updatedAt: 1,
          },
        },
      );
    await audit({
      actorId: actor.userId,
      actorKind: "user",
      action: "privacy.export.delivered",
      resourceType: "privacy_request",
      resourceId: id,
      outcome: "success",
      reason: "Single-use personal data download.",
    });
    return {
      accountCreatedAt: user.createdAt,
      profile: data,
      ...(await personalData(runtime.database, session, actor.userId)),
    };
  });
  if (!profile) return denied();
  return Response.json(profile, {
    headers: {
      ...headers,
      "Content-Disposition":
        'attachment; filename="vocaclin-personal-data.json"',
    },
  });
}
