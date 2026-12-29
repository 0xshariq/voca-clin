import "server-only";
import { type Db, ObjectId } from "mongodb";
import { resolveEntitlement } from "@/server/modules/commercial/domain/entitlement-grant/entitlement-grant";
import { EntitlementGrantMongoRepository } from "@/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository";
import { organizationsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/organization-mongo-repository";

export async function hasSponsoredAccess(
  db: Db,
  organizationId: string,
  userId: string,
  capability: "learn" | "examinations",
  at: Date,
) {
  if (!ObjectId.isValid(organizationId)) return false;
  const org = await db
    .collection(organizationsCollectionName)
    .findOne(
      { _id: new ObjectId(organizationId), status: "active" },
      { projection: { pilot: 1, sponsorship: 1 } },
    );
  if (!org) return false;
  if (!org.pilot && !org.sponsorship) return true;
  const grants = await new EntitlementGrantMongoRepository(
    db,
  ).findCurrentForUser({ userId, at });
  return resolveEntitlement({ grants, capability, userId, at }).grants.some(
    (grant) =>
      grant.source.kind === "organization" &&
      grant.source.organizationId === organizationId,
  );
}
