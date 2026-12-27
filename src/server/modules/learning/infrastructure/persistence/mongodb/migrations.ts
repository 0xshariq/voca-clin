import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { activityAttemptsCollectionName } from "./activity-attempt-mongo-repository";
import { learningActivitiesCollectionName } from "./learning-activity-mongo-repository";
import { learningEnrolmentsCollectionName } from "./learning-enrolment-mongo-repository";

export const learningMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-17-learning-activities-001",
    description: "Add immutable numeric learning activity versions",
    async up(database) {
      await database
        .collection(learningActivitiesCollectionName)
        .createIndex(
          { activityId: 1, activityVersion: 1 },
          { unique: true, name: "unique_learning_activity_version" },
        );
    },
  },
  {
    version: "2026-12-18-learning-activities-002",
    description: "Map opaque published versions to immutable activity versions",
    async up(database) {
      const activities = database.collection(learningActivitiesCollectionName);
      const attempts = database.collection(activityAttemptsCollectionName);
      const [unmappedActivities, unmappedAttempts] = await Promise.all([
        activities.countDocuments({ publishedVersionId: { $exists: false } }),
        attempts.countDocuments({ publishedVersionId: { $exists: false } }),
      ]);
      if (unmappedActivities || unmappedAttempts) {
        throw new Error(
          "Learning version mapping migration found legacy activities or attempts without an opaque published version ID; resolve them before migrating.",
        );
      }

      await database.collection(learningActivitiesCollectionName).createIndex(
        { activityId: 1, publishedVersionId: 1 },
        {
          unique: true,
          partialFilterExpression: {
            publishedVersionId: { $type: "string" },
          },
          name: "unique_learning_activity_published_version",
        },
      );
      await attempts.createIndex(
        {
          learnerUserId: 1,
          activityId: 1,
          activityVersion: 1,
          publishedVersionId: 1,
          learningEnrolmentId: 1,
          organizationAssignmentId: 1,
          updatedAt: -1,
        },
        { name: "activity_attempt_exact_version_by_context" },
      );
    },
  },
  {
    version: "2026-12-17-learning-enrolments-001",
    description: "Add enrollment identity and active uniqueness indexes",
    async up(database) {
      const collection = database.collection(learningEnrolmentsCollectionName);
      await collection.createIndex(
        {
          learnerUserId: 1,
          curriculumId: 1,
          curriculumVersion: 1,
          "context.kind": 1,
          "context.organizationId": 1,
          "context.assignmentId": 1,
        },
        {
          unique: true,
          partialFilterExpression: { status: "active" },
          name: "unique_active_learning_enrolment_context",
        },
      );
      await collection.createIndex(
        { learnerUserId: 1, enrolledAt: -1, _id: -1 },
        { name: "learning_enrolment_history_by_learner" },
      );
    },
  },
  {
    version: "2026-12-17-learning-attempts-001",
    description: "Add idempotent activity attempt and learner history indexes",
    async up(database) {
      const collection = database.collection(activityAttemptsCollectionName);
      await collection.createIndex(
        { learnerUserId: 1, idempotencyKey: 1 },
        { unique: true, name: "unique_activity_attempt_idempotency_key" },
      );
      await collection.createIndex(
        { learnerUserId: 1, startedAt: -1, _id: -1 },
        { name: "activity_attempt_history_by_learner" },
      );
      await collection.createIndex(
        {
          learnerUserId: 1,
          activityId: 1,
          activityVersion: 1,
          learningEnrolmentId: 1,
          organizationAssignmentId: 1,
          updatedAt: -1,
        },
        { name: "activity_attempt_latest_by_activity_context" },
      );
    },
  },
  {
    version: "2026-12-26-learning-completion-001",
    description: "Index completed attempts and enrolments for completion reads",
    async up(database) {
      await database
        .collection(activityAttemptsCollectionName)
        .createIndex(
          { learnerUserId: 1, status: 1, completedAt: -1 },
          { name: "activity_attempt_learner_completed" },
        );
      await database
        .collection(activityAttemptsCollectionName)
        .createIndex(
          { learnerUserId: 1, learningEnrolmentId: 1, status: 1 },
          { name: "activity_attempt_enrolment_status" },
        );
      await database
        .collection(learningEnrolmentsCollectionName)
        .createIndex(
          { learnerUserId: 1, status: 1 },
          { name: "learning_enrolment_learner_status" },
        );
    },
  },
  {
    version: "2026-12-27-learning-institutional-001",
    description:
      "Index institutional assignment enrolments and deadline start checks",
    async up(database) {
      await database.collection(learningEnrolmentsCollectionName).createIndex(
        {
          "context.kind": 1,
          "context.organizationId": 1,
          "context.assignmentId": 1,
        },
        { name: "learning_enrolment_institutional_assignment" },
      );
      await database
        .collection(activityAttemptsCollectionName)
        .createIndex(
          { learnerUserId: 1, learningEnrolmentId: 1, startedAt: 1 },
          { name: "activity_attempt_enrolment_started" },
        );
    },
  },
];
