import { expect, it, vi } from "vitest";
import { POST } from "@/app/(admin)/admin/examinations/commands/route";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { phase8Migrations } from "@/server/application/composition/phase-8-migrations";
import {
  getDatabase,
  runMigrations,
} from "@/server/infrastructure/persistence/mongodb";
import {
  examinationMigrations,
  examStore,
} from "@/server/modules/examinations";
import { fixture, uuid } from "../../fixtures/examination";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

const actor = vi.hoisted(() => ({
  id: "author",
  role: "content_academic_administrator",
}));
vi.mock("@/server/infrastructure/persistence/mongodb", async (original) => ({
  ...(await original<object>()),
  getDatabase: vi.fn(),
}));
vi.mock("@/server/application/composition/staff-access", () => ({
  evaluateCurrentStaffAccess: async () => ({
    outcome: { status: "authorized", actor: { userId: actor.id } },
    staff: { roles: [actor.role] },
  }),
}));
const command = (body: unknown, key = uuid()) =>
  POST(
    new Request("http://localhost/admin/examinations/commands", {
      method: "POST",
      headers: {
        host: "localhost",
        origin: "http://localhost",
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify(body),
    }),
  );
it("stages an immutable platform candidate without activating it or exposing answer keys", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    vi.mocked(getDatabase).mockResolvedValue(db);
    await runMigrations(db, [...phase8Migrations, ...examinationMigrations]);
    const key = uuid();
    const bank = await (
      await command({ op: "bank", title: "Platform bank" }, key)
    ).json();
    expect(bank.id).toBeTruthy();
    expect(
      await (await command({ op: "bank", title: "Platform bank" }, key)).json(),
    ).toEqual(bank);
    expect((await command({ op: "bank", title: "Changed" }, key)).status).toBe(
      400,
    );
    const { input, exam } = fixture();
    actor.id = "other";
    expect(
      (
        await command({
          op: "question",
          bankId: bank.id,
          retire: false,
          content: input,
        })
      ).status,
    ).toBe(400);
    actor.id = "author";
    const response = await command({
      op: "question",
      bankId: bank.id,
      retire: false,
      content: input,
    });
    const question = await response.json();
    expect(question.id).toBeTruthy();
    expect(question).not.toHaveProperty("key");
    const q = await db
      .collection("question_heads")
      .findOne({ id: question.id });
    const content = {
      ...exam.draft,
      visibility: "eligible_platform",
      settings: { ...exam.draft.settings, evaluationIntent: undefined },
    };
    content.sections[0].groups[0].questions = [
      { id: question.id, version: q?.version },
    ];
    const saved = await (
      await command({ op: "exam", content, action: "activate" })
    ).json();
    expect(saved.id).toBeTruthy();
    expect((await examStore(db).get(saved.id))?.active).toBeNull();
    const record = await (await getGovernanceRuntime(db)).content.findById(
      saved.id,
    );
    expect(record?.status).toBe("draft");
    expect(record?.currentVersion?.module).toBe("examinations");
    expect(
      await examStore(db).version(
        saved.id,
        record?.currentVersion?.versionId ?? "",
      ),
    ).toBeTruthy();
    const token = uuid();
    const imported = await (
      await command({ op: "practice", index: 0 }, token)
    ).json();
    expect(
      await (await command({ op: "practice", index: 0 }, token)).json(),
    ).toEqual(imported);
    expect((await command({ op: "practice", index: 4 })).status).toBe(400);
    const practice = await (await getGovernanceRuntime(db)).content.findById(
      imported.id,
    );
    expect(practice?.status).toBe("draft");
    const candidate = await examStore(db).version(
      imported.id,
      practice?.currentVersion?.versionId ?? "",
    );
    expect(candidate?.questions).toHaveLength(25);
    expect(
      candidate?.questions.every((q) => q.key?.type === "single_choice"),
    ).toBe(true);
    expect((await examStore(db).get(imported.id))?.active).toBeNull();
    expect(
      await db
        .collection("platform_exam_authors")
        .countDocuments({ _id: imported.id, userId: actor.id }),
    ).toBe(1);
    actor.role = "platform_owner";
    expect((await command({ op: "practice", index: 0 })).status).toBe(403);
    expect((await command({ op: "bank", title: "Another bank" })).status).toBe(
      403,
    );
  } finally {
    await test.close();
  }
});
