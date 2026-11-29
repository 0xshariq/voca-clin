import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { parseMongoConfiguration } from "@/server/infrastructure/config/env-schema";

const testDatabasePrefix = "vc_test_";

export async function createMongoTestDatabase() {
  const { uri } = parseMongoConfiguration(process.env);
  const client = new MongoClient(uri, {
    appName: "voca-clin-integration-tests",
    maxPoolSize: 2,
    minPoolSize: 0,
    maxIdleTimeMS: 10_000,
    serverSelectionTimeoutMS: 10_000,
    waitQueueTimeoutMS: 10_000,
  });

  try {
    await client.connect();
  } catch (error) {
    await client.close().catch(() => undefined);
    throw error;
  }

  const databaseName = `${testDatabasePrefix}${randomUUID().replaceAll("-", "").slice(0, 26)}`;
  const database = client.db(databaseName);
  let isClosed = false;

  return {
    database,
    databaseName,
    async close() {
      if (isClosed) {
        return;
      }
      isClosed = true;

      if (!databaseName.startsWith(testDatabasePrefix)) {
        throw new Error(
          "Refusing to drop a database outside the test namespace.",
        );
      }

      try {
        const collections = await database
          .listCollections({}, { nameOnly: true })
          .toArray();

        for (const { name } of collections) {
          await database.dropCollection(name);
        }
      } finally {
        await client.close();
      }
    },
  };
}
