import { z } from "zod";

const serverEnvironmentSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

const mongoConfigurationSchema = z.object({
  MONGODB_URI: z
    .string()
    .trim()
    .regex(/^mongodb(?:\+srv)?:\/\/\S+$/),
  MONGODB_DATABASE: z
    .string()
    .trim()
    .min(1)
    .max(63)
    .regex(/^[A-Za-z0-9_-]+$/)
    .default("voca_clin"),
});

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;
export type MongoConfiguration = Readonly<{
  uri: string;
  databaseName: string;
}>;

export function parseServerEnvironment(
  environment: Record<string, string | undefined>,
): ServerEnvironment {
  const result = serverEnvironmentSchema.safeParse({
    NODE_ENV: environment.NODE_ENV,
    LOG_LEVEL: environment.LOG_LEVEL,
  });

  if (!result.success) {
    const invalidKeys = [
      ...new Set(result.error.issues.map((issue) => issue.path[0])),
    ]
      .filter((key): key is string => typeof key === "string")
      .join(", ");

    throw new Error(
      `Invalid server environment configuration: ${invalidKeys}.`,
    );
  }

  return result.data;
}

export function parseMongoConfiguration(
  environment: Record<string, string | undefined>,
): MongoConfiguration {
  const result = mongoConfigurationSchema.safeParse({
    MONGODB_URI: environment.MONGODB_URI,
    MONGODB_DATABASE: environment.MONGODB_DATABASE,
  });

  if (!result.success) {
    const invalidKeys = [
      ...new Set(result.error.issues.map((issue) => issue.path[0])),
    ]
      .filter((key): key is string => typeof key === "string")
      .join(", ");

    throw new Error(`Invalid MongoDB configuration: ${invalidKeys}.`);
  }

  return {
    uri: result.data.MONGODB_URI,
    databaseName: result.data.MONGODB_DATABASE,
  };
}
