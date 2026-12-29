import "server-only";

import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  ObjectId,
} from "mongodb";
import {
  type CompetencyDefinition,
  competencyDefinitionSchema,
} from "../../../domain/competency/competency";
import type { CompetencyRepository } from "../../../ports/competency-repository";

export const competencyDefinitionsCollectionName = "competency_definitions";

type CompetencyDocument = Document & {
  _id: ObjectId;
  id: string;
  version: number;
  code: string;
  name: string;
  description: string;
  learningOutcomes: string[];
  parentCompetencyId: string | null;
  parentCompetencyVersion: number | null;
  skills: CompetencyDefinition["skills"];
  category: string;
  domain: CompetencyDefinition["domain"];
  lifecycle: CompetencyDefinition["lifecycle"];
  approvalReference: string;
  createdAt: Date;
};

export class CompetencyMongoRepository implements CompetencyRepository {
  private readonly collection: Collection<CompetencyDocument>;

  constructor(
    database: Db,
    private readonly session?: ClientSession,
  ) {
    this.collection = database.collection(competencyDefinitionsCollectionName);
  }

  async createFirstVersion(definition: CompetencyDefinition): Promise<boolean> {
    if (definition.version !== 1) return false;
    if (!(await this.hasValidParentReference(definition))) return false;
    try {
      await this.collection.insertOne(toDocument(definition), {
        session: this.session,
      });
      return true;
    } catch (error) {
      if (isDuplicateKeyError(error)) return false;
      throw error;
    }
  }

  async appendVersion(input: {
    definition: CompetencyDefinition;
    expectedCurrentVersion: number;
  }): Promise<boolean> {
    const current = await this.findCurrent(input.definition.id);
    if (
      !current ||
      current.version !== input.expectedCurrentVersion ||
      input.definition.version !== current.version + 1 ||
      !(await this.hasValidParentReference(input.definition))
    ) {
      return false;
    }
    try {
      await this.collection.insertOne(toDocument(input.definition), {
        session: this.session,
      });
      return true;
    } catch (error) {
      if (isDuplicateKeyError(error)) return false;
      throw error;
    }
  }

  async findVersion(input: {
    competencyId: string;
    version: number;
  }): Promise<CompetencyDefinition | null> {
    const document = await this.collection.findOne(
      {
        id: input.competencyId,
        version: input.version,
      },
      { session: this.session },
    );
    return document ? toCompetencyDefinition(document) : null;
  }

  async findCurrent(
    competencyId: string,
  ): Promise<CompetencyDefinition | null> {
    const document = await this.collection.findOne(
      { id: competencyId },
      { sort: { version: -1 }, session: this.session },
    );
    return document ? toCompetencyDefinition(document) : null;
  }

  async listCurrent(
    input: { afterId?: string; limit?: number } = {},
  ): Promise<readonly CompetencyDefinition[]> {
    const limit = input.limit ?? 100;
    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 500 ||
      (input.afterId !== undefined && !input.afterId.trim())
    ) {
      throw new Error("The competency page request is invalid.");
    }
    const pipeline = [
      { $sort: { id: 1, version: -1 } },
      { $group: { _id: "$id", definition: { $first: "$$ROOT" } } },
      ...(input.afterId ? [{ $match: { _id: { $gt: input.afterId } } }] : []),
      { $sort: { _id: 1 } },
      { $limit: limit },
      { $replaceRoot: { newRoot: "$definition" } },
    ];
    const documents = await this.collection
      .aggregate<CompetencyDocument>(pipeline)
      .toArray();
    return documents.map(toCompetencyDefinition);
  }

  private async hasValidParentReference(
    definition: CompetencyDefinition,
  ): Promise<boolean> {
    let parentId = definition.parentCompetencyId;
    let parentVersion = definition.parentCompetencyVersion;
    const visited = new Set([definition.id]);
    while (parentId !== null && parentVersion !== null) {
      if (visited.has(parentId)) return false;
      visited.add(parentId);
      const parent = await this.findVersion({
        competencyId: parentId,
        version: parentVersion,
      });
      if (!parent || parent.lifecycle !== "active") return false;
      parentId = parent.parentCompetencyId;
      parentVersion = parent.parentCompetencyVersion;
    }
    return parentId === null && parentVersion === null;
  }
}

function toDocument(definition: CompetencyDefinition): CompetencyDocument {
  return {
    _id: new ObjectId(),
    ...definition,
  };
}

function toCompetencyDefinition(
  document: CompetencyDocument,
): CompetencyDefinition {
  return competencyDefinitionSchema.parse({
    id: document.id,
    version: document.version,
    code: document.code,
    name: document.name,
    description: document.description,
    learningOutcomes: document.learningOutcomes,
    parentCompetencyId: document.parentCompetencyId,
    parentCompetencyVersion: document.parentCompetencyVersion,
    skills: document.skills,
    category: document.category,
    domain: document.domain,
    lifecycle: document.lifecycle,
    approvalReference: document.approvalReference,
    createdAt: document.createdAt,
  });
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}
