import type { ProfileRepository } from "../../ports/profile-repository";

export function getProfile(
  input: Readonly<{ userId: string; initialDisplayName: string }>,
  dependencies: Readonly<{ profiles: ProfileRepository }>,
) {
  return dependencies.profiles.getOrCreate({
    ...input,
    at: new Date(),
  });
}
