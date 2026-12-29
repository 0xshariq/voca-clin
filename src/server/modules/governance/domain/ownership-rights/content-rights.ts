import type { ContentReference } from "../content-record/content-record";
import type { QualificationSnapshot } from "../review/reviewer-qualification";

export type ContentRightsStatus = "recorded" | "revoked";

export type ContentRights = Readonly<{
  id: string;
  contentId: string;
  version: ContentReference;
  permittedUse: string;
  permissionEvidenceReference: string;
  licence?: {
    source: string;
    holder: string;
    attribution: string;
    restrictions: string;
    approvalReference: string;
  };
  recordedByUserId: string;
  qualification?: QualificationSnapshot;
  status: ContentRightsStatus;
  recordedAt: Date;
  expiresAt?: Date | null;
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
    licence?: {
      source: string;
      holder: string;
      attribution: string;
      restrictions: string;
      approvalReference: string;
    };
    recordedByUserId: string;
    recordedAt: Date;
    expiresAt?: Date | null;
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

  if (
    input.expiresAt &&
    (!Number.isFinite(input.expiresAt.getTime()) ||
      input.expiresAt <= input.recordedAt)
  )
    throw new ContentRightsInvariantError(
      "Expiry must follow rights activation.",
    );
  return Object.freeze({
    id,
    expiresAt: input.expiresAt ?? null,
    contentId,
    version: Object.freeze(version),
    permittedUse,
    permissionEvidenceReference,
    ...(input.licence ? { licence: input.licence } : {}),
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
  at = new Date(),
): boolean {
  return rights.some(
    (record) =>
      record.status === "recorded" &&
      (!record.expiresAt || record.expiresAt > at) &&
      record.version.module === version.module &&
      record.version.contentId === version.contentId &&
      record.version.versionId === version.versionId,
  );
}

// A later permission can maintain continuous coverage, but cannot repair a gap.
export function rightsLossAt(
  rights: readonly ContentRights[],
  start: number,
  through: number,
) {
  let cursor = start;
  const intervals = rights
    .map((record) => ({
      start: record.recordedAt.getTime(),
      end: Math.min(
        record.expiresAt?.getTime() ?? Infinity,
        record.revokedAt?.getTime() ?? Infinity,
      ),
    }))
    .sort((a, b) => a.start - b.start);
  for (const interval of intervals) {
    if (interval.start > cursor) break;
    cursor = Math.max(cursor, interval.end);
    if (cursor > through) return null;
  }
  return cursor <= through ? cursor : null;
}
