import { createUserPreferences } from "../../domain/preferences/user-preferences";
import type { PreferencesRepository } from "../../ports/preferences-repository";

export function updatePreferences(
  input: Readonly<{ userId: string; interfaceLanguage: string }>,
  dependencies: Readonly<{ preferences: PreferencesRepository }>,
) {
  const preferences = createUserPreferences(input);
  return dependencies.preferences.updateForUser({
    userId: input.userId,
    interfaceLanguage: preferences.interfaceLanguage,
    at: preferences.updatedAt,
  });
}
