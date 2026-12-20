import type { Db } from "mongodb";
import { expect, it, vi } from "vitest";
import { GoalLearningAssociationMongoRepository } from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/goal-learning-association-mongo-repository";

const association = {
  id: "11234567-89ab-4cde-8fab-0123456789ab",
  learnerUserId: "owner",
  goalId: "01234567-89ab-4cde-8fab-0123456789ab",
  resourceType: "enrolment",
  resourceId: "course",
  createdAt: new Date(),
  revokedAt: null,
} as const;

function setup() {
  const duplicate = { code: 11000 };
  const insertOne = vi.fn().mockRejectedValue(duplicate);
  const collection = {
    insertOne,
    findOne: vi.fn().mockResolvedValue(null),
    updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const session = { withTransaction: (run: () => Promise<unknown>) => run() };
  const database = {
    client: {
      withSession: (run: (s: typeof session) => Promise<unknown>) =>
        run(session),
    },
    collection: () => collection,
  };
  const repository = new GoalLearningAssociationMongoRepository(
    database as unknown as Db,
  );
  return { repository, insertOne, duplicate };
}

it("retries a duplicate when the conflicting link was revoked before lookup", async () => {
  const { repository, insertOne, duplicate } = setup();
  insertOne.mockRejectedValueOnce(duplicate).mockResolvedValueOnce({});
  expect(await repository.createOrGet(association)).toEqual({
    association,
    created: true,
  });
  expect(insertOne).toHaveBeenCalledTimes(2);
});

it("stops after three duplicate insert attempts without an active link", async () => {
  const { repository, insertOne, duplicate } = setup();
  await expect(repository.createOrGet(association)).rejects.toBe(duplicate);
  expect(insertOne).toHaveBeenCalledTimes(3);
});
