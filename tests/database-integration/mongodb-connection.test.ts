import { afterAll, describe, expect, it, vi } from "vitest";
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

  it("cleans up a failed connection and retries with a new client", async () => {
    const clients: Array<{
      connect: () => Promise<unknown>;
      close: () => Promise<void>;
    }> = [];
    const connect = vi
      .fn<() => Promise<unknown>>()
      .mockRejectedValueOnce(new Error("Controlled connection failure."))
      .mockImplementation(() => Promise.resolve(clients[1]));
    const close = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

    await closeMongoClient();
    vi.resetModules();
    vi.stubEnv("MONGODB_URI", "mongodb://localhost:27017");
    vi.doMock("mongodb", () => ({
      MongoClient: class {
        constructor() {
          clients.push(this);
        }

        connect = connect;
        close = close;
      },
    }));

    try {
      const { getMongoClient: getClientAfterFailure } = await import(
        "@/server/infrastructure/persistence/mongodb/client"
      );

      await expect(getClientAfterFailure()).rejects.toThrow(
        "Controlled connection failure.",
      );
      expect(clients).toHaveLength(1);
      expect(close).toHaveBeenCalledTimes(1);
      expect(close).toHaveBeenCalledWith();

      const retriedClient = await getClientAfterFailure();

      expect(clients).toHaveLength(2);
      expect(connect).toHaveBeenCalledTimes(2);
      expect(retriedClient).toBe(clients[1]);
    } finally {
      await closeMongoClient();
      vi.doUnmock("mongodb");
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
