import { renameLearnerProfile } from "../../domain/profile/profile";
import type { ProfileRepository } from "../../ports/profile-repository";

export async function updateProfile(
  input: Readonly<{ userId: string; displayName: string }>,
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
    at,
  });
}
