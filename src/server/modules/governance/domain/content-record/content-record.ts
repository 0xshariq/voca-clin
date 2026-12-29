export const contentRecordStatuses = [
  "draft",
  "in-review",
  "published",
  "unpublished",
  "retired",
] as const;
export type ContentRecordStatus = (typeof contentRecordStatuses)[number];

export type ContentReference = Readonly<{
  module: string;
  contentId: string;
  versionId: string;
}>;
export type ContentVersionReference = ContentReference;

export type ContentOwnership = Readonly<{
  type: string;
  id: string;
}>;

export type ContentSource = Readonly<{
  type: string;
  id: string;
}>;

export type ContentRecord = Readonly<{
  id: string;
  contentType: string;
  reviewDomain?: Exclude<
    import("../review/reviewer-qualification").ReviewerDomain,
    "content-rights"
  >;
  owner: ContentOwnership;
  source: ContentSource | null;
  currentVersion: ContentVersionReference | null;
  activeReviewId: string | null;
  status: ContentRecordStatus;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}>;

export class ContentRecordInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentRecordInvariantError";
  }
}

export function createContentRecord(
  input: Readonly<{
    id: string;
    contentType: string;
    reviewDomain?: Exclude<
      import("../review/reviewer-qualification").ReviewerDomain,
      "content-rights"
    >;
    owner: ContentOwnership;
    source?: ContentSource | null;
    currentVersion?: ContentVersionReference | null;
    createdByUserId: string;
    createdAt: Date;
  }>,
): ContentRecord {
  const id = input.id.trim();
  const contentType = input.contentType.trim();
  const owner = normalizeReference(input.owner, "Content owner");
  const source = input.source
    ? normalizeReference(input.source, "Content source")
    : null;
  const currentVersion = input.currentVersion
    ? normalizeVersion(input.currentVersion)
    : null;
  const createdByUserId = input.createdByUserId.trim();

  if (!id || !contentType || !createdByUserId) {
    throw new ContentRecordInvariantError(
      "Content identity, type, and creator are required.",
    );
  }
  if (Number.isNaN(input.createdAt.getTime())) {
    throw new ContentRecordInvariantError(
      "Content creation time must be valid.",
    );
  }

  return Object.freeze({
    id,
    contentType,
    ...(input.reviewDomain ? { reviewDomain: input.reviewDomain } : {}),
    owner,
    source,
    currentVersion,
    activeReviewId: null,
    status: "draft",
    createdByUserId,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  });
}

export function transitionContentRecord(
  record: ContentRecord,
  status: ContentRecordStatus,
  at: Date,
): ContentRecord {
  if (Number.isNaN(at.getTime())) {
    throw new ContentRecordInvariantError("Content update time must be valid.");
  }

  const allowedTransitions: Readonly<
    Record<ContentRecordStatus, readonly ContentRecordStatus[]>
  > = {
    draft: ["in-review", "retired"],
    "in-review": ["draft", "published", "retired"],
    published: ["unpublished", "retired"],
    unpublished: ["published", "retired"],
    retired: [],
  };

  if (!allowedTransitions[record.status].includes(status)) {
    throw new ContentRecordInvariantError(
      `Content cannot transition from ${record.status} to ${status}.`,
    );
  }

  return Object.freeze({ ...record, status, updatedAt: at });
}

export function submitContentForReview(
  record: ContentRecord,
  reviewId: string,
  at: Date,
): ContentRecord {
  const activeReviewId = reviewId.trim();
  if (!activeReviewId) {
    throw new ContentRecordInvariantError("A review ID is required.");
  }
  const inReview = transitionContentRecord(record, "in-review", at);
  return Object.freeze({ ...inReview, activeReviewId });
}

export function reviseContentVersion(
  record: ContentRecord,
  version: ContentVersionReference,
  at: Date,
): ContentRecord & Readonly<{ currentVersion: ContentVersionReference }> {
  if (record.status === "retired" || record.status === "in-review") {
    throw new ContentRecordInvariantError(
      "Content cannot be revised while retired or under review.",
    );
  }
  if (Number.isNaN(at.getTime())) {
    throw new ContentRecordInvariantError("Content update time must be valid.");
  }
  const normalizedVersion = normalizeVersion(version);
  if (
    record.currentVersion?.module === normalizedVersion.module &&
    record.currentVersion.contentId === normalizedVersion.contentId &&
    record.currentVersion.versionId === normalizedVersion.versionId
  ) {
    throw new ContentRecordInvariantError(
      "A content version must change when a new version is registered.",
    );
  }
  return Object.freeze({
    ...record,
    currentVersion: normalizedVersion,
    activeReviewId: null,
    status: "draft",
    updatedAt: at,
  });
}

export function normalizeContentVersionReference(
  version: ContentVersionReference,
): ContentVersionReference {
  return normalizeVersion(version);
}

function normalizeVersion(
  version: ContentVersionReference,
): ContentVersionReference {
  const normalized = {
    module: version.module.trim(),
    contentId: version.contentId.trim(),
    versionId: version.versionId.trim(),
  };
  if (!normalized.module || !normalized.contentId || !normalized.versionId) {
    throw new ContentRecordInvariantError(
      "A content version reference must include its module, content ID, and version ID.",
    );
  }
  return Object.freeze(normalized);
}

function normalizeReference(
  reference: ContentOwnership | ContentSource,
  label: string,
): ContentOwnership | ContentSource {
  const type = reference.type.trim();
  const id = reference.id.trim();
  if (!type || !id) {
    throw new ContentRecordInvariantError(`${label} type and ID are required.`);
  }
  return Object.freeze({ type, id });
}
