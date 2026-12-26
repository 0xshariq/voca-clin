import { describe, expect, it, vi } from "vitest";
import { withdrawLearningEnrolment } from "@/server/modules/learning/application/enrolment/withdraw-learning-enrolment";
import { createLearningEnrolment } from "@/server/modules/learning/domain/enrolment/learning-enrolment";

const enrolment = createLearningEnrolment({
  id: "enrolment-1",
  learnerUserId: "learner-1",
  curriculumId: "curriculum-1",
  curriculumVersion: 1,
  context: { kind: "personal" },
  at: new Date("2026-12-17T10:00:00.000Z"),
});

describe("withdraw learning enrollment", () => {
  it("returns a conflict for a stale non-active enrollment before attempting the CAS", async () => {
    const repository = {
      listActiveForLearner: vi.fn(async () => []),
      listCompletedForLearner: vi.fn(async () => []),
      findActiveByIdentity: vi.fn(async () => null),
      findCompletedByIdentity: vi.fn(async () => null),
      createOrGetActive: vi.fn(async () => ({
        enrolment,
        created: false,
      })),
      findByIdForLearner: vi.fn(async () => ({
        ...enrolment,
        status: "withdrawn" as const,
      })),
      updateLifecycle: vi.fn(async () => false),
    };

    await expect(
      withdrawLearningEnrolment(
        { enrolmentId: enrolment.id, learnerUserId: enrolment.learnerUserId },
        { enrolments: repository },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(repository.updateLifecycle).not.toHaveBeenCalled();
  });
});
