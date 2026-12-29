import { requireCapacity } from "@/server/infrastructure/persistence/mongodb/resource-capacity";
import "server-only";

import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import type { OrganizationCohort } from "../../../domain/cohort/cohort";
import { createOrganizationCohort } from "../../../domain/cohort/cohort";
import type { CohortRepository } from "../../../ports/cohort-repository";

export const organizationCohortsCollectionName = "organization_cohorts";
type CohortDocument = Document & {
  _id: ObjectId;
  organizationId: string;
  name: string;
  description: string | null;
  status: OrganizationCohort["status"];
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

export class CohortMongoRepository implements CohortRepository {
  private readonly collection: Collection<CohortDocument>;
  constructor(private readonly database: Db) {
    this.collection = database.collection(organizationCohortsCollectionName);
  }
  async create(cohort: OrganizationCohort): Promise<void> {
    await this.database.client.withSession((session) =>
      session.withTransaction(async () => {
        await requireCapacity(
          this.database,
          session,
          { kind: "institution", id: cohort.organizationId },
          "cohorts",
          organizationCohortsCollectionName,
          { organizationId: cohort.organizationId, status: "active" },
        );
        await this.collection.insertOne(
          {
            _id: new ObjectId(cohort.id),
            organizationId: cohort.organizationId,
            name: cohort.name,
            description: cohort.description,
            status: cohort.status,
            createdByUserId: cohort.createdByUserId,
            createdAt: cohort.createdAt,
            updatedAt: cohort.updatedAt,
          },
          { session },
        );
      }),
    );
  }
  async findByIdForTenant(input: {
    organizationId: string;
    cohortId: string;
  }): Promise<OrganizationCohort | null> {
    if (!ObjectId.isValid(input.cohortId)) return null;
    const doc = await this.collection.findOne({
      _id: new ObjectId(input.cohortId),
      organizationId: input.organizationId,
    });
    return doc ? toCohort(doc) : null;
  }
  async listForTenant(input: {
    organizationId: string;
  }): Promise<readonly OrganizationCohort[]> {
    return (
      await this.collection
        .find({ organizationId: input.organizationId })
        .sort({ name: 1, _id: 1 })
        .toArray()
    ).map(toCohort);
  }
  async updateForTenant(input: {
    organizationId: string;
    cohortId: string;
    name: string;
    description: string | null;
    at: Date;
  }): Promise<boolean> {
    if (!ObjectId.isValid(input.cohortId)) return false;
    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(input.cohortId),
        organizationId: input.organizationId,
        status: "active",
      },
      {
        $set: {
          name: input.name,
          description: input.description,
          updatedAt: input.at,
        },
      },
    );
    return result.modifiedCount === 1;
  }
}
function toCohort(doc: CohortDocument): OrganizationCohort {
  const cohort = createOrganizationCohort({
    id: doc._id.toHexString(),
    organizationId: doc.organizationId,
    name: doc.name,
    description: doc.description,
    createdByUserId: doc.createdByUserId,
    at: doc.createdAt,
  });
  return Object.freeze({
    ...cohort,
    status: doc.status,
    updatedAt: doc.updatedAt,
  });
}
