import { ObjectId } from "mongodb";
import { expect, it, vi } from "vitest";
import { saveCurriculumDraft } from "@/server/application/composition/curriculum-authoring";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { phase8Migrations } from "@/server/application/composition/phase-8-migrations";
import { createReadingDraft } from "@/server/application/composition/reading-drafts";
import {
  getDatabase,
  runMigrations,
} from "@/server/infrastructure/persistence/mongodb";
import { createReferenceItem } from "@/server/modules/curriculum";
import { ReferenceDataMongoRepository } from "@/server/modules/curriculum/infrastructure/persistence/mongodb/reference-data-mongo-repository";
import {
  changeQualification,
  createReviewerQualification,
  startContentReview,
  verifiedSnapshot,
} from "@/server/modules/governance";
import { ReviewerQualificationMongoRepository } from "@/server/modules/governance/infrastructure/persistence/mongodb/reviewer-qualification-mongo-repository";
import { LearningActivityMongoRepository } from "@/server/modules/learning";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

vi.mock("@/server/infrastructure/persistence/mongodb", async (original) => ({
  ...(await original<object>()),
  getDatabase: vi.fn(),
}));
const draft = {
  actorId: "author",
  title: "Reading",
  text: "A short passage",
  reason: "New draft",
  reviewDomain: "general-english" as const,
};
it("binds structured text evaluation to a new draft and refuses media or invalid keys", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    await runMigrations(db, phase8Migrations);
    const content = {
      id: "source",
      version: 9,
      type: "single_choice",
      skills: ["reading"],
      payload: {
        prompt: "Pick a greeting",
        options: [
          { id: "a", text: "Hello" },
          { id: "b", text: "Goodbye" },
        ],
      },
    };
    const evaluation = {
      type: "single_choice",
      answerKey: { correctOptionId: "a" },
    };
    const save = (data: unknown) =>
      createReadingDraft(db, {
        ...draft,
        structured: true,
        text: JSON.stringify(data),
      });
    await expect(save({ content })).rejects.toThrow();
    await expect(
      save({
        content,
        evaluation: { ...evaluation, answerKey: { correctOptionId: "c" } },
      }),
    ).rejects.toThrow();
    await expect(
      save({
        content: {
          ...content,
          type: "speaking_practice",
          payload: {
            prompt: "Hello",
            instructions: "Say hello",
            referenceAudio: { mediaId: "x", version: 1 },
          },
        },
      }),
    ).rejects.toThrow();
    const record = await save({ content, evaluation });
    expect(record).toMatchObject({ status: "draft", contentType: "activity" });
    const stored = await new LearningActivityMongoRepository(
      db,
    ).findByPublishedVersion({
      activityId: record.id,
      publishedVersionId: "1",
    });
    expect(stored?.activity.evaluation).toMatchObject({
      activityId: record.id,
      activityVersion: 1,
      answerKey: { correctOptionId: "a" },
    });
    expect(stored?.activity.content).not.toHaveProperty("evaluation");
  } finally {
    await test.close();
  }
});

it("writes private reading drafts atomically and rejects stale review submission", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    await expect(createReadingDraft(db, draft)).rejects.toThrow();
    expect(await db.collection("learning_activities").countDocuments()).toBe(0);
    await runMigrations(db, phase8Migrations);
    const record = await createReadingDraft(db, draft);
    const runtime = await getGovernanceRuntime(db);
    expect(await runtime.content.findById(record.id)).toMatchObject({
      status: "draft",
      reviewDomain: "general-english",
    });
    expect(
      await new LearningActivityMongoRepository(db).findByPublishedVersion({
        activityId: record.id,
        publishedVersionId: "1",
      }),
    ).toMatchObject({ activity: { content: { title: "Reading" } } });
    const submit = (versionId: string) =>
      startContentReview(
        {
          id: new ObjectId().toHexString(),
          contentId: record.id,
          reason: "Editorial review",
          expectedVersion: {
            module: "learning",
            contentId: record.id,
            versionId,
          },
        },
        {
          unitOfWork: runtime.unitOfWork,
          accessPolicy: { authorize: async () => ({ userId: "author" }) },
        },
      );
    await expect(submit("2")).rejects.toMatchObject({ code: "CONFLICT" });
    await submit("1");
    expect((await runtime.content.findById(record.id))?.status).toBe(
      "in-review",
    );
  } finally {
    await test.close();
  }
});
it("keeps curriculum versions aligned and blocks stale editors and unpublished activities", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    vi.mocked(getDatabase).mockResolvedValue(db);
    await runMigrations(db, phase8Migrations);
    const input = {
      actorId: "author",
      name: "Course",
      reason: "Draft",
      reviewDomain: "general-english" as const,
    };
    const first = await saveCurriculumDraft(input);
    const edit = { ...input, id: first.id, expectedVersion: 1 };
    await expect(
      saveCurriculumDraft({
        ...edit,
        node: {
          label: "Lesson",
          activityId: new ObjectId().toHexString(),
          versionId: "1",
        },
      }),
    ).rejects.toThrow();
    await saveCurriculumDraft({ ...edit, name: "New title" });
    await expect(saveCurriculumDraft(edit)).rejects.toThrow();
    expect(
      (await (await getGovernanceRuntime(db)).content.findById(first.id))
        ?.currentVersion?.versionId,
    ).toBe("2");
  } finally {
    await test.close();
  }
});
it("preserves reviewer history and prevents stale activation after suspension", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    const repo = new ReviewerQualificationMongoRepository(db);
    const now = new Date();
    const pending = createReviewerQualification(
      {
        id: "q",
        staffId: "staff",
        category: "academic",
        domains: ["general-english"],
        expertise: "language",
        qualifications: "test",
        evidence: ["evidence"],
        notes: "pending",
        expiresAt: null,
      },
      "manager",
      now,
    );
    await repo.create(pending);
    const change = {
      actorId: "manager",
      actorStaffId: "manager-id",
      subjectUserId: "reviewer",
      approvedBy: "approver",
      at: now,
      notes: "Decision",
    };
    const verified = changeQualification(pending, {
      ...change,
      status: "verified",
    });
    await repo.save(verified);
    const snapshot = verifiedSnapshot(
      verified,
      "staff",
      "general-english",
      now,
    );
    const refs = new ReferenceDataMongoRepository(db);
    const item = createReferenceItem({
      id: "test",
      category: "language",
      label: "Test",
      status: "inactive",
      sortOrder: 0,
    });
    await refs.insertDraft(item);
    expect(await refs.findActiveById(item.id)).toBeNull();
    expect(await refs.applyChange(item, "activate", snapshot)).toBe(true);
    expect(await refs.applyChange(item, "activate", snapshot)).toBe(false);
    const suspended = changeQualification(verified, {
      ...change,
      status: "suspended",
    });
    await repo.save(suspended);
    await expect(repo.save(suspended)).rejects.toThrow();
    expect((await repo.find("q"))?.history).toHaveLength(3);
    expect(snapshot.revision).toBe(2);
    const session = db.client.startSession();
    try {
      await expect(
        session.withTransaction(() =>
          new ReviewerQualificationMongoRepository(db, session).verify(
            "staff",
            "general-english",
            now,
          ),
        ),
      ).rejects.toThrow();
    } finally {
      await session.endSession();
    }
  } finally {
    await test.close();
  }
});
