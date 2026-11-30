import type { Db } from "mongodb";
import { describe, expect, it, vi } from "vitest";
import { IdentitySubjectStateMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/identity-subject-state-mongo-repository";

function createRepository(currentState: { deletedAt: unknown } | null) {
  const collection = {
    updateOne: vi.fn().mockRejectedValue({ code: 11000 }),
    findOne: vi.fn().mockResolvedValue(currentState),
  };
  const database = {
    collection: vi.fn().mockReturnValue(collection),
  } as unknown as Db;
  return {
    repository: new IdentitySubjectStateMongoRepository(database),
    collection,
  };
}

describe("IdentitySubjectStateMongoRepository.ensureActive", () => {
  it("keeps a concurrently created active subject available", async () => {
    const { repository, collection } = createRepository({ deletedAt: null });

    await expect(repository.ensureActive("clerk", "subject_1")).resolves.toBe(
      true,
    );
    expect(collection.findOne).toHaveBeenCalledWith(
      { provider: "clerk", subjectId: "subject_1" },
      { projection: { deletedAt: 1 }, session: undefined },
    );
  });

  it("returns false when the concurrent subject has a deletion marker", async () => {
    const { repository } = createRepository({
      deletedAt: new Date("2026-11-30T12:00:00.000Z"),
    });

    await expect(repository.ensureActive("clerk", "subject_1")).resolves.toBe(
      false,
    );
  });
});
