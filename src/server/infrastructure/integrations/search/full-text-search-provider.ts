import "server-only";
import type { Db } from "mongodb";

export type DiscoveryProjection = {
  audience?: "public" | "learner";
  approvalId: string;
  kind: "curriculum" | "learning" | "examinations";
  resourceId: string;
  version: string;
  title: string;
};

export interface SearchProvider {
  search(
    query: string,
    offset: number,
    learner?: boolean,
  ): Promise<DiscoveryProjection[]>;
}

export class MongoSearchProvider implements SearchProvider {
  constructor(private readonly database: Db) {}

  async search(query: string, offset: number, learner = false) {
    if (
      !query.trim() ||
      query.length > 100 ||
      !Number.isInteger(offset) ||
      offset < 0 ||
      offset >= 1000
    ) {
      throw new RangeError("Invalid discovery query.");
    }
    return this.database
      .collection<DiscoveryProjection>("public_discovery")
      .find({
        ...(learner ? {} : { audience: { $ne: "learner" } }),
        $text: { $search: query, $language: "english" },
      })
      .sort({ score: { $meta: "textScore" }, approvalId: 1 })
      .skip(offset)
      .limit(50)
      .maxTimeMS(3000)
      .toArray();
  }
}
