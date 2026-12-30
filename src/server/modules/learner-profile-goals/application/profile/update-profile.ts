import type { Personalization } from "@/shared/schemas/learner-profile-goals/profile-update";
import { renameLearnerProfile } from "../../domain/profile/profile";
import type { ProfileRepository } from "../../ports/profile-repository";

export async function updateProfile(
  input: Readonly<{
    userId: string;
    displayName: string;
    personalization?: Personalization;
  }>,
  dependencies: Readonly<{ profiles: ProfileRepository }>,
) {
  const at = new Date();
  const current = await dependencies.profiles.getOrCreate({
    userId: input.userId,
    initialDisplayName: "",
    at,
  });
  const updated = renameLearnerProfile(current, input.displayName, at);

  return dependencies.profiles.updateDisplayName({
    userId: updated.userId,
    displayName: updated.displayName,
    ...(input.personalization && { personalization: input.personalization }),
    at,
  });
}
