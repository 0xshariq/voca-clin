import { describe, expect, it } from "vitest";
import {
  createUserPreferences,
  supportedInterfaceLanguages,
} from "@/server/modules/learner-profile-goals/domain/preferences/user-preferences";

describe("user preferences", () => {
  it("supports only the current English interface", () => {
    expect(supportedInterfaceLanguages).toEqual(["en"]);
    expect(
      createUserPreferences({ interfaceLanguage: "en" }).interfaceLanguage,
    ).toBe("en");
    expect(() => createUserPreferences({ interfaceLanguage: "fr" })).toThrow(
      "not currently supported",
    );
  });
});
