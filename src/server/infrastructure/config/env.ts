import "server-only";

import { parseMongoConfiguration, parseServerEnvironment } from "./env-schema";

export function getServerEnvironment() {
  return parseServerEnvironment({
    NODE_ENV: process.env.NODE_ENV,
    LOG_LEVEL: process.env.LOG_LEVEL,
  });
}

export function getMongoConfiguration() {
  return parseMongoConfiguration({
    MONGODB_URI: process.env.MONGODB_URI,
    MONGODB_DATABASE: process.env.MONGODB_DATABASE,
  });
}
