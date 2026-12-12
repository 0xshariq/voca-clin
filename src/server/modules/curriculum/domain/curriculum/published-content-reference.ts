export type PublishedContentReference = Readonly<{
  module: string;
  contentId: string;
  versionId: string;
}>;

export class PublishedContentReferenceInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PublishedContentReferenceInvariantError";
  }
}

export function createPublishedContentReference(
  input: PublishedContentReference,
): PublishedContentReference {
  const module = input.module.trim();
  const contentId = input.contentId.trim();
  const versionId = input.versionId.trim();
  if (!module || !contentId || !versionId) {
    throw new PublishedContentReferenceInvariantError(
      "A published content reference requires a module, content ID, and version ID.",
    );
  }
  return Object.freeze({ module, contentId, versionId });
}
