import "server-only";

import type { Db } from "mongodb";
import { getMongoConfiguration } from "../../config/env";
import { getMongoClient } from "./client";

export async function getDatabase(): Promise<Db> {
  const { databaseName } = getMongoConfiguration();
  const client = await getMongoClient();

  return client.db(databaseName);
}
