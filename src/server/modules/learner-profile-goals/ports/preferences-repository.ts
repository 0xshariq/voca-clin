import type {
  InterfaceLanguage,
  UserPreferences,
} from "../domain/preferences/user-preferences";

export interface PreferencesRepository {
  getForUser(userId: string): Promise<UserPreferences>;
  updateForUser(
    input: Readonly<{
      userId: string;
      interfaceLanguage: InterfaceLanguage;
      at: Date;
    }>,
  ): Promise<UserPreferences>;
}
