export const supportedInterfaceLanguages = ["en"] as const;
export type InterfaceLanguage = (typeof supportedInterfaceLanguages)[number];

export type UserPreferences = Readonly<{
  interfaceLanguage: InterfaceLanguage;
  updatedAt: Date;
}>;

export function createDefaultUserPreferences(
  updatedAt = new Date(),
): UserPreferences {
  return { interfaceLanguage: "en", updatedAt };
}

export class PreferencesInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PreferencesInvariantError";
  }
}

export function createUserPreferences(
  input: Readonly<{ interfaceLanguage: string; updatedAt?: Date }>,
): UserPreferences {
  if (
    !supportedInterfaceLanguages.includes(
      input.interfaceLanguage as InterfaceLanguage,
    )
  ) {
    throw new PreferencesInvariantError(
      "The requested interface language is not currently supported.",
    );
  }

  return {
    interfaceLanguage: input.interfaceLanguage as InterfaceLanguage,
    updatedAt: input.updatedAt ?? new Date(),
  };
}
