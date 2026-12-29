import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { createContentRights } from "../../domain/ownership-rights/content-rights";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceUnitOfWork } from "../../ports/governance-unit-of-work";

export async function recordContentPermission(
  input: Readonly<{
    id: string;
    contentId: string;
    version: Readonly<{
      module: string;
      contentId: string;
      versionId: string;
    }>;
    permittedUse: string;
    licence?: import("../../domain/ownership-rights/content-rights").ContentRights["licence"];
    expiresAt?: Date | null;
    permissionEvidenceReference: string;
    reason: string;
  }>,
  dependencies: Readonly<{
    accessPolicy: ContentAccessPolicy;
    unitOfWork: GovernanceUnitOfWork;
    now?: () => Date;
  }>,
) {
  const actor = await dependencies.accessPolicy.authorize({
    action: "content.rights.record",
    contentId: input.contentId,
  });
  const at = dependencies.now?.() ?? new Date();
  const rights = await dependencies.unitOfWork.transact(
    async (repositories) => {
      const content = await repositories.content.findById(input.contentId);
      if (!content) {
        throw new ApplicationError(
          applicationErrorCodes.notFound,
          "The content record was not found.",
        );
      }
      if (content.status === "retired") {
        throw new ApplicationError(
          applicationErrorCodes.conflict,
          "Rights cannot be added to retired content.",
        );
      }
      if (
        !content.currentVersion ||
        content.currentVersion.module !== input.version.module ||
        content.currentVersion.contentId !== input.version.contentId ||
        content.currentVersion.versionId !== input.version.versionId
      ) {
        throw new ApplicationError(
          applicationErrorCodes.conflict,
          "Permission evidence must apply to the current content version.",
        );
      }
      const rights = createContentRights({
        id: input.id,
        contentId: content.id,
        version: input.version,
        permittedUse: input.permittedUse,
        licence: input.licence,
        expiresAt: input.expiresAt,
        permissionEvidenceReference: input.permissionEvidenceReference,
        recordedByUserId: actor.userId,
        recordedAt: at,
      });
      if (
        !repositories.reviewerAuthority ||
        actor.userId === content.createdByUserId
      )
        throw new ApplicationError(
          applicationErrorCodes.forbidden,
          "Independent rights verification is required.",
        );
      const qualification = await repositories.reviewerAuthority.verify(
        actor.userId,
        "content-rights",
        at,
      );
      await repositories.rights.create({ ...rights, qualification });
      await appendAuditRecord(
        {
          actorId: actor.userId,
          actorKind: "user",
          action: "governance.content.rights.record",
          resourceType: "content",
          resourceId: content.id,
          outcome: "success",
          reason: input.reason,
        },
        { repository: repositories.auditRecords, now: () => at },
      );
      return { ...rights, qualification };
    },
  );
  return rights;
}
