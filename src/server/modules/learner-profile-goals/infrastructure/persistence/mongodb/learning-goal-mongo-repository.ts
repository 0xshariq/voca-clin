import { requireCapacity } from "@/server/infrastructure/persistence/mongodb/resource-capacity";
import "server-only";

import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import {
  type LearningGoal,
  learningGoalSchema,
} from "../../../domain/goals/learning-goal";
import type { LearningGoalRepository } from "../../../ports/learning-goal-repository";

export const learningGoalsCollectionName = "learning_goals";

type LearningGoalDocument = Document & {
  _id: ObjectId;
  id: string;
  learnerUserId: string;
  kind: "generic";
  title: string;
  description: string | null;
  targetDate: Date | null;
  status: LearningGoal["status"];
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export class LearningGoalMongoRepository implements LearningGoalRepository {
  private readonly collection: Collection<LearningGoalDocument>;

  constructor(private readonly database: Db) {
    this.collection = database.collection(learningGoalsCollectionName);
  }

  async create(goal: LearningGoal): Promise<void> {
    await this.database.client.withSession((session) =>
      session.withTransaction(async () => {
        if (goal.status === "active")
          await requireCapacity(
            this.database,
            session,
            { kind: "personal", id: goal.learnerUserId },
            "goals",
            learningGoalsCollectionName,
            { learnerUserId: goal.learnerUserId, status: "active" },
          );
        await this.collection.insertOne(
          { _id: new ObjectId(), ...goal },
          { session },
        );
      }),
    );
  }

  async findByIdForLearner(input: {
    goalId: string;
    learnerUserId: string;
  }): Promise<LearningGoal | null> {
    const document = await this.collection.findOne({
      id: input.goalId,
      learnerUserId: input.learnerUserId,
    });
    return document ? toLearningGoal(document) : null;
  }

  async listForLearner(input: {
    learnerUserId: string;
    includeArchived?: boolean;
  }): Promise<readonly LearningGoal[]> {
    const documents = await this.collection
      .find({
        learnerUserId: input.learnerUserId,
        ...(input.includeArchived ? {} : { status: { $ne: "archived" } }),
      })
      .sort({ createdAt: -1, _id: -1 })
      .toArray();
    return documents.map(toLearningGoal);
  }

  async updateIfRevision(input: {
    goal: LearningGoal;
    expectedRevision: number;
  }): Promise<boolean> {
    const { goal, expectedRevision } = input;
    if (goal.revision !== expectedRevision + 1) return false;
    return this.database.client.withSession((session) =>
      session.withTransaction(async () => {
        const current = await this.collection.findOne(
          {
            id: goal.id,
            learnerUserId: goal.learnerUserId,
            revision: expectedRevision,
          },
          { session },
        );
        if (!current) return false;
        if (goal.status === "active" && current.status !== "active")
          await requireCapacity(
            this.database,
            session,
            { kind: "personal", id: goal.learnerUserId },
            "goals",
            learningGoalsCollectionName,
            { learnerUserId: goal.learnerUserId, status: "active" },
          );
        const result = await this.collection.updateOne(
          {
            id: goal.id,
            learnerUserId: goal.learnerUserId,
            revision: expectedRevision,
            status: { $nin: ["archived", "completed"] },
          },
          {
            $set: {
              title: goal.title,
              description: goal.description,
              targetDate: goal.targetDate,
              status: goal.status,
              revision: goal.revision,
              updatedAt: goal.updatedAt,
            },
          },
          { session },
        );
        return result.modifiedCount === 1;
      }),
    );
  }
}

function toLearningGoal(document: LearningGoalDocument): LearningGoal {
  return learningGoalSchema.parse({
    id: document.id,
    learnerUserId: document.learnerUserId,
    kind: document.kind,
    title: document.title,
    description: document.description,
    targetDate: document.targetDate,
    status: document.status,
    revision: document.revision,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}
