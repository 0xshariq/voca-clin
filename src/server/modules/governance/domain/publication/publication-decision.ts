import type { ContentReference } from "../content-record/content-record";

export type PublicationAction = "publish" | "unpublish" | "retire";

export type PublicationDecision = Readonly<{
  id: string;
  contentId: string;
  version: ContentReference;
  action: PublicationAction;
  actorUserId: string;
  reason: string;
  decidedAt: Date;
}>;

export class PublicationDecisionInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PublicationDecisionInvariantError";
  }
}

export function createPublicationDecision(
  input: Readonly<{
    id: string;
    contentId: string;
    version: ContentReference;
    action: PublicationAction;
    actorUserId: string;
    reason: string;
    decidedAt: Date;
  }>,
): PublicationDecision {
  const id = input.id.trim();
  const contentId = input.contentId.trim();
  const actorUserId = input.actorUserId.trim();
  const reason = input.reason.trim();
  const version = {
    module: input.version.module.trim(),
    contentId: input.version.contentId.trim(),
    versionId: input.version.versionId.trim(),
  };

  if (
    !id ||
    !contentId ||
    !actorUserId ||
    !reason ||
    !version.module ||
    !version.contentId ||
    !version.versionId
  ) {
    throw new PublicationDecisionInvariantError(
      "Publication decisions require an identity, content version, actor, and reason.",
    );
  }
  if (Number.isNaN(input.decidedAt.getTime())) {
    throw new PublicationDecisionInvariantError(
      "Publication decision time must be valid.",
    );
  }

  return Object.freeze({
    id,
    contentId,
    version: Object.freeze(version),
    action: input.action,
    actorUserId,
    reason,
    decidedAt: input.decidedAt,
  });
}
