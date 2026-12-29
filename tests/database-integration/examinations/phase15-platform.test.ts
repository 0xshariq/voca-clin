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
    actor.role = "platform_owner";
    expect((await command({ op: "bank", title: "Another bank" })).status).toBe(
      403,
    );
  } finally {
    await test.close();
  }
});
