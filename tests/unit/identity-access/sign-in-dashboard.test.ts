import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/sign-in/complete/route";
import { currentExperience } from "@/server/application/experience";

vi.mock("@/server/application/experience", () => ({
  currentExperience: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: (destination: string) => {
    throw new Error(destination);
  },
}));

describe("sign-in dashboard selection", () => {
  const member = { id: "institution", name: "Test", href: "/institution" };
  const learner = {
    choices: [],
    authorizedStaff: false,
    rememberedExperience: undefined,
  };

  it.each([
    ["anonymous", null, "/sign-in"],
    ["learner", learner, "/learn"],
    ["member", { ...learner, choices: [member] }, "/institution"],
    ["staff", { ...learner, authorizedStaff: true }, "/admin"],
    [
      "personal preference",
      { ...learner, authorizedStaff: true, rememberedExperience: "personal" },
      "/learn",
    ],
    [
      "institution preference",
      {
        ...learner,
        authorizedStaff: true,
        choices: [member],
        rememberedExperience: "institution",
      },
      "/institution",
    ],
    [
      "stale membership",
      { ...learner, rememberedExperience: "institution" },
      "/learn",
    ],
    [
      "staff without authorization",
      { ...learner, rememberedExperience: "staff" },
      "/learn",
    ],
  ] as const)("%s", async (_, context, expected) => {
    vi.mocked(currentExperience).mockResolvedValueOnce(
      context as Awaited<ReturnType<typeof currentExperience>>,
    );
    await expect(GET()).rejects.toThrow(expected);
  });
});
