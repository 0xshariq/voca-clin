import { assertAuditIntegrityOperational } from "../../modules/audit-oversight";
import "server-only";

import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  AuditCheckpointMongoRepository,
  AuditFindingMongoRepository,
  type AuditIntegrityDependencies,
  type AuditIntegrityIncidentOpener,
  type AuditOversightDependencies,
  AuditRecordMongoRepository,
  Ed25519AuditCheckpointSigner,
  parseAuditCheckpointKeyConfiguration,
  Sha256AuditIntegrityVerifier,
  VercelBlobExternalAuditAnchor,
} from "@/server/modules/audit-oversight";
import {
  createPlatformIncident,
  OperationsMongoRepository,
  resolveStaffCapabilities,
  StaffMongoRepository,
  StaticStaffPermissionCatalog,
} from "@/server/modules/platform-operations";

/**
 * Binds audit integrity operations: Ed25519 checkpoint signing from
 * server-side configuration, private Vercel Blob anchors and fail-closed
 * escalation to platform incidents and audit findings.
 */
export async function getAuditOversightRuntime() {
  const database = await getDatabase();
  const records = new AuditRecordMongoRepository(
    database,
    new Sha256AuditIntegrityVerifier(),
  );
  const checkpoints = new AuditCheckpointMongoRepository(database);
  const findings = new AuditFindingMongoRepository(database);
  const operations = new OperationsMongoRepository(database);
  const staff = new StaffMongoRepository(database);
  const catalog = new StaticStaffPermissionCatalog();

  const keyConfiguration = parseAuditCheckpointKeyConfiguration(process.env);
  const signer = new Ed25519AuditCheckpointSigner(keyConfiguration);
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  const anchors = blobToken
    ? new VercelBlobExternalAuditAnchor(blobToken)
    : undefined;

  const incidentOpener: AuditIntegrityIncidentOpener = {
    async openIntegrityIncident(input) {
      const existing = await operations.findIncidentById(input.id);
      if (existing) return;
      try {
        const incident = createPlatformIncident({
          id: input.id,
          title: input.title,
          summary: input.summary,
          severity: "P0",
          source: "audit-integrity",
          sourceReference: input.sourceReference,
          openedAt: input.openedAt,
          actorUserId: "system-audit-integrity",
        });
        await operations.insertIncident(incident);
      } catch {
        // Escalation must not fail the integrity verification itself.
      }
    },
  };

  const integrityDeps: AuditIntegrityDependencies = {
    records,
    checkpoints,
    findings,
    chainVerifier: new Sha256AuditIntegrityVerifier(),
    signer,
    signatureVerifier: signer,
    anchors,
    incidentOpener,
  };

  const oversightDeps: AuditOversightDependencies = {
    findings,
    authorize: async ({ actorUserId, capability }) => {
      const resolved = await resolveStaffCapabilities(actorUserId, {
        staff,
        catalog,
      });
      if (!resolved.capabilityCodes.includes(capability)) {
        throw new ApplicationError(
          applicationErrorCodes.forbidden,
          "The actor is not authorized for this audit oversight operation.",
        );
      }
    },
  };

  return {
    records,
    checkpoints,
    findings,
    integrityDeps,
    oversightDeps,
    anchorsConfigured: anchors !== undefined,
  } as const;
}

export async function requireOperationalAudit() {
  const audit = await getAuditOversightRuntime();
  await assertAuditIntegrityOperational(audit.integrityDeps);
}
