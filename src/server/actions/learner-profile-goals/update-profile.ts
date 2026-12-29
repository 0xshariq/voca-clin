"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getLearnerProfileGoalsRuntime } from "@/server/application/composition/learner-profile-goals";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { updateProfile } from "@/server/modules/learner-profile-goals";
import { profileUpdateSchema } from "@/shared/schemas/learner-profile-goals/profile-update";

export async function updateLearnerProfileAction(
  formData: FormData,
): Promise<never> {
  const input = profileUpdateSchema.safeParse({
    displayName: formData.get("displayName"),
    personalization: Object.fromEntries(
      [
        "profession",
        "specialty",
        "destination",
        "stage",
        "startingLevel",
        "timeZone",
      ]
        .filter((key) => formData.has(key))
        .map((key) => [key, formData.get(key)]),
    ),
  });
  if (!input.success) {
    redirect("/learn/settings?error=invalid");
  }

  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) {
    redirect("/sign-in?redirect_url=%2Flearn%2Fsettings");
  }

  const runtime = await getLearnerProfileGoalsRuntime();
  await updateProfile(
    { userId: actor.userId, ...input.data },
    { profiles: runtime.profiles },
  );
  revalidatePath("/learn/settings");
  redirect("/learn/settings?saved=1");
}
