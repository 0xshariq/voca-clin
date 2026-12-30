import { randomBytes } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { transitionContentRecord } from "../../domain/content-record/content-record";
import { revokeContentRights } from "../../domain/ownership-rights/content-rights";
import { createPublicationDecision } from "../../domain/publication/publication-decision";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceUnitOfWork } from "../../ports/governance-unit-of-work";

export async function revokeContentPermission(
  input: Readonly<{ id: string; reason: string }>,
  dependencies: Readonly<{
    accessPolicy: ContentAccessPolicy;
    unitOfWork: GovernanceUnitOfWork;
    now?: () => Date;
  }>,
) {
  const at = dependencies.now?.() ?? new Date();
  return dependencies.unitOfWork.transact(async (repositories) => {
    const current = await repositories.rights.findById(input.id);
    if (!current) {
      throw new ApplicationError(
        applicationErrorCodes.notFound,
        "The content rights record was not found.",
      );
    }
    const actor = await dependencies.accessPolicy.authorize({
      action: "content.rights.revoke",
      contentId: current.contentId,
    });
    const revoked = revokeContentRights(current, at);
    const activeRights = await repositories.rights.listForContentVersion(
      current.contentId,
      current.version,
    );
    const otherActiveRights = activeRights.filter(
      (record) =>
        record.id !== current.id &&
        record.status === "recorded" &&
        (!record.expiresAt || record.expiresAt > at),
    );
    const updated = await repositories.rights.revoke(revoked, "recorded");
    if (!updated) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The content rights record was already changed.",
      );
    }
    if (otherActiveRights.length === 0) {
      const content = await repositories.content.findById(current.contentId);
      if (
        content?.status === "published" &&
        content.currentVersion?.module === current.version.module &&
        content.currentVersion.contentId === current.version.contentId &&
        content.currentVersion.versionId === current.version.versionId
      ) {
        const unpublished = transitionContentRecord(content, "unpublished", at);
        const contentUpdated = await repositories.content.updateStatus({
          id: content.id,
          expectedStatus: "published",
          expectedVersion: content.currentVersion,
          record: unpublished,
        });
        if (!contentUpdated) {
          throw new ApplicationError(
            applicationErrorCodes.conflict,
            "The content changed before its rights could be revoked.",
          );
        }
      }

      if (current.version.module === "curriculum") {
        const curriculumVersion = Number(current.version.versionId);
        if (
          !Number.isSafeInteger(curriculumVersion) ||
          curriculumVersion < 1 ||
          String(curriculumVersion) !== current.version.versionId
        ) {
          throw new ApplicationError(
            applicationErrorCodes.conflict,
            "The curriculum version reference is invalid.",
          );
        }
        const curriculum = await repositories.curricula.findById({
          id: current.version.contentId,
          version: curriculumVersion,
        });
        if (
          curriculum?.status === "published" &&
          !(await repositories.curricula.unpublishPublishedVersion({
            id: current.version.contentId,
            version: curriculumVersion,
            updatedAt: at,
          }))
        ) {
          throw new ApplicationError(
            applicationErrorCodes.conflict,
            "The matching published curriculum version could not be withdrawn.",
          );
        }
      }
      await repositories.publications.append(
        createPublicationDecision({
          id: randomBytes(12).toString("hex"),
          contentId: current.contentId,
          version: current.version,
          action: "unpublish",
          actorUserId: actor.userId,
          reason: input.reason,
          decidedAt: at,
        }),
      );
      await appendAuditRecord(
        {
          actorId: actor.userId,
          actorKind: "user",
          action: "governance.content.unpublish-rights-revoked",
          resourceType: "content",
          resourceId: current.contentId,
          outcome: "success",
          reason: input.reason,
        },
        { repository: repositories.auditRecords, now: () => at },
      );
    }
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "governance.content.rights.revoke",
        resourceType: "content",
        resourceId: current.contentId,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => at },
    );
    return revoked;
  });
}
