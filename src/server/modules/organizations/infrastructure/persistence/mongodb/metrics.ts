import type { Db } from "mongodb";
import { organizationAssignmentsCollectionName } from "./assignment-mongo-repository";
import { organizationCohortsCollectionName } from "./cohort-mongo-repository";
import { organizationMembershipsCollectionName } from "./membership-mongo-repository";
import { organizationsCollectionName } from "./organization-mongo-repository";

export async function countOrganizationAggregates(db: Db): Promise<
  Readonly<{
    organizations: number;
    acceptedMemberships: number;
    cohorts: number;
    assignments: number;
  }>
> {
  const [organizations, acceptedMemberships, cohorts, assignments] =
    await Promise.all([
      db.collection(organizationsCollectionName).countDocuments({}),
      db
        .collection(organizationMembershipsCollectionName)
        .countDocuments({ status: "active" }),
      db.collection(organizationCohortsCollectionName).countDocuments({}),
      db.collection(organizationAssignmentsCollectionName).countDocuments({}),
    ]);
  return Object.freeze({
    organizations,
    acceptedMemberships,
    cohorts,
    assignments,
  });
}
