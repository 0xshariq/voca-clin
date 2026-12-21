import type { Db } from "mongodb";

export const assessmentLimits = { start: 30, author: 60 } as const;
const windowMs = 60_000;
type Bucket = {
  _id: string;
  recent: Date[];
  expiresAt: Date;
  allowed: boolean;
};

// MongoDB's clock and a single atomic update keep all application instances in sync.
export async function assessmentRetryAfter(
  db: Db,
  learner: string,
  category: keyof typeof assessmentLimits,
) {
  const bucket = await db
    .collection<Bucket>("examination_rate_limits")
    .findOneAndUpdate(
      { _id: `${category}:${learner}` },
      [
        {
          $set: {
            recent: {
              $filter: {
                input: { $ifNull: ["$recent", []] },
                as: "time",
                cond: { $gt: ["$$time", { $subtract: ["$$NOW", windowMs] }] },
              },
            },
          },
        },
        {
          $set: {
            allowed: {
              $lt: [{ $size: "$recent" }, assessmentLimits[category]],
            },
            expiresAt: { $add: ["$$NOW", windowMs] },
          },
        },
        {
          $set: {
            recent: {
              $cond: [
                "$allowed",
                { $concatArrays: ["$recent", ["$$NOW"]] },
                "$recent",
              ],
            },
          },
        },
      ],
      { upsert: true, returnDocument: "after" },
    );
  if (!bucket) throw new Error("Rate check unavailable");
  if (bucket.allowed) return 0;
  return Math.max(
    1,
    Math.ceil(
      (bucket.recent[0].getTime() + 2 * windowMs - bucket.expiresAt.getTime()) /
        1000,
    ),
  );
}
