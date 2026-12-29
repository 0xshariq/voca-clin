import { expect, it } from "vitest";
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
