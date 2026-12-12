import type { PublishedContentReference } from "../domain/curriculum/published-content-reference";

export interface PublishedContentReader {
  isPublished(reference: PublishedContentReference): Promise<boolean>;
}
