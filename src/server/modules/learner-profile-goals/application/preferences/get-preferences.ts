import type { PreferencesRepository } from "../../ports/preferences-repository";

export function getPreferences(
  userId: string,
  dependencies: Readonly<{ preferences: PreferencesRepository }>,
) {
  return dependencies.preferences.getForUser(userId);
}
