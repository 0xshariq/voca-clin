import { afterAll, beforeAll, expect, it } from "vitest";
import {
  assessmentPolicy,
  assessmentRuntime,
} from "@/server/application/composition/examinations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb";
import { auditOversightMigrations } from "@/server/modules/audit-oversight";
import {
  engine,
  examinationMigrations,
  examStore,
} from "@/server/modules/examinations";
import { runDeadlineBatch } from "@/worker/handlers/examination-deadlines";
import { fixture, uuid } from "../../fixtures/examination";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let test: Awaited<ReturnType<typeof createMongoTestDatabase>>;
beforeAll(async () => {
  test = await createMongoTestDatabase();
  await runMigrations(test.database, [
    ...auditOversightMigrations,
    ...examinationMigrations,
  ]);
}, 60000);
afterAll(async () => {
  await test?.close();
}, 30000);
async function setup() {
  const db = test.database,
    policy = await assessmentPolicy(db),
    user = "learner";
  const run = <T>(
    fn: (r: ReturnType<typeof assessmentRuntime>) => Promise<T>,
  ) =>
    db.client.withSession((session) =>
      session.withTransaction(() => {
        const runtime = assessmentRuntime(db, user, policy, session);
        return fn({
          ...runtime,
          service: engine(runtime.repo, user, policy, () => 1000),
        });
      }),
    );
  const { input, exam } = fixture();
  const bankId = await run((r) => r.banks.saveBank("Bank"));
  await run((r) => r.banks.save(bankId, input));
  const runtime = assessmentRuntime(db, user, policy);
  const [q] = await runtime.banks.questions(bankId);
  exam.draft.sections[0].groups[0].questions = [
    { id: q.id, version: q.version },
  ];
  const id = await run((r) =>
    r.service.edit(r.owner, exam.draft, undefined, "activate", r.banks.resolve),
  );
  return { db, policy, runtime, run, id, q, bankId, input, exam };
}
it("authoring, concurrent starts, stale writes, cross-owner denial and version-independent limits", async () => {
  const { run, id, db, policy, runtime, bankId, q, input, exam } =
    await setup();
  const request = uuid();
  const begin = () => run((r) => r.service.begin(id, request));
  const [first, other] = await Promise.all([begin(), begin()]);
  expect(first).toBe(other);
  expect(await run((r) => r.service.begin(id, uuid()))).toBe(first);
  const stranger = assessmentRuntime(db, "other", policy);
  expect(await stranger.banks.questions(bankId)).toEqual([]);
  await expect(stranger.service.view(id, first)).rejects.toThrow();
  await expect(stranger.service.begin(id, uuid())).rejects.toThrow();
  const { change } = fixture();
  await run((r) => r.service.mutate(id, first, change));
  const resumed = await runtime.service.view(id, first);
  expect(resumed.state.answers).toEqual([["true"]]);
  expect(JSON.stringify(resumed)).not.toContain('"key"');
  await expect(
    run((r) => r.service.mutate(id, first, { ...change, mutation: uuid() })),
  ).rejects.toThrow(/changed/);
  const submit = { ...change, mutation: uuid(), revision: 1, submit: true };
  await Promise.all(
    [1, 2].map(() => run((r) => r.service.mutate(id, first, submit))),
  );
  expect(await begin()).toBe(first);
  await run((r) =>
    r.banks.save(
      bankId,
      { ...input, key: { type: "true_false", value: false } },
      q,
    ),
  );
  const [newQ] = await runtime.banks.questions(bankId);
  expect(newQ.version).not.toBe(q.version);
  exam.draft.sections[0].groups[0].questions = [
    { id: newQ.id, version: newQ.version },
  ];
  await run((r) =>
    r.service.edit(
      r.owner,
      exam.draft,
      { id, revision: 1 },
      "activate",
      r.banks.resolve,
    ),
  );
  await expect(run((r) => r.service.begin(id, uuid()))).rejects.toThrow(
    /No attempts/,
  );
  const old = await runtime.repo.version(id, resumed.version);
  expect(old?.questions[0].key).toEqual(input.key);
  expect(
    (await runtime.repo.history("learner")).filter((a) => a.examId === id),
  ).toHaveLength(1);
}, 90000);
it("runs simultaneous disconnected deadline batches after downtime with a tied revocation", async () => {
  const one = await setup(),
    two = await setup();
  const a = await one.run((r) => r.service.begin(one.id, uuid()));
  const b = await two.run((r) => r.service.begin(two.id, uuid()));
  const db = test.database;
  const loss = async (item: { id: string }) =>
    item.id === b
      ? {
          effective: 61000,
          actor: "owner",
          source: "access",
          kind: "revocation" as const,
          reason: "withdrawn",
        }
      : null;
  expect((await runDeadlineBatch(db, loss, () => 60999)).checked).toBe(0);
  const failed = await runDeadlineBatch(
    db,
    async () => {
      throw new Error("interrupted");
    },
    () => 65000,
    1,
  );
  expect(failed.failed).toHaveLength(1);
  const batches = await Promise.all(
    [1, 2].map(() => runDeadlineBatch(db, loss, () => 80000)),
  );
  expect(batches.flatMap((r) => r.failed)).toEqual([]);
  expect(await examStore(db).attempt("learner", one.id, a)).toMatchObject({
    status: "expired",
    submitted: 61000,
    updated: 80000,
  });
  expect(await examStore(db).attempt("learner", two.id, b)).toMatchObject({
    status: "frozen",
    submitted: null,
    deadline: 61000,
  });
  expect((await runDeadlineBatch(db, loss, () => 90000)).checked).toBe(0);
}, 90000);
it("requires exact platform rights, approved publication, learner eligibility and independent valid grants", async () => {
  const db = test.database,
    policy = await assessmentPolicy(db);
  const { version: v, attempt } = fixture();
  const { ObjectId } = await import("mongodb");
  const { getGovernanceRuntime } = await import(
    "@/server/application/composition/governance"
  );
  const { EntitlementGrantMongoRepository } = await import(
    "@/server/modules/commercial"
  );
  const governance = await getGovernanceRuntime(db);
  const oid = () => new ObjectId().toHexString();
  const id = oid(),
    at = new Date(1),
    user = "platform-user";
  const version = {
    module: "examinations",
    contentId: id,
    versionId: v.version,
  };
  v.id = id;
  v.owner = { kind: "platform", id: "platform" };
  v.definition.visibility = "eligible_platform";
  delete v.definition.settings.evaluationIntent;
  const reviewId = oid();
  await governance.content.create({
    id,
    contentType: "examination",
    owner: { type: "platform", id: "platform" },
    source: null,
    currentVersion: version,
    activeReviewId: reviewId,
    status: "published",
    createdByUserId: "author",
    createdAt: at,
    updatedAt: at,
  });
  await governance.reviews.create({
    id: reviewId,
    contentId: id,
    version,
    startedByUserId: "author",
    reviewerUserId: "reviewer",
    decision: "approved",
    decisionReason: "Reviewed",
    startedAt: at,
    decidedAt: new Date(2),
  });
  const grants = new EntitlementGrantMongoRepository(db);
  const grant = {
    id: uuid(),
    subjectUserId: user,
    source: { kind: "personal" as const, userId: user },
    capabilities: ["learn"],
    startsAt: at,
    endsAt: null,
    revokedAt: null,
  };
  await grants.create(grant);
  expect(await policy.eligible(v, user)).toBe(false);
  await governance.rights.create({
    id: oid(),
    contentId: id,
    version,
    permittedUse: "test",
    permissionEvidenceReference: "test",
    recordedByUserId: "reviewer",
    status: "recorded",
    recordedAt: at,
    revokedAt: null,
  });
  expect(await policy.eligible(v, user)).toBe(false);
  const eligibility = {
    id: uuid(),
    learner: user,
    examId: id,
    version: v.version,
    startsAt: at,
    endsAt: null,
    revokedAt: null,
    issuedAt: at,
    issuedBy: "test",
    provenance: "isolated fixture",
  };
  await db.collection("examination_eligibility").insertOne(eligibility);
  expect(await policy.eligible(v, user)).toBe(false);
  const examGrant = { ...grant, id: uuid(), capabilities: ["examinations"] };
  await grants.create(examGrant);
  expect(await policy.eligible(v, user)).toBe(true);
  expect(await policy.eligible({ ...v, version: uuid() }, user)).toBe(false);
  expect(await policy.eligible(v, "other")).toBe(false);
  const active = {
    ...attempt,
    context: "platform:platform",
    learner: user,
    version: v.version,
    examId: id,
  };
  await grants.revoke({
    grantId: examGrant.id,
    subjectUserId: user,
    at: new Date(5000),
  });
  expect(await policy.eligible(v, user)).toBe(false);
  await grants.create({ ...examGrant, id: uuid(), startsAt: new Date(5001) });
  expect(await policy.eligible(v, user)).toBe(true);
  expect(await policy.loss(active, 61000)).toMatchObject({
    kind: "revocation",
    effective: 5000,
  });
  await db.collection("examination_eligibility").updateOne(
    { id: eligibility.id },
    {
      $set: {
        revokedAt: new Date(3000),
        actor: "reviewer",
        reason: "withdrawn",
      },
    },
  );
  expect(await policy.eligible(v, user)).toBe(false);
  expect(await policy.loss(active, 61000)).toMatchObject({
    actor: "reviewer",
    effective: 3000,
  });
}, 60000);
it("retirement blocks fresh starts while an existing attempt can race the expiry worker only once", async () => {
  const { run, id, db, exam, runtime } = await setup();
  const active = await run((r) => r.service.begin(id, uuid()));
  await run((r) =>
    r.service.edit(
      r.owner,
      exam.draft,
      { id, revision: 1 },
      "retire",
      r.banks.resolve,
    ),
  );
  expect(await run((r) => r.service.begin(id, uuid()))).toBe(active);
  const { change } = fixture();
  const [manual, automatic] = await Promise.allSettled([
    run((r) => r.service.mutate(id, active, { ...change, submit: true })),
    runDeadlineBatch(
      db,
      async () => null,
      () => 61000,
    ),
  ]);
  expect(automatic.status).toBe("fulfilled");
  const terminal = await runtime.repo.attempt("learner", id, active);
  expect(terminal?.status).toBe(
    manual.status === "fulfilled" ? "submitted" : "expired",
  );
  expect(terminal?.revision).toBe(1);
  expect(
    await db
      .collection("vc_audit_records")
      .countDocuments({ resourceId: active }),
  ).toBe(2);
  await expect(run((r) => r.service.begin(id, uuid()))).rejects.toThrow();
  expect(
    (await runtime.repo.history("learner")).filter((a) => a.examId === id),
  ).toHaveLength(1);
}, 60000);
