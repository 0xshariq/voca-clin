import type { ContentReference } from "../domain/content-record/content-record";

export interface ContentVersionReader {
  exists(reference: ContentReference): Promise<boolean>;
}
