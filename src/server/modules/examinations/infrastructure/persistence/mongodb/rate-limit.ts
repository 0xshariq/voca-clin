import type { Db } from "mongodb";

export const assessmentLimits = { start: 30, author: 60 } as const;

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
  return retryAfter(
    db,
    `${category}:${learner}`,
    assessmentLimits[category],
    60000,
  );
}

export async function retryAfter(
  db: Db,
  key: string,
  limit: number,
  windowMs: number,
) {
  const bucket = await db
    .collection<Bucket>("examination_rate_limits")
    .findOneAndUpdate(
      { _id: key },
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
              $lt: [{ $size: "$recent" }, limit],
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
  // Older buckets may contain timestamps from a client clock ahead of MongoDB.
  // A rejected request should never advertise more than one full window.
  const remainingMs =
    bucket.recent[0].getTime() + 2 * windowMs - bucket.expiresAt.getTime();
  return Math.max(1, Math.ceil(Math.min(windowMs, remainingMs) / 1000));
}
