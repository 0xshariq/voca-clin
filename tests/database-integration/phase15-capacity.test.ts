import { expect, it } from "vitest";
import { bankStore } from "@/server/modules/question-bank";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

it("serializes the last bank slot and isolates capacity by owner", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    const owner = { kind: "personal" as const, id: "learner" };
    const banks = bankStore(db, owner);
    for (let index = 0; index < 24; index++)
      await banks.saveBank("Bank " + index);
    const outcomes = await Promise.allSettled([
      banks.saveBank("First"),
      banks.saveBank("Second"),
    ]);
    expect(outcomes.filter((item) => item.status === "fulfilled")).toHaveLength(
      1,
    );
    expect(await banks.list()).toHaveLength(25);
    await expect(banks.saveBank("Over capacity")).rejects.toThrow(/Capacity/);
    await db
      .collection<{ _id: string }>("vc_resource_capacity")
      .updateOne(
        { _id: JSON.stringify(["personal", "learner", "banks"]) },
        { $set: { maximum: 26 } },
      );
    await expect(banks.saveBank("New slot")).resolves.toBeTruthy();
    await db
      .collection<{ _id: string }>("vc_resource_capacity")
      .updateOne(
        { _id: JSON.stringify(["personal", "learner", "banks"]) },
        { $set: { maximum: 20 } },
      );
    await expect(banks.saveBank("Above reduced limit")).rejects.toThrow(
      /Capacity/,
    );
    expect(await banks.list()).toHaveLength(26);
    await expect(
      bankStore(db, { ...owner, id: "other" }).saveBank("Separate"),
    ).resolves.toBeTruthy();
  } finally {
    await test.close();
  }
});

it("limits concurrent requests independently by subject and operation", async () => {
  const { retryAfter } = await import(
    "@/server/modules/examinations/infrastructure/persistence/mongodb/rate-limit"
  );
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    const results = await Promise.all(
      Array.from({ length: 9 }, () =>
        retryAfter(db, "privacy:one", 5, 86400000),
      ),
    );
    expect(results.filter((n) => n === 0)).toHaveLength(5);
    expect(await retryAfter(db, "privacy:two", 5, 86400000)).toBe(0);
    expect(await retryAfter(db, "report:one", 5, 3600000)).toBe(0);
  } finally {
    await test.close();
  }
});
