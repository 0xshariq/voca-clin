import type { ContentReference } from "../content-record/content-record";

export type ContentRightsStatus = "recorded" | "revoked";

export type ContentRights = Readonly<{
  id: string;
  contentId: string;
  version: ContentReference;
  permittedUse: string;
  permissionEvidenceReference: string;
  recordedByUserId: string;
  status: ContentRightsStatus;
  recordedAt: Date;
  revokedAt: Date | null;
}>;

export class ContentRightsInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentRightsInvariantError";
  }
}

export function createContentRights(
  input: Readonly<{
    id: string;
    contentId: string;
    version: ContentReference;
    permittedUse: string;
    permissionEvidenceReference: string;
    recordedByUserId: string;
    recordedAt: Date;
  }>,
): ContentRights {
  const id = input.id.trim();
  const contentId = input.contentId.trim();
  const version = {
    module: input.version.module.trim(),
    contentId: input.version.contentId.trim(),
    versionId: input.version.versionId.trim(),
  };
  const permittedUse = input.permittedUse.trim();
  const permissionEvidenceReference = input.permissionEvidenceReference.trim();
  const recordedByUserId = input.recordedByUserId.trim();

  if (
    !id ||
    !contentId ||
    !version.module ||
    !version.contentId ||
    !version.versionId ||
    !permittedUse ||
    !permissionEvidenceReference ||
    !recordedByUserId
  ) {
    throw new ContentRightsInvariantError(
      "A content ID, exact content version, permitted use, permission evidence reference, and recorder are required.",
    );
  }
  if (Number.isNaN(input.recordedAt.getTime())) {
    throw new ContentRightsInvariantError(
      "The rights record time must be valid.",
    );
  }

  return Object.freeze({
    id,
    contentId,
    version: Object.freeze(version),
    permittedUse,
    permissionEvidenceReference,
    recordedByUserId,
    status: "recorded",
    recordedAt: input.recordedAt,
    revokedAt: null,
  });
}

export function revokeContentRights(
  rights: ContentRights,
  at: Date,
): ContentRights {
  if (Number.isNaN(at.getTime())) {
    throw new ContentRightsInvariantError(
      "The rights revocation time must be valid.",
    );
  }
  if (rights.status === "revoked") {
    throw new ContentRightsInvariantError(
      "A revoked rights record cannot be revoked again.",
    );
  }

  return Object.freeze({ ...rights, status: "revoked", revokedAt: at });
}

export function hasRecordedContentRights(
  rights: readonly ContentRights[],
  version: ContentReference,
): boolean {
  return rights.some(
    (record) =>
      record.status === "recorded" &&
      record.version.module === version.module &&
      record.version.contentId === version.contentId &&
      record.version.versionId === version.versionId,
  );
}
