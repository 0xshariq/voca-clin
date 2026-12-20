import "server-only";

import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import {
  type GoalLearningAssociation,
  goalLearningAssociationSchema,
} from "../../../domain/goals/goal-learning-association";
import type { GoalLearningAssociationRepository } from "../../../ports/goal-learning-association-repository";

export const goalLearningAssociationsCollectionName =
  "goal_learning_associations";

type AssociationDocument = Document & {
  _id: ObjectId;
} & GoalLearningAssociation;

export class GoalLearningAssociationMongoRepository
  implements GoalLearningAssociationRepository
{
  private readonly collection: Collection<AssociationDocument>;

  constructor(database: Db) {
    this.collection = database.collection(
      goalLearningAssociationsCollectionName,
    );
  }

  async createOrGet(
    association: GoalLearningAssociation,
  ): Promise<
    Readonly<{ association: GoalLearningAssociation; created: boolean }>
  > {
    try {
      await this.collection.insertOne({
        _id: new ObjectId(),
        ...association,
        revokedAt: null,
      });
      return Object.freeze({ association, created: true });
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      const existing = await this.collection.findOne({
        learnerUserId: association.learnerUserId,
        goalId: association.goalId,
        resourceType: association.resourceType,
        resourceId: association.resourceId,
        revokedAt: null,
      });
      if (!existing) throw error;
      return Object.freeze({
        association: toAssociation(existing),
        created: false,
      });
    }
  }

  async listForGoal(input: {
    goalId: string;
    learnerUserId: string;
  }): Promise<readonly GoalLearningAssociation[]> {
    const documents = await this.collection
      .find(input)
      .sort({ createdAt: -1, _id: -1 })
      .toArray();
    return documents.map(toAssociation);
  }

  async revoke(input: {
    goalId: string;
    learnerUserId: string;
    associationId: string;
    at: Date;
  }): Promise<boolean> {
    const result = await this.collection.updateOne(
      {
        id: input.associationId,
        goalId: input.goalId,
        learnerUserId: input.learnerUserId,
        revokedAt: null,
      },
      {
        $set: { revokedAt: input.at },
      },
    );
    return result.modifiedCount === 1;
  }
}

function toAssociation(document: AssociationDocument): GoalLearningAssociation {
  return goalLearningAssociationSchema.parse({
    id: document.id,
    learnerUserId: document.learnerUserId,
    goalId: document.goalId,
    resourceType: document.resourceType,
    resourceId: document.resourceId,
    createdAt: document.createdAt,
    revokedAt: document.revokedAt,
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
