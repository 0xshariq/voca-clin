import { expect, it } from "vitest";
import { applyEnforcement } from "@/server/application/composition/enforcement";
import {
  createEnforcementDecision,
  createTrustSafetyAppeal,
  createTrustSafetyReport,
  TrustSafetyMongoRepository,
} from "@/server/modules/trust-safety";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

it("scopes report history and decisions, rolls back failed submission and serializes duplicate claims", async () => {
  const test = await createMongoTestDatabase();
  const db = test.database;
  const repo = new TrustSafetyMongoRepository(db);
  const now = new Date();
  try {
    for (const [id, user, org] of [
      ["personal", "one", null],
      ["institution", "one", "a"],
      ["other", "two", "a"],
      ["unrelated", "one", "b"],
    ] as const) {
      await repo.insertReport(
        createTrustSafetyReport({
          id,
          category: "other",
          source: org ? "institution_user" : "learner",
          reporterUserId: user,
          reporterOrganizationId: org,
          subjectReference: "incident",
          summary: "Details",
          createdAt: now,
        }),
      );
    }
    expect(
      (await repo.reportsFor("one", null, false)).map((item) => item.id),
    ).toEqual(["personal"]);
    expect(
      (await repo.reportsFor("one", "a", false)).map((item) => item.id),
    ).toEqual(["institution"]);
    expect(await repo.reportsFor("one", "a", true)).toHaveLength(2);
    const decision = createEnforcementDecision({
      id: "decision",
      caseId: "case",
      operation: "formal_warning",
      subjectReference: "one",
      rationale: "Warning",
      decidedAt: now,
      decidedByUserId: "staff",
    });
    await repo.insertDecision(decision);
    expect(await repo.decisionsFor("one", true, now)).toHaveLength(0);
    expect(await repo.decisionsFor("two", false, now)).toHaveLength(0);
    expect(
      await repo.decisionsFor("one", false, new Date(now.getTime() - 1)),
    ).toHaveLength(0);
    const file = (id: string, abort = false) =>
      db.client.withSession((session) =>
        session.withTransaction(async () => {
          const write = new TrustSafetyMongoRepository(db, session);
          await write.insertAppeal(
            createTrustSafetyAppeal({
              id,
              decision,
              filedByKind: "learner",
              filedByReference: "one",
              appealReason: "Review",
              filedAt: now,
            }),
          );
          if (abort) throw new Error("Audit failure");
        }),
      );
    await expect(file("rollback", true)).rejects.toThrow("Audit failure");
    expect(await repo.listAppeals()).toHaveLength(0);
    const result = await Promise.allSettled([file("first"), file("second")]);
    expect(result.filter((item) => item.status === "fulfilled")).toHaveLength(
      1,
    );
    expect(await repo.listAppeals()).toHaveLength(1);
    expect((await repo.decisionsFor("one", false, now))[0].appeal?.status).toBe(
      "submitted",
    );
  } finally {
    await test.close();
  }
});

it("rolls back enforcement, rejects restoration of closed accounts and isolates invalidated attempts", async () => {
  const test = await createMongoTestDatabase();
  const db = test.database;
  const now = new Date();
  const repo = new TrustSafetyMongoRepository(db);
  const decision = {
    id: "test-decision",
    caseId: "case",
    subjectReference: "learner",
    rationale: "Test",
    decidedAt: now,
    decidedByUserId: "staff",
    approvalRequestId: "approval",
    availableToAffectedPartyAt: now,
    remedy: null,
    operation: "account_suspension" as const,
  };
  const users = db.collection<{ _id: string; status: string }>(
    "vc_identity_users",
  );
  try {
    await users.insertOne({ _id: "learner", status: "active" });
    await expect(
      db.client.withSession((session) =>
        session.withTransaction(async () => {
          await applyEnforcement(db, session, decision);
          throw new Error("Rollback");
        }),
      ),
    ).rejects.toThrow("Rollback");
    expect(await users.findOne({ _id: "learner" })).toMatchObject({
      status: "active",
    });
    await users.updateOne(
      { _id: "learner" },
      { $set: { status: "deactivated" } },
    );
    await expect(
      db.client.withSession((session) =>
        session.withTransaction(() =>
          applyEnforcement(db, session, {
            ...decision,
            operation: "account_restoration",
          }),
        ),
      ),
    ).rejects.toThrow();
    await db.collection("examination_attempts").insertOne({
      id: "attempt",
      learner: "learner",
      status: "submitted",
      revision: 1,
      submitted: 123,
    });
    const invalidation = {
      ...decision,
      operation: "examination_attempt_invalidation" as const,
      subjectReference: "attempt",
    };
    await db.client.withSession((session) =>
      session.withTransaction(async () => {
        await new TrustSafetyMongoRepository(db, session).insertDecision(
          invalidation,
        );
        await applyEnforcement(db, session, invalidation);
      }),
    );
    expect(
      await db.collection("examination_attempts").findOne({ id: "attempt" }),
    ).toMatchObject({ status: "frozen", submitted: 123 });
    expect(await repo.decisionsFor("learner", false, now)).toHaveLength(1);
    expect(await repo.decisionsFor("other", false, now)).toHaveLength(0);
  } finally {
    await test.close();
  }
});
