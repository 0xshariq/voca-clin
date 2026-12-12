import type { ContentReference } from "../domain/content-record/content-record";
import type { ContentRights } from "../domain/ownership-rights/content-rights";

export interface ContentRightsRepository {
  create(rights: ContentRights): Promise<void>;
  findById(id: string): Promise<ContentRights | null>;
  listForContentVersion(
    contentId: string,
    version: ContentReference,
  ): Promise<readonly ContentRights[]>;
  revoke(rights: ContentRights, expectedStatus: "recorded"): Promise<boolean>;
}
