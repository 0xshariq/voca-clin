import { existsSync } from "node:fs";
import { clerkClient } from "@clerk/nextjs/server";
import type { Db } from "mongodb";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { appendAuditRecord } from "@/server/modules/audit-oversight/application/recording/append-audit-record";
import { Sha256AuditIntegrityVerifier } from "@/server/modules/audit-oversight/infrastructure/integrity/audit-integrity-verifier";
import { AuditRecordMongoRepository } from "@/server/modules/audit-oversight/infrastructure/persistence/mongodb/audit-record-mongo-repository";
import { ensureInternalUser } from "@/server/modules/identity-access/application/identity/ensure-internal-user";
import { IdentityMongoUnitOfWork } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/identity-mongo-unit-of-work";
import { createStaffMember } from "@/server/modules/platform-operations/domain/staff-governance/staff-member";
import {
  StaffMongoRepository,
  staffMembersCollection,
} from "@/server/modules/platform-operations/infrastructure/persistence/mongodb/staff-mongo-repository";

/**
 * Guarded, idempotent first Platform Owner bootstrap (Phase 14A A2b).
 *
 * Execution against a persistent or production environment is NOT approved by
 * the Phase 14A implementation approval. The script:
 *   - refuses to run without an explicit environment allow-list entry,
 *   - requires a single allowlisted email matching a verified Clerk identity,
 *   - is idempotent for the same identity but refuses to elevate anyone else,
 *   - only creates the initial Platform Owner when no active owner exists,
 *   - records an audit event and undoes the staff insert if auditing fails.
 */
const bootstrapEnvironment = process.env.PHASE14A_BOOTSTRAP_ENVIRONMENT;
const allowedEnvironments = ["development", "test"] as const;
type BootstrapEnvironment = (typeof allowedEnvironments)[number];

const allowlistedEmail = (process.env.PLATFORM_OWNER_BOOTSTRAP_EMAIL ?? "")
  .trim()
  .toLowerCase();

async function findVerifiedClerkSubject(email: string): Promise<string | null> {
  try {
    const client = await clerkClient();
    const result = await client.users.getUserList({ emailAddress: [email] });
    for (const user of result.data) {
      const verified = user.emailAddresses.some(
        (address) =>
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
  for (const envFile of [`.env.${environment}.local`, ".env.local", ".env"]) {
    if (existsSync(envFile)) process.loadEnvFile(envFile);
  }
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
    const staff = new StaffMongoRepository(database);
    const existing = await staff.findByUserId(actor.userId);
    if (
      existing?.roles.includes("platform_owner") &&
      existing.status === "active"
    ) {
      console.info(
        "The allowlisted identity is already the active Platform Owner; nothing to do.",
      );
      return;
    }
    const activeOwners = await staff.countActiveStaffWithRole("platform_owner");
    if (activeOwners > 0 || existing) {
      throw new Error(
        "An active Platform Owner or existing staff record exists. Bootstrap refuses repeated execution.",
      );
    }
    const now = new Date();
    const member = createStaffMember({
      id: `staff-${actor.userId}`,
      userId: actor.userId,
      status: "active",
      roles: ["platform_owner"],
      createdAt: now,
      updatedAt: now,
    });
    await staff.insertStaffMember(member);
    try {
      await appendAuditRecord(
        {
          actorId: actor.userId,
          actorKind: "system",
          action: "staff.owner.bootstrapped",
          resourceType: "staff_member",
          resourceId: member.id,
          outcome: "success",
          reason:
            "Initial Platform Owner created through the guarded bootstrap command.",
        },
        {
          repository: new AuditRecordMongoRepository(
            database,
            new Sha256AuditIntegrityVerifier(),
          ),
          now: () => now,
        },
      );
    } catch (error) {
      // Auditing is mandatory: an unaudited bootstrap is rolled back.
      await database
        .collection<{ _id: string }>(staffMembersCollection)
        .deleteOne({ _id: member.id })
        .catch(() => undefined);
      throw error;
    }
    console.info("Initial Platform Owner bootstrap completed and audited.");
  } finally {
    await database?.client.close().catch(() => undefined);
  }
}

if (
  !bootstrapEnvironment ||
  !allowedEnvironments.includes(bootstrapEnvironment as BootstrapEnvironment)
) {
  console.error(
    "Set PHASE14A_BOOTSTRAP_ENVIRONMENT to development or test before running the owner bootstrap.",
  );
  process.exitCode = 1;
} else {
  void main(bootstrapEnvironment as BootstrapEnvironment).catch((error) => {
    console.error(
      "Platform Owner bootstrap refused:",
      error instanceof Error ? error.message : "unknown error",
    );
    process.exitCode = 1;
  });
}
