import { createHash, randomUUID } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  type AuditCheckpoint,
  auditCheckpointSigningPayload,
  createAuditCheckpoint,
} from "../../domain/audit-checkpoint";
import {
  type AuditReviewFlag,
  createAuditFinding,
} from "../../domain/audit-finding";
import { initialAuditHash } from "../../infrastructure/integrity/audit-integrity-verifier";
import {
  type AuditCheckpointRepository,
  AuditCheckpointSequenceConflictError,
} from "../../ports/audit-checkpoint-repository";
import type {
  AuditCheckpointSignatureVerifier,
  AuditCheckpointSigner,
} from "../../ports/audit-checkpoint-signer";
import type { AuditFindingRepository } from "../../ports/audit-finding-repository";
import type { AuditIntegrityIncidentOpener } from "../../ports/audit-integrity-escalation";
import type {
  AuditIntegrityResult,
  AuditIntegrityVerifier,
} from "../../ports/audit-integrity-verifier";
import type { AuditRecordRepository } from "../../ports/audit-record-repository";
import type {
  AuditAnchor,
  ExternalAuditAnchor,
} from "../../ports/external-audit-anchor";

export type AuditIntegrityFailureCode =
  | "chain-invalid"
  | "checkpoint-signature-invalid"
  | "checkpoint-linkage-invalid"
  | "checkpoint-sequence-missing"
  | "checkpoint-chain-mismatch"
  | "checkpoint-shape-invalid"
  | "anchor-missing"
  | "anchor-altered"
  | "anchor-inconsistent"
  | "anchor-unverifiable";

export type AuditIntegrityFailure = Readonly<{
  code: AuditIntegrityFailureCode;
  message: string;
  checkpointId?: string;
  sequence?: number;
}>;

export type AuditIntegrityReport = Readonly<{
  valid: boolean;
  failures: readonly AuditIntegrityFailure[];
  lastVerifiedSequence: number;
  lastCheckpointId: string | null;
  checkedAt: Date;
}>;

export type AuditIntegrityDependencies = Readonly<{
  records: AuditRecordRepository;
  checkpoints: AuditCheckpointRepository;
  findings: AuditFindingRepository;
  chainVerifier: AuditIntegrityVerifier;
  signer: AuditCheckpointSigner;
  signatureVerifier: AuditCheckpointSignatureVerifier;
  anchors?: ExternalAuditAnchor;
  incidentOpener?: AuditIntegrityIncidentOpener;
  now?: () => Date;
}>;

function nowOf(dependencies: { now?: () => Date }): Date {
  return dependencies.now?.() ?? new Date();
}

function anchorMatchesCheckpoint(
  anchor: AuditAnchor,
  checkpoint: AuditCheckpoint,
): boolean {
  return (
    anchor.checkpointId === checkpoint.id &&
    anchor.chainHash === checkpoint.chainHash &&
    anchor.throughSequence === checkpoint.throughSequence &&
    anchor.keyId === checkpoint.keyId &&
    anchor.signature === checkpoint.signature &&
    (anchor.previousCheckpointId ?? null) ===
      (checkpoint.previousCheckpointId ?? null)
  );
}

/**
 * Ensures the checkpoint has its single external anchor. A previously recorded
 * checkpoint whose anchor write failed can therefore converge on retry, and an
 * anchor that does not match the signed checkpoint still fails closed.
 */
async function ensureCheckpointAnchor(
  checkpoint: AuditCheckpoint,
  dependencies: AuditIntegrityDependencies,
): Promise<void> {
  if (!dependencies.anchors) {
    await escalateAuditIntegrityFailure(
      {
        failures: [
          {
            code: "anchor-unverifiable",
            message: "External anchor storage is not configured.",
            checkpointId: checkpoint.id,
            sequence: checkpoint.throughSequence,
          },
        ],
      },
      dependencies,
    );
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "External anchor storage is not configured.",
    );
  }
  const anchors = dependencies.anchors;
  const existing = await anchors
    .readByCheckpointId(checkpoint.id)
    .catch(() => null);
  if (existing) {
    if (!anchorMatchesCheckpoint(existing, checkpoint)) {
      await escalateAuditIntegrityFailure(
        {
          failures: [
            {
              code: "anchor-altered",
              message:
                "An external anchor does not match its signed checkpoint.",
              checkpointId: checkpoint.id,
              sequence: checkpoint.throughSequence,
            },
          ],
        },
        dependencies,
      );
      throw new ApplicationError(
        applicationErrorCodes.unavailable,
        "External anchoring failed; integrity guarantees cannot be established.",
      );
    }
    return;
  }
  try {
    await anchors.write({
      idempotencyKey: `checkpoint:${checkpoint.id}`,
      checkpointId: checkpoint.id,
      throughSequence: checkpoint.throughSequence,
      chainHash: checkpoint.chainHash,
      keyId: checkpoint.keyId,
      signature: checkpoint.signature,
      previousCheckpointId: checkpoint.previousCheckpointId,
      anchoredAt: checkpoint.createdAt,
    });
  } catch {
    // A concurrent generator for the same checkpoint may have written the
    // anchor first; the non-overwriting write then fails but the anchor exists.
    const concurrent = await anchors
      .readByCheckpointId(checkpoint.id)
      .catch(() => null);
    if (concurrent && anchorMatchesCheckpoint(concurrent, checkpoint)) {
      return;
    }
    await escalateAuditIntegrityFailure(
      {
        failures: [
          {
            code: "anchor-missing",
            message:
              "The signed checkpoint could not be written to private external anchor storage.",
            checkpointId: checkpoint.id,
            sequence: checkpoint.throughSequence,
          },
        ],
      },
      dependencies,
    );
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "External anchoring failed; integrity guarantees cannot be established.",
    );
  }
}

/**
 * Generates a signed checkpoint covering the audit chain tip. Manual and
 * scheduled invocations share this idempotent path; a deployed hourly scheduler
 * is not part of the implementation. Signing and anchoring are mandatory: a
 * checkpoint is never recorded without a signature or an external anchor.
 */
export async function generateAuditCheckpoint(
  dependencies: AuditIntegrityDependencies,
): Promise<AuditCheckpoint> {
  const maxAttempts = 3;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await generateOrReuseCheckpoint(dependencies);
    } catch (error) {
      if (!(error instanceof AuditCheckpointSequenceConflictError)) {
        throw error;
      }
      if (attempt >= maxAttempts) {
        throw new ApplicationError(
          applicationErrorCodes.unavailable,
          "Checkpoint generation conflicted with a concurrent request; try again.",
        );
      }
    }
  }
}

async function generateOrReuseCheckpoint(
  dependencies: AuditIntegrityDependencies,
): Promise<AuditCheckpoint> {
  const records = await dependencies.records.listFrom(1);
  const chain = dependencies.chainVerifier.verifyChain(records);
  if (!chain.valid) {
    await escalateAuditIntegrityFailure(
      {
        failures: [
          {
            code: "chain-invalid",
            message:
              "The audit hash chain failed verification; no checkpoint was generated.",
          },
        ],
      },
      dependencies,
    );
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "Audit integrity could not be established; checkpoint generation is blocked.",
    );
  }

  const tip = records.length > 0 ? records[records.length - 1] : null;
  const throughSequence = tip?.sequence ?? 0;
  const chainHash = tip?.hash ?? initialAuditHash;
  const latest = await dependencies.checkpoints.findLatest();
  const report = await verifyAuditIntegrity(dependencies);
  // The checkpoint list and external anchors are read separately. If another
  // writer advanced the tip, retry against the committed checkpoint before
  // treating a mixed snapshot as an integrity incident.
  const current = await dependencies.checkpoints.findLatest();
  if (
    (current?.id ?? null) !== (latest?.id ?? null) ||
    report.lastCheckpointId !== (latest?.id ?? null)
  ) {
    throw new AuditCheckpointSequenceConflictError(throughSequence);
  }
  const retrying =
    latest &&
    latest.throughSequence === throughSequence &&
    latest.chainHash === chainHash;
  const failures = report.failures.filter(
    (failure) =>
      !(
        retrying &&
        failure.code === "anchor-missing" &&
        failure.checkpointId === latest.id
      ),
  );
  if (failures.length) {
    await escalateAuditIntegrityFailure({ failures }, dependencies);
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "Checkpoint creation blocked by an audit integrity failure.",
    );
  }
  if (
    latest &&
    latest.throughSequence === throughSequence &&
    latest.chainHash === chainHash
  ) {
    // Reuse is only safe once the existing checkpoint's anchor is in place, so
    // a retry after a failed anchor write completes the missing anchor.
    await ensureCheckpointAnchor(latest, dependencies);
    return latest;
  }
  if (latest && throughSequence < latest.throughSequence) {
    await escalateAuditIntegrityFailure(
      {
        failures: [
          {
            code: "checkpoint-chain-mismatch",
            message:
              "The audit chain tip precedes the latest checkpoint; evidence cannot be silently repaired.",
            checkpointId: latest.id,
            sequence: throughSequence,
          },
        ],
      },
      dependencies,
    );
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "Audit integrity could not be established; checkpoint generation is blocked.",
    );
  }
  let keyId: string;
  try {
    keyId = await dependencies.signer.activeKeyId();
  } catch {
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "Checkpoint signing is not configured in this environment.",
    );
  }
  const id = randomUUID();
  const createdAt = nowOf(dependencies);
  const payload = auditCheckpointSigningPayload({
    id,
    keyId,
    throughSequence,
    chainHash,
    previousCheckpointId: latest?.id ?? null,
    createdAt,
  });
  let signature: { keyId: string; signature: string };
  try {
    signature = await dependencies.signer.sign(payload);
  } catch {
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "Checkpoint signing failed; no checkpoint was recorded.",
    );
  }
  const checkpoint = createAuditCheckpoint({
    id,
    keyId: signature.keyId,
    throughSequence,
    chainHash,
    previousCheckpointId: latest?.id ?? null,
    createdAt,
    signature: signature.signature,
  });
  await dependencies.checkpoints.insert(checkpoint);
  await ensureCheckpointAnchor(checkpoint, dependencies);
  return checkpoint;
}

export async function verifyAuditIntegrity(
  dependencies: AuditIntegrityDependencies,
): Promise<AuditIntegrityReport> {
  const failures: AuditIntegrityFailure[] = [];
  const checkedAt = nowOf(dependencies);
  const records = await dependencies.records.listFrom(1);
  const chain: AuditIntegrityResult =
    dependencies.chainVerifier.verifyChain(records);
  if (!chain.valid) {
    failures.push({
      code: "chain-invalid",
      message: "The audit hash chain failed verification.",
      sequence: chain.lastVerifiedSequence + 1,
    });
  }
  const hashBySequence = new Map(
    records.map((record) => [record.sequence, record.hash]),
  );

  const checkpoints = await dependencies.checkpoints.list();
  const ordered = [...checkpoints].sort(
    (left, right) =>
      left.throughSequence - right.throughSequence ||
      left.createdAt.getTime() - right.createdAt.getTime(),
  );
  let previous: AuditCheckpoint | null = null;
  for (const checkpoint of ordered) {
    if (
      (checkpoint.previousCheckpointId ?? null) !== (previous?.id ?? null) ||
      (previous !== null &&
        checkpoint.throughSequence <= previous.throughSequence)
    ) {
      failures.push({
        code: "checkpoint-linkage-invalid",
        message: "A checkpoint does not link to the preceding checkpoint.",
        checkpointId: checkpoint.id,
      });
    }
    const recordHash = hashBySequence.get(checkpoint.throughSequence);
    if (checkpoint.throughSequence > 0 && recordHash === undefined) {
      failures.push({
        code: "checkpoint-sequence-missing",
        message:
          "A checkpoint covers an audit sequence that is missing from the chain.",
        checkpointId: checkpoint.id,
        sequence: checkpoint.throughSequence,
      });
    } else if (
      checkpoint.throughSequence > 0 &&
      recordHash !== checkpoint.chainHash
    ) {
      failures.push({
        code: "checkpoint-chain-mismatch",
        message: "The audit chain does not match a recorded checkpoint hash.",
        checkpointId: checkpoint.id,
        sequence: checkpoint.throughSequence,
      });
    }
    if (checkpoint.throughSequence === 0 && recordHash === undefined) {
      if (checkpoint.chainHash !== initialAuditHash) {
        failures.push({
          code: "checkpoint-chain-mismatch",
          message: "The empty checkpoint hash is invalid.",
          checkpointId: checkpoint.id,
          sequence: 0,
        });
      }
    }
    const verified = await dependencies.signatureVerifier.verify({
      keyId: checkpoint.keyId,
      payload: auditCheckpointSigningPayload(checkpoint),
      signature: checkpoint.signature,
    });
    if (!verified) {
      failures.push({
        code: "checkpoint-signature-invalid",
        message:
          "A checkpoint signature did not verify with its recorded public key.",
        checkpointId: checkpoint.id,
        sequence: checkpoint.throughSequence,
      });
    }
    if (dependencies.anchors) {
      try {
        const anchor = await dependencies.anchors.readByCheckpointId(
          checkpoint.id,
        );
        if (!anchor) {
          failures.push({
            code: "anchor-missing",
            message: "A recorded checkpoint has no external anchor.",
            checkpointId: checkpoint.id,
            sequence: checkpoint.throughSequence,
          });
        } else if (!anchorMatchesCheckpoint(anchor, checkpoint)) {
          failures.push({
            code: "anchor-altered",
            message: "An external anchor does not match its signed checkpoint.",
            checkpointId: checkpoint.id,
            sequence: checkpoint.throughSequence,
          });
        }
      } catch {
        failures.push({
          code: "anchor-unverifiable",
          message: "External anchor storage could not be read.",
          checkpointId: checkpoint.id,
          sequence: checkpoint.throughSequence,
        });
      }
    }
    previous = checkpoint;
  }

  if (!dependencies.anchors && ordered.length > 0) {
    const latestCheckpoint = ordered[ordered.length - 1];
    failures.push({
      code: "anchor-unverifiable",
      message:
        "External anchor storage is not configured; recorded checkpoints cannot be verified.",
      checkpointId: latestCheckpoint.id,
      sequence: latestCheckpoint.throughSequence,
    });
  }

  if (dependencies.anchors) {
    const latestCheckpoint = ordered[ordered.length - 1];
    try {
      const latestAnchor = await dependencies.anchors.readLatest();
      if (latestCheckpoint && !latestAnchor) {
        failures.push({
          code: "anchor-missing",
          message: "No external audit anchor could be found.",
          checkpointId: latestCheckpoint.id,
        });
      } else if (
        latestAnchor &&
        latestAnchor.checkpointId !== latestCheckpoint?.id
      ) {
        failures.push({
          code: "anchor-inconsistent",
          message:
            "The latest external anchor is not the latest recorded checkpoint.",
          checkpointId: latestCheckpoint?.id ?? latestAnchor?.checkpointId,
        });
      }
    } catch {
      failures.push({
        code: "anchor-unverifiable",
        message: "External anchor storage could not be read.",
        checkpointId: latestCheckpoint?.id,
      });
    }
  }

  return Object.freeze({
    valid: failures.length === 0,
    failures: Object.freeze(failures),
    lastVerifiedSequence: chain.valid
      ? (records[records.length - 1]?.sequence ?? 0)
      : chain.lastVerifiedSequence,
    lastCheckpointId: ordered[ordered.length - 1]?.id ?? null,
    checkedAt,
  });
}

/**
 * Records and surfaces an integrity failure: opens a platform incident, an
 * audit finding and a review flag. It never repairs, overwrites or regenerates
 * evidence to conceal the discrepancy.
 */
export async function escalateAuditIntegrityFailure(
  input: Readonly<{ failures: readonly AuditIntegrityFailure[] }>,
  dependencies: AuditIntegrityDependencies,
): Promise<void> {
  const at = nowOf(dependencies);
  const latest = await dependencies.checkpoints.findLatest();
  const codes = [...new Set(input.failures.map((failure) => failure.code))]
    .sort()
    .join(",");
  const reference = latest?.id ?? "no-checkpoint";
  const digest = createHash("sha256")
    .update(`${codes}:${reference}`)
    .digest("hex")
    .slice(0, 24);
  const summary = input.failures
    .map((failure) => `${failure.code}: ${failure.message}`)
    .join(" ");
  await dependencies.findings.insertFinding(
    createAuditFinding({
      id: `integrity-${digest}`,
      title: "Audit integrity verification failure",
      description: summary.slice(0, 4000),
      severity: "critical",
      source: "integrity-failure",
      relatedCheckpointId: latest?.id ?? null,
      createdByUserId: "system-audit-integrity",
      createdAt: at,
    }),
  );
  const flag: AuditReviewFlag = Object.freeze({
    id: `flag-integrity-${digest}`,
    trigger: "audit-integrity-failure",
    summary: "Audit integrity failure requires independent review.",
    dedupeKey: `integrity:${digest}`,
    relatedAuditRecordIds: Object.freeze([]),
    actorUserId: null,
    createdAt: at,
    status: "open",
  });
  await dependencies.findings.insertReviewFlag(flag);
  if (dependencies.incidentOpener) {
    await dependencies.incidentOpener
      .openIntegrityIncident({
        id: `incident-integrity-${digest}`,
        title: "Audit integrity failure",
        summary:
          "Audit integrity verification failed. New critical and high-impact operations whose integrity guarantees cannot be established are blocked pending independently verified resolution.",
        sourceReference: `audit-integrity:${reference}`,
        openedAt: at,
      })
      .catch(() => undefined);
  }
}

/**
 * Fail-closed guard for high-impact operations: integrity must be verifiable
 * before the operation proceeds.
 */
export async function assertAuditIntegrityOperational(
  dependencies: AuditIntegrityDependencies,
): Promise<AuditIntegrityReport> {
  const report = await verifyAuditIntegrity(dependencies);
  if (!report.valid) {
    await escalateAuditIntegrityFailure(
      { failures: report.failures },
      dependencies,
    );
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "Critical operations are blocked while audit integrity cannot be established.",
    );
  }
  const unresolved = (await dependencies.findings.listFindings()).some(
    (finding) =>
      finding.source === "integrity-failure" && finding.status !== "resolved",
  );
  if (unresolved)
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      "Independent resolution of the audit incident is required.",
    );
  return report;
}
