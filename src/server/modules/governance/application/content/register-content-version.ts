import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import {
  normalizeContentVersionReference,
  reviseContentVersion,
} from "../../domain/content-record/content-record";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { ContentVersionReader } from "../../ports/content-version-reader";
import type { GovernanceUnitOfWork } from "../../ports/governance-unit-of-work";

export async function registerContentVersion(
  input: Readonly<{
    contentId: string;
    version: Readonly<{
      module: string;
      contentId: string;
      versionId: string;
    }>;
    reason: string;
  }>,
  dependencies: Readonly<{
    accessPolicy: ContentAccessPolicy;
    unitOfWork: GovernanceUnitOfWork;
    contentVersionReader: ContentVersionReader;
    now?: () => Date;
  }>,
) {
  const actor = await dependencies.accessPolicy.authorize({
    action: "content.version.register",
    contentId: input.contentId,
  });
  const version = normalizeContentVersionReference(input.version);
  if (!(await dependencies.contentVersionReader.exists(version))) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The referenced content version was not found.",
    );
  }
  const at = dependencies.now?.() ?? new Date();
  return dependencies.unitOfWork.transact(async (repositories) => {
    const current = await repositories.content.findById(input.contentId);
    if (!current) {
      throw new ApplicationError(
        applicationErrorCodes.notFound,
        "The content record was not found.",
      );
    }
    const revised = reviseContentVersion(current, version, at);
    const updated = await repositories.content.updateCurrentVersion({
      id: revised.id,
      expectedStatus: current.status,
      expectedVersion: current.currentVersion,
      version: revised.currentVersion,
      updatedAt: at,
    });
    if (!updated) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The content changed before the new version could be registered.",
      );
    }
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "governance.content.version.register",
        resourceType: "content",
        resourceId: revised.id,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => at },
    );
    return revised;
  });
}
