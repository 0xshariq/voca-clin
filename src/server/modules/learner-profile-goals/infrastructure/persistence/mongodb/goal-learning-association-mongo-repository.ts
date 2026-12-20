import "server-only";

import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  ObjectId,
} from "mongodb";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  type GoalLearningAssociation,
  goalLearningAssociationSchema,
} from "../../../domain/goals/goal-learning-association";
import type { GoalLearningAssociationRepository } from "../../../ports/goal-learning-association-repository";
import { learningGoalsCollectionName } from "./learning-goal-mongo-repository";

export const goalLearningAssociationsCollectionName =
  "goal_learning_associations";

type AssociationDocument = Document & {
  _id: ObjectId;
} & GoalLearningAssociation;

export class GoalLearningAssociationMongoRepository
  implements GoalLearningAssociationRepository
{
  private readonly collection: Collection<AssociationDocument>;

  constructor(private readonly database: Db) {
    this.collection = database.collection(
      goalLearningAssociationsCollectionName,
    );
  }

  private withActiveGoal<T>(
    owner: { goalId: string; learnerUserId: string },
    write: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    return this.database.client.withSession((session) =>
      session.withTransaction(async () => {
        // A real write conflicts with concurrent lifecycle changes, unlike a snapshot read.
        const guard = await this.database
          .collection(learningGoalsCollectionName)
          .updateOne(
            {
              id: owner.goalId,
              learnerUserId: owner.learnerUserId,
              status: "active",
            },
            { $inc: { associationRevision: 1 } },
            { session },
          );
        if (!guard.matchedCount)
          throw new ApplicationError(
            applicationErrorCodes.notFound,
            "An active learning goal was not found.",
          );
        return write(session);
      }),
    );
  }

  async createOrGet(
    association: GoalLearningAssociation,
  ): Promise<
    Readonly<{ association: GoalLearningAssociation; created: boolean }>
  > {
    let conflict: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await this.withActiveGoal(association, (session) =>
          this.collection.insertOne(
            {
              _id: new ObjectId(),
              ...association,
              revokedAt: null,
            },
            { session },
          ),
        );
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
        if (!existing) {
          // The duplicate may have been revoked after the transaction aborted.
          conflict = error;
          continue;
        }
        return Object.freeze({
          association: toAssociation(existing),
          created: false,
        });
      }
    }
    throw conflict;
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
    const result = await this.withActiveGoal(input, (session) =>
      this.collection.updateOne(
        {
          id: input.associationId,
          goalId: input.goalId,
          learnerUserId: input.learnerUserId,
          revokedAt: null,
        },
        {
          $set: { revokedAt: input.at },
        },
        { session },
      ),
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
