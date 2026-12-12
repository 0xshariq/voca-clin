import type { PublicationDecision } from "../domain/publication/publication-decision";

export interface PublicationDecisionRepository {
  append(decision: PublicationDecision): Promise<void>;
  listForContent(contentId: string): Promise<readonly PublicationDecision[]>;
}
