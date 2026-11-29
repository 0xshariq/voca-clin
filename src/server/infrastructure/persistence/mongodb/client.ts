import "server-only";

import { MongoClient } from "mongodb";
import { getMongoConfiguration } from "../../config/env";

type MongoGlobal = typeof globalThis & {
  __vocaClinMongoClientPromise?: Promise<MongoClient> | undefined;
};

const globalForMongo = globalThis as MongoGlobal;
const clientOptions = {
  appName: "voca-clin",
  maxPoolSize: 10,
  minPoolSize: 0,
  maxIdleTimeMS: 30_000,
  serverSelectionTimeoutMS: 10_000,
  waitQueueTimeoutMS: 10_000,
};

export function getMongoClient(): Promise<MongoClient> {
  if (globalForMongo.__vocaClinMongoClientPromise) {
    return globalForMongo.__vocaClinMongoClientPromise;
  }

  const { uri } = getMongoConfiguration();
  const client = new MongoClient(uri, clientOptions);
  let connectionPromise: Promise<MongoClient>;

  connectionPromise = client.connect().catch((error: unknown) => {
    if (globalForMongo.__vocaClinMongoClientPromise === connectionPromise) {
      globalForMongo.__vocaClinMongoClientPromise = undefined;
    }
    void client.close().catch(() => undefined);
    throw error;
  });

  globalForMongo.__vocaClinMongoClientPromise = connectionPromise;
  return connectionPromise;
}

export async function closeMongoClient(): Promise<void> {
  const connectionPromise = globalForMongo.__vocaClinMongoClientPromise;
  globalForMongo.__vocaClinMongoClientPromise = undefined;

  if (!connectionPromise) {
    return;
  }

  const client = await connectionPromise.catch(() => undefined);
  await client?.close();
}
