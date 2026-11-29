import { afterAll, describe, expect, it } from "vitest";
import {
  closeMongoClient,
  getMongoClient,
} from "@/server/infrastructure/persistence/mongodb/client";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb/database";

afterAll(async () => {
  await closeMongoClient();
});

describe("MongoDB connection", () => {
  it("reuses one client and reaches the configured database", async () => {
    const [firstClient, secondClient] = await Promise.all([
      getMongoClient(),
      getMongoClient(),
    ]);

    expect(firstClient).toBe(secondClient);
    await expect(
      (await getDatabase()).command({ ping: 1 }),
    ).resolves.toMatchObject({
      ok: 1,
    });
  });
});
