import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  auditCategories,
  auditCategoryLabels,
  categorizeAuditAction,
} from "@/server/modules/audit-oversight/domain/audit-category";
import {
  auditCheckpointSigningPayload,
  createAuditCheckpoint,
} from "@/server/modules/audit-oversight/domain/audit-checkpoint";
import {
  completeAuditCorrectiveAction,
  createAuditFinding,
  recordAuditCorrectiveAction,
  verifyAuditCorrectiveAction,
} from "@/server/modules/audit-oversight/domain/audit-finding";
import {
  Ed25519AuditCheckpointSigner,
  parseAuditCheckpointKeyConfiguration,
} from "@/server/modules/audit-oversight/infrastructure/integrity/ed25519-checkpoint-signer";

const now = new Date("2026-12-28T10:00:00.000Z");

function createKeys() {
  const active = generateKeyPairSync("ed25519");
  const historical = generateKeyPairSync("ed25519");
  return {
    active,
    historical,
    configuration: {
      activeKeyId: "key-2026-12",
      keys: [
        {
          keyId: "key-2026-12",
          publicKeyPem: active.publicKey.export({
            type: "spki",
            format: "pem",
          }) as string,
          privateKeyPem: active.privateKey.export({
            type: "pkcs8",
            format: "pem",
          }) as string,
        },
        {
          keyId: "key-2026-09",
          publicKeyPem: historical.publicKey.export({
            type: "spki",
            format: "pem",
          }) as string,
        },
      ],
    },
  };
}

describe("audit categories", () => {
  it("assigns one primary category per action namespace", () => {
    expect(auditCategories).toHaveLength(7);
    expect(categorizeAuditAction("staff.role.changed")).toBe(
      "staff_governance_access",
    );
    expect(categorizeAuditAction("privileged_access.granted")).toBe(
      "learner_data_access",
    );
    expect(categorizeAuditAction("trust_safety.decision.recorded")).toBe(
      "trust_safety",
    );
    expect(categorizeAuditAction("examination.attempt.started")).toBe(
      "assessment_integrity",
    );
    expect(categorizeAuditAction("unknown.action")).toBe(
      "platform_operations_configuration",
    );
    expect(auditCategoryLabels.authentication_sessions).toBe(
      "Authentication & Sessions",
    );
  });
});

describe("Ed25519 audit checkpoints", () => {
  it("signs with the active key and verifies with rotating historical public keys", async () => {
    const { configuration, historical } = createKeys();
    const signer = new Ed25519AuditCheckpointSigner(configuration);
    const keyId = await signer.activeKeyId();
    expect(keyId).toBe("key-2026-12");
    const payload = auditCheckpointSigningPayload({
      id: "checkpoint-1",
      keyId,
      throughSequence: 12,
      chainHash: "a".repeat(64),
      previousCheckpointId: null,
      createdAt: now,
    });
    const { signature } = await signer.sign(payload);
    await expect(signer.verify({ keyId, payload, signature })).resolves.toBe(
      true,
    );
    await expect(
      signer.verify({
        keyId,
        payload: `${payload}tampered`,
        signature,
      }),
    ).resolves.toBe(false);

    const historicalSigner = new Ed25519AuditCheckpointSigner({
      activeKeyId: "key-2026-09",
      keys: [
        {
          keyId: "key-2026-09",
          publicKeyPem: configuration.keys[1]?.publicKeyPem ?? "",
          privateKeyPem: historical.privateKey.export({
            type: "pkcs8",
            format: "pem",
          }) as string,
        },
      ],
    });
    const historicalPayload = auditCheckpointSigningPayload({
      id: "checkpoint-0",
      keyId: "key-2026-09",
      throughSequence: 5,
      chainHash: "b".repeat(64),
      previousCheckpointId: null,
      createdAt: now,
    });
    const signed = await historicalSigner.sign(historicalPayload);
    // The rotated signer retains the historical public key for verification.
    await expect(
      signer.verify({
        keyId: "key-2026-09",
        payload: historicalPayload,
        signature: signed.signature,
      }),
    ).resolves.toBe(true);
  });

  it("fails closed when no signing key is configured", async () => {
    const signer = new Ed25519AuditCheckpointSigner(
      parseAuditCheckpointKeyConfiguration({}),
    );
    await expect(signer.activeKeyId()).rejects.toThrow("signing key");
  });

  it("validates checkpoint shape", () => {
    expect(() =>
      createAuditCheckpoint({
        id: "checkpoint-1",
        keyId: "key-1",
        throughSequence: 1,
        chainHash: "not-a-hash",
        previousCheckpointId: null,
        createdAt: now,
        signature: "A".repeat(88),
      }),
    ).toThrow("SHA-256");
  });
});

describe("audit findings and corrective actions", () => {
  const finding = createAuditFinding({
    id: "finding-1",
    title: "Missing review",
    description: "Access review overdue",
    severity: "high",
    source: "manual",
    createdByUserId: "aud-1",
    createdAt: now,
  });

  it("requires independent verification of completed corrective actions", () => {
    const recorded = recordAuditCorrectiveAction(finding, {
      id: "action-1",
      description: "Complete the review",
      actorUserId: "po-1",
      at: now,
    });
    const completed = completeAuditCorrectiveAction(recorded, {
      actionId: "action-1",
      actorUserId: "po-1",
      at: now,
    });
    expect(() =>
      verifyAuditCorrectiveAction(completed, {
        actionId: "action-1",
        verifierUserId: "po-1",
        note: "Self verification",
        at: now,
      }),
    ).toThrow("independent");
    const verified = verifyAuditCorrectiveAction(completed, {
      actionId: "action-1",
      verifierUserId: "aud-1",
      note: "Evidence checked",
      at: now,
    });
    expect(verified.status).toBe("resolved");
    expect(verified.correctiveActions[0]?.verifiedByUserId).toBe("aud-1");
  });
});
