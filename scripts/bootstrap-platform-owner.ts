import { existsSync } from "node:fs";
import { clerkClient } from "@clerk/nextjs/server";
import type { Db } from "mongodb";
import { bootstrapOwner } from "@/server/application/composition/bootstrap-owner";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { ensureInternalUser } from "@/server/modules/identity-access/application/identity/ensure-internal-user";
import { IdentityMongoUnitOfWork } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/identity-mongo-unit-of-work";

const bootstrapEnvironment = process.env.PHASE14A_BOOTSTRAP_ENVIRONMENT;
const allowedEnvironments = ["development", "test", "production"] as const;
type BootstrapEnvironment = (typeof allowedEnvironments)[number];

async function findVerifiedClerkSubject(email: string): Promise<string | null> {
  try {
    const client = await clerkClient();
    const result = await client.users.getUserList({ emailAddress: [email] });
    if (result.totalCount !== 1) return null;
    for (const user of result.data) {
      const verified = user.emailAddresses.some(
        (address) =>
          address.id === user.primaryEmailAddressId &&
          address.emailAddress.toLowerCase() === email &&
          address.verification?.status === "verified",
      );
      if (verified) return user.id;
    }
  } catch {
    return null;
  }
  return null;
}

async function main(environment: BootstrapEnvironment) {
  const evidence = process.env.PLATFORM_OWNER_BOOTSTRAP_AUTHORIZATION?.trim();
  if (
    environment === "production" &&
    (!evidence ||
      process.env.PLATFORM_OWNER_BOOTSTRAP_ENABLED !== "true" ||
      process.env.NODE_ENV !== "production" ||
      !process.env.CLERK_SECRET_KEY?.startsWith("sk_live_") ||
      !process.env.MONGODB_URI ||
      !process.env.MONGODB_DATABASE)
  )
    throw new Error(
      "Explicit company approval and production configuration required.",
    );
  if (environment !== "production")
    for (const envFile of [`.env.${environment}.local`, ".env.local", ".env"]) {
      if (existsSync(envFile)) process.loadEnvFile(envFile);
    }
  const allowlistedEmail = (process.env.PLATFORM_OWNER_BOOTSTRAP_EMAIL ?? "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(allowlistedEmail)) {
    throw new Error(
      "Set PLATFORM_OWNER_BOOTSTRAP_EMAIL to the single allowlisted owner email.",
    );
  }
  let database: Db | undefined;
  try {
    database = await getDatabase();
    const subjectId = await findVerifiedClerkSubject(allowlistedEmail);
    if (!subjectId) {
      throw new Error(
        "No Clerk identity with that verified allowlisted email exists.",
      );
    }
    const unitOfWork = new IdentityMongoUnitOfWork(database);
    const actor = await ensureInternalUser(
      { provider: "clerk", subjectId },
      { unitOfWork },
    );
    const created = await bootstrapOwner(
      database,
      actor.userId,
      evidence || environment,
    );
    console.info(
      created
        ? "Initial Platform Owner bootstrap completed and audited."
        : "Owner already initialized.",
    );
  } finally {
    await database?.client.close().catch(() => undefined);
  }
}

if (
  !bootstrapEnvironment ||
  !allowedEnvironments.includes(bootstrapEnvironment as BootstrapEnvironment)
) {
  console.error(
    "Set PHASE14A_BOOTSTRAP_ENVIRONMENT to development, test or explicitly approved production before running the owner bootstrap.",
  );
  process.exitCode = 1;
} else {
  void main(bootstrapEnvironment as BootstrapEnvironment).catch(() => {
    console.error(
      "Platform Owner bootstrap refused:",
      "Check authorization, identity and database prerequisites.",
    );
    process.exitCode = 1;
  });
}
