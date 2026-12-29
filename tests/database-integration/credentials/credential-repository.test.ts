import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase12Migrations } from "@/server/application/composition/phase-12-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import {
  changeCourseCompletionCredentialStatus,
  correctCourseCompletionCredential,
  createCourseCompletionCredential,
} from "@/server/modules/credentials/domain/credential";
import {
  createCredentialClaim,
  reviseCredentialClaim,
} from "@/server/modules/credentials/domain/credential-claim/credential-claim";
import { createIssuedCredentialEvent } from "@/server/modules/credentials/domain/credential-history";
import { CredentialClaimMongoRepository } from "@/server/modules/credentials/infrastructure/persistence/mongodb/credential-claim-mongo-repository";
import {
  CredentialMongoRepository,
  credentialHistoryCollectionName,
  credentialsCollectionName,
} from "@/server/modules/credentials/infrastructure/persistence/mongodb/credential-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

function getDatabase() {
  if (!testDatabase) throw new Error("Test database is not initialized.");
  return testDatabase.database;
}

const completedAt = new Date("2026-12-20T10:00:00.000Z");
const issuedAt = new Date("2026-12-20T10:05:00.000Z");

function createIssuedPair(
  sourceEnrolmentId = new ObjectId().toHexString(),
  credentialId = new ObjectId().toHexString(),
) {
  const credential = createCourseCompletionCredential({
    id: credentialId,
    learnerUserId: "learner-1",
    enrolmentId: sourceEnrolmentId,
    curriculumId: "curriculum-1",
    curriculumVersion: 2,
    curriculumTitle: "Clinical handover",
    completedAt,
    issuedAt,
  });
  const issuedEvent = createIssuedCredentialEvent({
    id: new ObjectId().toHexString(),
    credentialId: credential.id,
    sequence: 1,
    at: issuedAt,
  });
  return { credential, issuedEvent };
}

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(getDatabase(), phase12Migrations);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("credential persistence", () => {
  it("issues exactly one credential and one issued event under concurrent requests", async () => {
    const repository = new CredentialMongoRepository(getDatabase());
    const sourceEnrolmentId = new ObjectId().toHexString();
    const first = createIssuedPair(sourceEnrolmentId);
    const second = createIssuedPair(sourceEnrolmentId);

    const results = await Promise.all([
      repository.createOrGetIssued(first),
      repository.createOrGetIssued(second),
    ]);

    expect(results.filter((result) => result.created)).toHaveLength(1);
    expect(results[0].credential.id).toBe(results[1].credential.id);
    expect(
      await getDatabase()
        .collection(credentialsCollectionName)
        .countDocuments({}),
    ).toBe(1);

    const stored = await repository.findBySourceEnrolment({
      learnerUserId: "learner-1",
      sourceEnrolmentId,
    });
    expect(stored?.id).toBe(results[0].credential.id);
    const history = await repository.listHistory(stored?.id ?? "");
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      type: "issued",
      sequence: 1,
      actorKind: "system",
      actorUserId: null,
      credentialId: stored?.id,
    });

    await expect(
      getDatabase().collection(credentialHistoryCollectionName).insertOne({
        _id: new ObjectId(),
        credentialId: stored?.id,
        sequence: 1,
        type: "issued",
        actorKind: "system",
        actorUserId: null,
        reason: null,
        fromStatus: null,
        toStatus: "active",
        previousDisplayTitle: null,
        newDisplayTitle: null,
        at: issuedAt,
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("appends ordered history with revision compare-and-set and rejects stale mutations", async () => {
    const repository = new CredentialMongoRepository(getDatabase());
    const pair = createIssuedPair();
    await repository.createOrGetIssued(pair);

    const suspended = changeCourseCompletionCredentialStatus(pair.credential, {
      to: "suspended",
      actorUserId: "admin-1",
      reason: "Compliance review",
      eventId: new ObjectId().toHexString(),
      at: new Date(issuedAt.getTime() + 60_000),
    });
    const revoked = changeCourseCompletionCredentialStatus(pair.credential, {
      to: "revoked",
      actorUserId: "admin-2",
      reason: "Issued in error",
      eventId: new ObjectId().toHexString(),
      at: new Date(issuedAt.getTime() + 90_000),
    });

    const session = getDatabase().client.startSession();
    try {
      await expect(
        session.withTransaction(async () => {
          const transactional = new CredentialMongoRepository(
            getDatabase(),
            session,
          );
          expect(
            await transactional.applyStatusChange({
              credential: suspended.credential,
              expectedRevision: 0,
              event: suspended.event,
            }),
          ).toBe("applied");
          throw new Error("Audit unavailable");
        }),
      ).rejects.toThrow("Audit unavailable");
    } finally {
      await session.endSession();
    }
    expect((await repository.findById(pair.credential.id))?.status).toBe(
      "active",
    );
    const statusResults = await Promise.all([
      repository.applyStatusChange({
        credential: suspended.credential,
        expectedRevision: 0,
        event: suspended.event,
      }),
      repository.applyStatusChange({
        credential: revoked.credential,
        expectedRevision: 0,
        event: revoked.event,
      }),
    ]);
    expect([...statusResults].sort()).toEqual(["applied", "conflict"]);

    const afterStatus = await repository.findById(pair.credential.id);
    expect(afterStatus?.revision).toBe(1);
    expect(["suspended", "revoked"]).toContain(afterStatus?.status);
    if (!afterStatus) throw new Error("Credential should exist.");
    expect(
      (await repository.listHistory(pair.credential.id)).map(
        (event) => event.sequence,
      ),
    ).toEqual([1, 2]);

    const correction = correctCourseCompletionCredential(afterStatus, {
      displayTitle: "Clinical handover (corrected)",
      actorUserId: "admin-1",
      reason: "Course title typo",
      eventId: new ObjectId().toHexString(),
      at: new Date(issuedAt.getTime() + 120_000),
    });
    expect(
      await repository.applyCorrection({
        credential: correction.credential,
        expectedRevision: 0,
        event: correction.event,
      }),
    ).toBe("conflict");
    expect(
      await repository.applyCorrection({
        credential: correction.credential,
        expectedRevision: 1,
        event: correction.event,
      }),
    ).toBe("applied");
    expect(
      await repository.applyCorrection({
        credential: correction.credential,
        expectedRevision: 1,
        event: correction.event,
      }),
    ).toBe("conflict");

    const final = await repository.findById(pair.credential.id);
    expect(final).toMatchObject({
      revision: 2,
      displayTitle: "Clinical handover (corrected)",
      issuingAuthority: "vocaclin",
      evidence: "course_completion_only",
    });
    expect(final?.completionSource).toEqual(pair.credential.completionSource);
    const history = await repository.listHistory(pair.credential.id);
    expect(history.map((event) => [event.sequence, event.type])).toEqual([
      [1, "issued"],
      [2, "status_changed"],
      [3, "corrected"],
    ]);
    expect(history[2]).toMatchObject({
      actorKind: "authorized-administrator",
      actorUserId: "admin-1",
      previousDisplayTitle: "Clinical handover",
      newDisplayTitle: "Clinical handover (corrected)",
    });
  });

  it("rejects a status mutation whose event sequence does not match the revision", async () => {
    const repository = new CredentialMongoRepository(getDatabase());
    const pair = createIssuedPair();
    await repository.createOrGetIssued(pair);
    const suspended = changeCourseCompletionCredentialStatus(pair.credential, {
      to: "suspended",
      actorUserId: "admin-1",
      reason: "Compliance review",
      eventId: new ObjectId().toHexString(),
      at: new Date(issuedAt.getTime() + 60_000),
    });
    expect(
      await repository.applyStatusChange({
        credential: suspended.credential,
        expectedRevision: 0,
        event: { ...suspended.event, sequence: 9 },
      }),
    ).toBe("conflict");
    expect((await repository.findById(pair.credential.id))?.revision).toBe(0);
  });
});

describe("self-reported claim persistence", () => {
  it("isolates claims by learner and enforces revisions on update and delete", async () => {
    const repository = new CredentialClaimMongoRepository(getDatabase());
    const claim = createCredentialClaim({
      id: new ObjectId().toHexString(),
      learnerUserId: "learner-1",
      issuerType: "institution",
      issuerName: "Example Institute",
      credentialTitle: "Clinical Communication Certificate",
      issueDate: "2026-12-01",
      reference: "CERT-123",
      at: new Date("2026-12-26T12:00:00.000Z"),
    });
    await repository.create(claim);

    expect(await repository.listForLearner("learner-1")).toHaveLength(1);
    expect(await repository.listForLearner("learner-2")).toHaveLength(0);
    expect(
      await repository.findByIdForLearner({
        claimId: claim.id,
        learnerUserId: "learner-2",
      }),
    ).toBeNull();

    const revised = reviseCredentialClaim(claim, {
      issuerType: "institution",
      issuerName: "Example Institute",
      credentialTitle: "Updated Certificate",
      issueDate: null,
      reference: null,
      expectedRevision: 0,
      at: new Date("2026-12-26T12:05:00.000Z"),
    });
    expect(
      await repository.updateIfRevision({
        claim: { ...revised, learnerUserId: "learner-2" },
        expectedRevision: 0,
      }),
    ).toBe(false);
    expect(
      await repository.updateIfRevision({
        claim: revised,
        expectedRevision: 0,
      }),
    ).toBe(true);
    expect(
      await repository.updateIfRevision({
        claim: {
          ...revised,
          credentialTitle: "Stale update",
          revision: 2,
        },
        expectedRevision: 0,
      }),
    ).toBe(false);

    expect(
      await repository.deleteIfRevision({
        claimId: claim.id,
        learnerUserId: "learner-2",
        expectedRevision: 1,
      }),
    ).toBe(false);
    expect(
      await repository.deleteIfRevision({
        claimId: claim.id,
        learnerUserId: "learner-1",
        expectedRevision: 0,
      }),
    ).toBe(false);
    expect(
      await repository.deleteIfRevision({
        claimId: claim.id,
        learnerUserId: "learner-1",
        expectedRevision: 1,
      }),
    ).toBe(true);
    expect(await repository.listForLearner("learner-1")).toHaveLength(0);
  });
});
