import { appendAuditRecord } from "@/server/modules/audit-oversight";
import { createContentRecord } from "../../domain/content-record/content-record";
import type { ContentAccessPolicy } from "../../ports/content-access-policy";
import type { GovernanceUnitOfWork } from "../../ports/governance-unit-of-work";

export async function registerContentRecord(
  input: Readonly<{
    id: string;
    contentType: string;
    owner: Readonly<{ type: string; id: string }>;
    source?: Readonly<{ type: string; id: string }> | null;
    reason: string;
  }>,
  dependencies: Readonly<{
    accessPolicy: ContentAccessPolicy;
    unitOfWork: GovernanceUnitOfWork;
    now?: () => Date;
  }>,
) {
  const actor = await dependencies.accessPolicy.authorize({
    action: "content.register",
  });
  const record = createContentRecord({
    id: input.id,
    contentType: input.contentType,
    owner: input.owner,
    source: input.source,
    createdByUserId: actor.userId,
    createdAt: dependencies.now?.() ?? new Date(),
  });
  await dependencies.unitOfWork.transact(async (repositories) => {
    await repositories.content.create(record);
    await appendAuditRecord(
      {
        actorId: actor.userId,
        actorKind: "user",
        action: "governance.content.register",
        resourceType: "content",
        resourceId: record.id,
        outcome: "success",
        reason: input.reason,
      },
      { repository: repositories.auditRecords, now: () => record.createdAt },
    );
  });
  return record;
}
