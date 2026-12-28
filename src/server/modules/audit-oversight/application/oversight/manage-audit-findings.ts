import { randomUUID } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  type AuditFinding,
  AuditFindingInvariantError,
  type AuditFindingSeverity,
  completeAuditCorrectiveAction,
  createAuditFinding,
  recordAuditCorrectiveAction,
  verifyAuditCorrectiveAction,
} from "../../domain/audit-finding";
import type { AuditFindingRepository } from "../../ports/audit-finding-repository";

export type AuditOversightDependencies = Readonly<{
  findings: AuditFindingRepository;
  authorize: (input: {
    actorUserId: string;
    capability: "audit.findings.manage" | "audit.corrective.verify";
  }) => Promise<void>;
  now?: () => Date;
}>;

function mapError(error: unknown): never {
  if (error instanceof AuditFindingInvariantError) {
    if (error.message.includes("independent")) {
      throw new ApplicationError(
        applicationErrorCodes.forbidden,
        error.message,
      );
    }
    if (error.message.includes("already")) {
      throw new ApplicationError(applicationErrorCodes.conflict, error.message);
    }
    throw new ApplicationError(applicationErrorCodes.validation, error.message);
  }
  throw error;
}

async function loadFinding(
  id: string,
  dependencies: AuditOversightDependencies,
) {
  const finding = await dependencies.findings.findFindingById(id);
  if (!finding) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The audit finding was not found.",
    );
  }
  return finding;
}

async function saveFinding(
  finding: AuditFinding,
  expectedRevision: number,
  dependencies: AuditOversightDependencies,
) {
  const saved = await dependencies.findings.saveFinding(
    finding,
    expectedRevision,
  );
  if (!saved) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The audit finding changed while it was updated.",
    );
  }
  return finding;
}

export async function createManualAuditFinding(
  input: Readonly<{
    title: string;
    description: string;
    severity: AuditFindingSeverity;
    relatedCheckpointId?: string | null;
    actorUserId: string;
  }>,
  dependencies: AuditOversightDependencies,
): Promise<AuditFinding> {
  await dependencies.authorize({
    actorUserId: input.actorUserId,
    capability: "audit.findings.manage",
  });
  let finding: AuditFinding;
  try {
    finding = createAuditFinding({
      id: randomUUID(),
      title: input.title,
      description: input.description,
      severity: input.severity,
      source: "manual",
      relatedCheckpointId: input.relatedCheckpointId ?? null,
      createdByUserId: input.actorUserId,
      createdAt: dependencies.now?.() ?? new Date(),
    });
  } catch (error) {
    mapError(error);
  }
  await dependencies.findings.insertFinding(finding);
  return finding;
}

export async function recordFindingCorrectiveAction(
  input: Readonly<{
    findingId: string;
    description: string;
    actorUserId: string;
  }>,
  dependencies: AuditOversightDependencies,
): Promise<AuditFinding> {
  await dependencies.authorize({
    actorUserId: input.actorUserId,
    capability: "audit.findings.manage",
  });
  const finding = await loadFinding(input.findingId, dependencies);
  let updated: AuditFinding;
  try {
    updated = recordAuditCorrectiveAction(finding, {
      id: randomUUID(),
      description: input.description,
      actorUserId: input.actorUserId,
      at: dependencies.now?.() ?? new Date(),
    });
  } catch (error) {
    mapError(error);
  }
  return saveFinding(updated, finding.revision, dependencies);
}

export async function completeFindingCorrectiveAction(
  input: Readonly<{
    findingId: string;
    actionId: string;
    actorUserId: string;
  }>,
  dependencies: AuditOversightDependencies,
): Promise<AuditFinding> {
  await dependencies.authorize({
    actorUserId: input.actorUserId,
    capability: "audit.findings.manage",
  });
  const finding = await loadFinding(input.findingId, dependencies);
  let updated: AuditFinding;
  try {
    updated = completeAuditCorrectiveAction(finding, {
      actionId: input.actionId,
      actorUserId: input.actorUserId,
      at: dependencies.now?.() ?? new Date(),
    });
  } catch (error) {
    mapError(error);
  }
  return saveFinding(updated, finding.revision, dependencies);
}

export async function verifyFindingCorrectiveAction(
  input: Readonly<{
    findingId: string;
    actionId: string;
    note: string;
    verifierUserId: string;
  }>,
  dependencies: AuditOversightDependencies,
): Promise<AuditFinding> {
  await dependencies.authorize({
    actorUserId: input.verifierUserId,
    capability: "audit.corrective.verify",
  });
  const finding = await loadFinding(input.findingId, dependencies);
  let updated: AuditFinding;
  try {
    updated = verifyAuditCorrectiveAction(finding, {
      actionId: input.actionId,
      verifierUserId: input.verifierUserId,
      note: input.note,
      at: dependencies.now?.() ?? new Date(),
    });
  } catch (error) {
    mapError(error);
  }
  return saveFinding(updated, finding.revision, dependencies);
}
