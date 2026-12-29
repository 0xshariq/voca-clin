import { generateKeyPairSync } from "node:crypto";
import type { Db } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ApplicationError } from "@/server/application/errors/application-error";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import {
  type AuditAnchor,
  AuditCheckpointMongoRepository,
  AuditFindingMongoRepository,
  type AuditIntegrityDependencies,
  AuditRecordMongoRepository,
  appendAuditRecord,
  assertAuditIntegrityOperational,
  Ed25519AuditCheckpointSigner,
  generateAuditCheckpoint,
  Sha256AuditIntegrityVerifier,
  verifyAuditIntegrity,
} from "@/server/modules/audit-oversight";
import { auditOversightMigrations } from "@/server/modules/audit-oversight/infrastructure/persistence/mongodb/migrations";
import {
  ApprovalMongoRepository,
  acceptStaffInvitationByToken,
  createStaffInvitationForTarget,
  createStaffMember,
  hashStaffInvitationToken,
  type StaffGovernanceDependencies,
  StaffMongoRepository,
  StaticStaffPermissionCatalog,
} from "@/server/modules/platform-operations";
import { platformOperationsMigrations } from "@/server/modules/platform-operations/infrastructure/persistence/mongodb/migrations";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let database: Db;
let closeTestDatabase: (() => Promise<void>) | undefined;

const start = new Date("2026-12-28T10:00:00.000Z");

beforeEach(async () => {
  const testDatabase = await createMongoTestDatabase();
  database = testDatabase.database;
  closeTestDatabase = testDatabase.close;
  await runMigrations(database, [
    ...platformOperationsMigrations,
    ...auditOversightMigrations,
  ]);
});

afterEach(async () => {
  await closeTestDatabase?.();
  closeTestDatabase = undefined;
});

function createSigner() {
  const keys = generateKeyPairSync("ed25519");
  return new Ed25519AuditCheckpointSigner({
    activeKeyId: "key-1",
    keys: [
      {
        keyId: "key-1",
        publicKeyPem: keys.publicKey.export({
          type: "spki",
          format: "pem",
        }) as string,
        privateKeyPem: keys.privateKey.export({
          type: "pkcs8",
          format: "pem",
        }) as string,
      },
    ],
  });
}

function createAnchorStore() {
  const store = new Map<string, AuditAnchor>();
  let unavailable = false;
  return {
    store,
    setUnavailable(value: boolean) {
      unavailable = value;
    },
    anchors: {
      async write(anchor: AuditAnchor) {
        if (unavailable) throw new Error("Blob storage unavailable");
        if (store.has(anchor.checkpointId)) {
          throw new Error("Anchor already exists");
        }
        store.set(anchor.checkpointId, anchor);
      },
      async readLatest() {
        const values = [...store.values()];
        return values.at(-1) ?? null;
      },
      async readByCheckpointId(checkpointId: string) {
        return store.get(checkpointId) ?? null;
      },
    },
  };
}

async function createAuditDependencies(now: () => Date) {
  const signer = createSigner();
  const anchorStore = createAnchorStore();
  const deps: AuditIntegrityDependencies = {
    records: new AuditRecordMongoRepository(
      database,
      new Sha256AuditIntegrityVerifier(),
    ),
    checkpoints: new AuditCheckpointMongoRepository(database),
    findings: new AuditFindingMongoRepository(database),
    chainVerifier: new Sha256AuditIntegrityVerifier(),
    signer,
    signatureVerifier: signer,
    anchors: anchorStore.anchors,
    now,
  };
  for (const [index, reason] of ["First entry", "Second entry"].entries()) {
    await appendAuditRecord(
      {
        actorId: "po-1",
        actorKind: "user",
        action: "staff.role.changed",
        resourceType: "test_resource",
        resourceId: `resource-${index + 1}`,
        outcome: "success",
        reason,
      },
      { repository: deps.records, now },
    );
  }
  return { deps, anchorStore };
}

describe("Phase 14A audit integrity hardening", () => {
  it("blocks rollback to a database with no local checkpoints and requires independent resolution", async () => {
    const { deps, anchorStore } = await createAuditDependencies(() => start);
    const checkpoint = await generateAuditCheckpoint(deps);
    const restored = {
      ...deps,
      checkpoints: {
        insert: deps.checkpoints.insert.bind(deps.checkpoints),
        findById: async () => null,
        findLatest: async () => null,
        list: async () => [],
      },
    };
    const report = await verifyAuditIntegrity(restored);
    expect(report.failures).toContainEqual(
      expect.objectContaining({
        code: "anchor-inconsistent",
        checkpointId: checkpoint.id,
      }),
    );
    await expect(generateAuditCheckpoint(restored)).rejects.toBeInstanceOf(
      ApplicationError,
    );
    expect(anchorStore.store.size).toBe(1);
    expect((await verifyAuditIntegrity(deps)).valid).toBe(true);
    await expect(assertAuditIntegrityOperational(deps)).rejects.toBeInstanceOf(
      ApplicationError,
    );
  });

  it("completes the external anchor when checkpoint generation is retried after a Blob failure", async () => {
    const { deps, anchorStore } = await createAuditDependencies(() => start);
    anchorStore.setUnavailable(true);

    await expect(generateAuditCheckpoint(deps)).rejects.toBeInstanceOf(
      ApplicationError,
    );
    const stored = await deps.checkpoints.list();
    expect(stored).toHaveLength(1);
    const checkpoint = stored[0];
    if (!checkpoint) throw new Error("Expected a stored checkpoint");
    expect(anchorStore.store.has(checkpoint.id)).toBe(false);

    anchorStore.setUnavailable(false);
    const retried = await generateAuditCheckpoint(deps);
    expect(retried.id).toBe(checkpoint.id);
    expect(anchorStore.store.has(retried.id)).toBe(true);

    const verified = await verifyAuditIntegrity(deps);
    expect(verified.valid).toBe(true);
  });

  it("fails verification closed when anchor storage is gone for recorded checkpoints", async () => {
    const { deps } = await createAuditDependencies(() => start);
    await generateAuditCheckpoint(deps);

    const withoutAnchors = await verifyAuditIntegrity({
      ...deps,
      anchors: undefined,
    });
    expect(withoutAnchors.valid).toBe(false);
    expect(withoutAnchors.failures.map((failure) => failure.code)).toContain(
      "anchor-unverifiable",
    );
  });

  it("verifies a chain with no checkpoints when anchors are unconfigured", async () => {
    const records = new AuditRecordMongoRepository(
      database,
      new Sha256AuditIntegrityVerifier(),
    );
    const signer = createSigner();
    const verified = await verifyAuditIntegrity({
      records,
      checkpoints: new AuditCheckpointMongoRepository(database),
      findings: new AuditFindingMongoRepository(database),
      chainVerifier: new Sha256AuditIntegrityVerifier(),
      signer,
      signatureVerifier: signer,
      now: () => start,
    });
    expect(verified.valid).toBe(true);
  });

  it("converges concurrent checkpoint requests onto one checkpoint per sequence", async () => {
    const { deps } = await createAuditDependencies(() => start);
    const results = await Promise.all([
      generateAuditCheckpoint(deps),
      generateAuditCheckpoint(deps),
      generateAuditCheckpoint(deps),
    ]);
    expect(new Set(results.map((result) => result.id)).size).toBe(1);
    expect(await deps.checkpoints.list()).toHaveLength(1);
    expect((await verifyAuditIntegrity(deps)).valid).toBe(true);
  });
});

class FailingInvitationUpdateStaffRepository extends StaffMongoRepository {
  failInvitationUpdate = false;
  async updateInvitation(
    ...args: Parameters<StaffMongoRepository["updateInvitation"]>
  ) {
    if (this.failInvitationUpdate) return false;
    return super.updateInvitation(...args);
  }
}

describe("Phase 14A staff invitation acceptance hardening", () => {
  it("restores the staff record when the invitation cannot be marked used so the link can be retried", async () => {
    const repository = new FailingInvitationUpdateStaffRepository(database);
    const deps: StaffGovernanceDependencies = {
      repository,
      catalog: new StaticStaffPermissionCatalog(),
      approvals: new ApprovalMongoRepository(database),
      sessionRevoker: { revokeAllForStaff: async () => "unavailable" as const },
      now: () => start,
    };
    await repository.insertStaffMember(
      createStaffMember({
        id: "staff-po-1",
        userId: "po-1",
        status: "active",
        roles: ["platform_owner"],
        createdAt: start,
        updatedAt: start,
      }),
    );
    const { token } = await createStaffInvitationForTarget(
      {
        intendedEmail: "new.clinician@example.org",
        roles: ["support_specialist"],
        reason: "Support cover",
        actorUserId: "po-1",
      },
      deps,
    );

    repository.failInvitationUpdate = true;
    await expect(
      acceptStaffInvitationByToken(
        {
          token,
          verifiedEmail: "new.clinician@example.org",
          userId: "user-new",
        },
        deps,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    expect(await repository.findByUserId("user-new")).toBeNull();
    const invitation = await repository.findInvitationByTokenHash(
      hashStaffInvitationToken(token),
    );
    expect(invitation?.status).toBe("pending");

    repository.failInvitationUpdate = false;
    const accepted = await acceptStaffInvitationByToken(
      {
        token,
        verifiedEmail: "new.clinician@example.org",
        userId: "user-new",
      },
      deps,
    );
    expect(accepted.staffMember.status).toBe("active");
    expect(accepted.staffMember.roles).toEqual(["support_specialist"]);
    expect(accepted.invitation.status).toBe("accepted");
  });
});
