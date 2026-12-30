import "server-only";
import type { ClientSession, Db, Document } from "mongodb";

export const resourceLimits = {
  personal: {
    goals: 20,
    banks: 25,
    questions: 2500,
    examinations: 50,
    attempts: 5,
  },
  institution: {
    cohorts: 20,
    cohortLearners: 50,
    banks: 50,
    questions: 5000,
    examinations: 100,
    assignments: 50,
  },
};
type Owner = { kind: "institution" | "personal" | "platform"; id: string };
type Resource =
  | keyof typeof resourceLimits.personal
  | keyof typeof resourceLimits.institution;

export async function requireCapacity(
  db: Db,
  session: ClientSession,
  owner: Owner,
  resource: Resource,
  collection: string,
  filter: Document,
) {
  if (owner.kind === "platform") return;
  const defaults: Partial<Record<Resource, number>> =
    resourceLimits[owner.kind];
  const maximum = defaults[resource];
  if (!maximum) throw new Error("Capacity policy unavailable.");
  const key = JSON.stringify([owner.kind, owner.id, resource]);
  const gate = await db
    .collection<{ _id: string; revision: number; maximum?: number }>(
      "vc_resource_capacity",
    )
    .findOneAndUpdate(
      { _id: key },
      { $inc: { revision: 1 } },
      { upsert: true, session, returnDocument: "after" },
    );
  const limit = gate?.maximum ?? maximum;
  if (!Number.isSafeInteger(limit) || limit < 0)
    throw new Error("Invalid capacity policy.");
  const count = await db
    .collection(collection)
    .countDocuments(filter, { session, limit });
  if (count >= limit)
    throw new Error(
      "Capacity reached. Archive or retire an eligible resource before adding another.",
    );
}
