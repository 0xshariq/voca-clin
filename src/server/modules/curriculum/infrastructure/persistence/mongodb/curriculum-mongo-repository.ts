import "server-only";

import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  ObjectId,
} from "mongodb";
import {
  type Curriculum,
  type CurriculumReferenceIds,
  createCurriculum,
} from "../../../domain/curriculum/curriculum";
import type { CurriculumRepository } from "../../../ports/curriculum-repository";

export const curriculaCollectionName = "curricula";

type CurriculumDocument = Document & {
  _id: ObjectId;
  id: string;
  version: number;
  name: string;
  referenceIds: CurriculumReferenceIds;
  nodes: Curriculum["nodes"];
  status: Curriculum["status"];
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

export class CurriculumMongoRepository implements CurriculumRepository {
  private readonly collection: Collection<CurriculumDocument>;

  constructor(
    database: Db,
    private readonly session?: ClientSession,
  ) {
    this.collection = database.collection(curriculaCollectionName);
  }

  async createVersion(curriculum: Curriculum): Promise<void> {
    await this.collection.insertOne(
      {
        _id: new ObjectId(),
        id: toObjectId(curriculum.id).toHexString(),
        version: curriculum.version,
        name: curriculum.name,
        referenceIds: curriculum.referenceIds,
        nodes: curriculum.nodes,
        status: curriculum.status,
        createdByUserId: curriculum.createdByUserId,
        createdAt: curriculum.createdAt,
        updatedAt: curriculum.updatedAt,
      },
      { session: this.session },
    );
  }

  async findById(input: {
    id: string;
    version?: number;
  }): Promise<Curriculum | null> {
    if (!ObjectId.isValid(input.id)) return null;
    const document = await this.collection.findOne(
      {
        id: new ObjectId(input.id).toHexString(),
        ...(input.version === undefined ? {} : { version: input.version }),
      },
      {
        session: this.session,
        sort: { version: -1 },
      },
    );
    return document ? toCurriculum(document) : null;
  }

  async listForGovernance() {
    const rows = await this.collection
      .find({})
      .sort({ updatedAt: -1, id: 1, version: -1 })
      .limit(100)
      .toArray();
    return rows.map(toCurriculum);
  }

  async listPublished(
    referenceIds: CurriculumReferenceIds = {},
  ): Promise<readonly Curriculum[]> {
    const documents = await this.collection
      .aggregate<CurriculumDocument>(
        [
          { $match: { status: "published" } },
          { $sort: { id: 1, version: -1 } },
          { $group: { _id: "$id", latest: { $first: "$$ROOT" } } },
          { $replaceRoot: { newRoot: "$latest" } },
          {
            $match: Object.fromEntries(
              Object.entries(referenceIds)
                .filter(([, id]) => id)
                .map(([category, id]) => [`referenceIds.${category}`, id]),
            ),
          },
          { $sort: { name: 1, id: 1 } },
        ],
        { session: this.session },
      )
      .toArray();
    return documents.map(toCurriculum);
  }

  async updateStatus(input: {
    id: string;
    version: number;
    expectedStatus: Curriculum["status"];
    curriculum: Curriculum;
  }): Promise<boolean> {
    if (!ObjectId.isValid(input.id)) return false;
    const result = await this.collection.updateOne(
      {
        id: new ObjectId(input.id).toHexString(),
        version: input.version,
        status: input.expectedStatus,
      },
      {
        $set: {
          status: input.curriculum.status,
          updatedAt: input.curriculum.updatedAt,
        },
      },
      { session: this.session },
    );
    return result.modifiedCount === 1;
  }

  async unpublishPublishedVersion(input: {
    id: string;
    version: number;
    updatedAt: Date;
  }): Promise<boolean> {
    if (!ObjectId.isValid(input.id)) return false;
    const result = await this.collection.updateOne(
      {
        id: new ObjectId(input.id).toHexString(),
        version: input.version,
        status: "published",
      },
      { $set: { status: "unpublished", updatedAt: input.updatedAt } },
      { session: this.session },
    );
    return result.modifiedCount === 1;
  }
}

function toObjectId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw new Error("Curriculum IDs must be valid MongoDB ObjectIds.");
  }
  return new ObjectId(id);
}

function toCurriculum(document: CurriculumDocument): Curriculum {
  const curriculum = createCurriculum({
    id: document.id,
    name: document.name,
    referenceIds: document.referenceIds,
    nodes: document.nodes,
    createdByUserId: document.createdByUserId,
    createdAt: document.createdAt,
  });
  return Object.freeze({
    ...curriculum,
    version: document.version,
    status: document.status,
    updatedAt: document.updatedAt,
  });
}
