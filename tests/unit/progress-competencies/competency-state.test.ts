import { describe, expect, it } from "vitest";
import { competencyProgressSchema } from "@/server/modules/progress-competencies/domain/progress/competency-progress";

describe("competency progress representation", () => {
  it("accepts evidence-backed state without requiring an inferred score", () => {
    const progress = competencyProgressSchema.parse({
      learnerUserId: "learner-1",
      competencyId: "01234567-89ab-4cde-8fab-0123456789ab",
      competencyVersion: 1,
      state: "developing",
      evidenceCount: 2,
      latestEvidenceAt: new Date("2026-12-19T10:00:00.000Z"),
      interpretation: "pending",
    });

    expect(progress).not.toHaveProperty("score");
    expect(progress.interpretation).toBe("pending");
  });
});
