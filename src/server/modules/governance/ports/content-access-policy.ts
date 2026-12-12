export type ContentGovernanceAction =
  | "content.read"
  | "content.register"
  | "content.version.register"
  | "content.rights.record"
  | "content.rights.revoke"
  | "content.review.submit"
  | "content.review.decide"
  | "content.publish"
  | "content.unpublish"
  | "content.retire";

export interface ContentAccessPolicy {
  authorize(
    input: Readonly<{
      action: ContentGovernanceAction;
      contentId?: string;
    }>,
  ): Promise<Readonly<{ userId: string }>>;
}
