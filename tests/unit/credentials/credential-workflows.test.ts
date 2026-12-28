import { describe, expect, it, vi } from "vitest";
import { ApplicationError } from "@/server/application/errors/application-error";
import {
  changeCredentialStatus,
  checkCourseCompletionEligibility,
  correctCredential,
  issueCourseCompletionCredential,
  issueEligibleCourseCompletionCredentials,
  listCourseCompletionEligibilities,
  recordCredentialClaim,
  removeCredentialClaim,
  updateCredentialClaimVerification,
} from "@/server/modules/credentials";
import {
  type CourseCompletionCredential,
  createCourseCompletionCredential,
} from "@/server/modules/credentials/domain/credential";
import {
  createCredentialClaim,
  credentialClaimPerLearnerLimit,
  type ExternalCredentialClaim,
} from "@/server/modules/credentials/domain/credential-claim/credential-claim";
import type { CredentialHistoryEvent } from "@/server/modules/credentials/domain/credential-history";
import type { CompletedCourseEvidence } from "@/server/modules/credentials/ports/completion-eligibility-reader";
import type { ClaimVerificationGate } from "@/server/modules/credentials/ports/credential-administration-gate";
import type { CredentialClaimRepository } from "@/server/modules/credentials/ports/credential-claim-repository";
import type { CredentialRepository } from "@/server/modules/credentials/ports/credential-repository";

const completedAt = new Date("2026-12-20T10:00:00.000Z");
const now = new Date("2026-12-26T12:00:00.000Z");

function createIds() {
  let counter = 0;
  return () => {
    counter += 1;
    return `id-${counter}`;
  };
}

function createCredentialRepository(
  seed: readonly CourseCompletionCredential[] = [],
) {
  const credentials = new Map(seed.map((item) => [item.id, item]));
  const history = new Map<string, CredentialHistoryEvent[]>();
  const repository = {
    findById: vi.fn(
      async (credentialId: string) => credentials.get(credentialId) ?? null,
    ),
    findByIdForLearner: vi.fn(
      async (input: { credentialId: string; learnerUserId: string }) => {
        const found = credentials.get(input.credentialId);
        return found && found.learnerUserId === input.learnerUserId
          ? found
          : null;
      },
    ),
    findBySourceEnrolment: vi.fn(
      async (input: { learnerUserId: string; sourceEnrolmentId: string }) =>
        [...credentials.values()].find(
          (item) =>
            item.learnerUserId === input.learnerUserId &&
            item.completionSource.enrolmentId === input.sourceEnrolmentId,
        ) ?? null,
    ),
    listForLearner: vi.fn(async (learnerUserId: string) =>
      [...credentials.values()].filter(
        (item) => item.learnerUserId === learnerUserId,
      ),
    ),
    listRecent: vi.fn(async () => [...credentials.values()]),
    listHistory: vi.fn(
      async (credentialId: string) => history.get(credentialId) ?? [],
    ),
    createOrGetIssued: vi.fn(
      async (input: {
        credential: CourseCompletionCredential;
        issuedEvent: CredentialHistoryEvent;
      }) => {
        const existing = [...credentials.values()].find(
          (item) =>
            item.learnerUserId === input.credential.learnerUserId &&
            item.completionSource.enrolmentId ===
              input.credential.completionSource.enrolmentId,
        );
        if (existing) return { credential: existing, created: false };
        credentials.set(input.credential.id, input.credential);
        history.set(input.credential.id, [input.issuedEvent]);
        return { credential: input.credential, created: true };
      },
    ),
    applyStatusChange: vi.fn(
      async (input: {
        credential: CourseCompletionCredential;
        expectedRevision: number;
        event: CredentialHistoryEvent;
      }) => {
        const current = credentials.get(input.credential.id);
        if (!current || current.revision !== input.expectedRevision) {
          return "conflict" as const;
        }
        credentials.set(input.credential.id, input.credential);
        history.set(input.credential.id, [
          ...(history.get(input.credential.id) ?? []),
          input.event,
        ]);
        return "applied" as const;
      },
    ),
    applyCorrection: vi.fn(
      async (input: {
        credential: CourseCompletionCredential;
        expectedRevision: number;
        event: CredentialHistoryEvent;
      }) => {
        const current = credentials.get(input.credential.id);
        if (!current || current.revision !== input.expectedRevision) {
          return "conflict" as const;
        }
        credentials.set(input.credential.id, input.credential);
        history.set(input.credential.id, [
          ...(history.get(input.credential.id) ?? []),
          input.event,
        ]);
        return "applied" as const;
      },
    ),
  } satisfies CredentialRepository;
  return { repository, credentials, history };
}

function createClaimRepository(seed: readonly ExternalCredentialClaim[] = []) {
  const claims = new Map(seed.map((claim) => [claim.id, claim]));
  const repository = {
    listForLearner: vi.fn(async (learnerUserId: string) =>
      [...claims.values()].filter(
        (claim) => claim.learnerUserId === learnerUserId,
      ),
    ),
    countForLearner: vi.fn(
      async (learnerUserId: string) =>
        [...claims.values()].filter(
          (claim) => claim.learnerUserId === learnerUserId,
        ).length,
    ),
    findByIdForLearner: vi.fn(
      async (input: { claimId: string; learnerUserId: string }) => {
        const claim = claims.get(input.claimId);
        return claim && claim.learnerUserId === input.learnerUserId
          ? claim
          : null;
      },
    ),
    create: vi.fn(async (claim: ExternalCredentialClaim) => {
      claims.set(claim.id, claim);
    }),
    updateIfRevision: vi.fn(
      async (input: {
        claim: ExternalCredentialClaim;
        expectedRevision: number;
      }) => {
        const current = claims.get(input.claim.id);
        if (
          !current ||
          current.learnerUserId !== input.claim.learnerUserId ||
          current.revision !== input.expectedRevision
        ) {
          return false;
        }
        claims.set(input.claim.id, input.claim);
        return true;
      },
    ),
    deleteIfRevision: vi.fn(
      async (input: {
        claimId: string;
        learnerUserId: string;
        expectedRevision: number;
      }) => {
        const current = claims.get(input.claimId);
        if (
          !current ||
          current.learnerUserId !== input.learnerUserId ||
          current.revision !== input.expectedRevision
        ) {
          return false;
        }
        claims.delete(input.claimId);
        return true;
      },
    ),
  } satisfies CredentialClaimRepository;
  return { repository, claims };
}

function evidence(
  overrides: Partial<CompletedCourseEvidence> = {},
): CompletedCourseEvidence {
  return {
    learnerUserId: "learner-1",
    enrolmentId: "enrolment-1",
    curriculumId: "curriculum-1",
    curriculumVersion: 2,
    curriculumTitle: "Clinical handover",
    completedAt,
    requiredActivityCount: 3,
    coveredActivityCount: 3,
    ...overrides,
  };
}

function issuedCredential(id = "credential-1"): CourseCompletionCredential {
  return createCourseCompletionCredential({
    id,
    learnerUserId: "learner-1",
    enrolmentId: "enrolment-1",
    curriculumId: "curriculum-1",
    curriculumVersion: 2,
    curriculumTitle: "Clinical handover",
    completedAt,
    issuedAt: new Date(completedAt.getTime() + 5_000),
  });
}

describe("course completion eligibility", () => {
  it("reports eligible, already-recorded and incomplete evidence", async () => {
    const { repository } = createCredentialRepository();
    const evidenceReader = {
      findCompletedForLearner: vi.fn(async (input: { enrolmentId: string }) =>
        input.enrolmentId === "enrolment-1" ? evidence() : null,
      ),
      listCompletedForLearner: vi.fn(async () => [
        evidence(),
        evidence({
          enrolmentId: "enrolment-2",
          coveredActivityCount: 1,
        }),
        evidence({ enrolmentId: "enrolment-3" }),
      ]),
    };
    const dependencies = { evidence: evidenceReader, credentials: repository };

    await expect(
      checkCourseCompletionEligibility(
        { learnerUserId: "learner-1", enrolmentId: "enrolment-1" },
        dependencies,
      ),
    ).resolves.toMatchObject({ reason: "eligible", credentialId: null });

    const listed = await listCourseCompletionEligibilities(
      "learner-1",
      dependencies,
    );
    expect(listed.map((item) => item.reason)).toEqual([
      "eligible",
      "evidence-incomplete",
      "eligible",
    ]);

    const seeded = createCredentialRepository([issuedCredential()]);
    await expect(
      checkCourseCompletionEligibility(
        { learnerUserId: "learner-1", enrolmentId: "enrolment-1" },
        { evidence: evidenceReader, credentials: seeded.repository },
      ),
    ).resolves.toMatchObject({
      reason: "already-recorded",
      credentialId: "credential-1",
    });
    await expect(
      checkCourseCompletionEligibility(
        { learnerUserId: "learner-1", enrolmentId: "missing" },
        dependencies,
      ),
    ).resolves.toBeNull();
  });
});

describe("course completion issuance", () => {
  it("issues once per completed enrolment and returns the existing record after that", async () => {
    const { repository } = createCredentialRepository();
    const evidenceReader = {
      findCompletedForLearner: vi.fn(async () => evidence()),
    };
    const dependencies = {
      evidence: evidenceReader,
      credentials: repository,
      now: () => now,
      createId: createIds(),
    };
    const first = await issueCourseCompletionCredential(
      { learnerUserId: "learner-1", enrolmentId: "enrolment-1" },
      dependencies,
    );
    const second = await issueCourseCompletionCredential(
      { learnerUserId: "learner-1", enrolmentId: "enrolment-1" },
      dependencies,
    );
    expect(first.created).toBe(true);
    expect(first.credential).toMatchObject({
      category: "vocaclin_course_completion",
      issuingAuthority: "vocaclin",
      status: "active",
      evidence: "course_completion_only",
      issuedAt: now,
    });
    expect(second.created).toBe(false);
    expect(second.credential.id).toBe(first.credential.id);
    expect(repository.createOrGetIssued).toHaveBeenCalledTimes(1);
    expect(await repository.listHistory(first.credential.id)).toMatchObject([
      { type: "issued", sequence: 1, actorKind: "system" },
    ]);
  });

  it("refuses issuance without completed evidence or without full activity coverage", async () => {
    const { repository } = createCredentialRepository();
    await expect(
      issueCourseCompletionCredential(
        { learnerUserId: "learner-2", enrolmentId: "enrolment-1" },
        {
          evidence: {
            findCompletedForLearner: vi.fn(async () => null),
          },
          credentials: repository,
        },
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      issueCourseCompletionCredential(
        { learnerUserId: "learner-1", enrolmentId: "enrolment-1" },
        {
          evidence: {
            findCompletedForLearner: vi.fn(async () =>
              evidence({
                requiredActivityCount: 3,
                coveredActivityCount: 2,
              }),
            ),
          },
          credentials: repository,
        },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(repository.createOrGetIssued).not.toHaveBeenCalled();
  });

  it("issues all eligible completions idempotently and skips incomplete evidence", async () => {
    const { repository } = createCredentialRepository();
    const completedEvidence = [
      evidence(),
      evidence({ enrolmentId: "enrolment-2", coveredActivityCount: 1 }),
      evidence({ enrolmentId: "enrolment-3" }),
    ];
    const evidenceReader = {
      findCompletedForLearner: vi.fn(
        async (input: { enrolmentId: string }) =>
          completedEvidence.find(
            (item) => item.enrolmentId === input.enrolmentId,
          ) ?? null,
      ),
      listCompletedForLearner: vi.fn(async () => completedEvidence),
    };
    const dependencies = {
      evidence: evidenceReader,
      credentials: repository,
      now: () => now,
      createId: createIds(),
    };
    const first = await issueEligibleCourseCompletionCredentials(
      { learnerUserId: "learner-1" },
      dependencies,
    );
    expect(first.issued).toHaveLength(2);
    expect(first.existing).toHaveLength(0);

    const second = await issueEligibleCourseCompletionCredentials(
      { learnerUserId: "learner-1" },
      dependencies,
    );
    expect(second.issued).toHaveLength(0);
    expect(second.existing).toHaveLength(2);
  });
});

describe("credential administration gates", () => {
  const denyAll = {
    authorize: vi.fn(async () => ({ allowed: false, reason: "Denied" })),
  };
  const allowAll = {
    authorize: vi.fn(async () => ({ allowed: true })),
  };

  it("denies status changes and corrections by default before touching records", async () => {
    const { repository } = createCredentialRepository([issuedCredential()]);
    await expect(
      changeCredentialStatus(
        {
          actorUserId: "admin-1",
          credentialId: "credential-1",
          expectedRevision: 0,
          to: "suspended",
          reason: "Review",
        },
        { credentials: repository, gate: denyAll },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      correctCredential(
        {
          actorUserId: "admin-1",
          credentialId: "credential-1",
          expectedRevision: 0,
          displayTitle: "Corrected title",
          reason: "Typo",
        },
        { credentials: repository, gate: denyAll },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(repository.findById).not.toHaveBeenCalled();
    expect(repository.applyStatusChange).not.toHaveBeenCalled();
    expect(repository.applyCorrection).not.toHaveBeenCalled();
  });

  it("applies authorized status changes and corrections with revision protection", async () => {
    const { repository, credentials } = createCredentialRepository([
      issuedCredential(),
    ]);
    const changed = await changeCredentialStatus(
      {
        actorUserId: "admin-1",
        credentialId: "credential-1",
        expectedRevision: 0,
        to: "suspended",
        reason: "Compliance review",
      },
      {
        credentials: repository,
        gate: allowAll,
        now: () => now,
        createId: createIds(),
      },
    );
    expect(changed.credential.status).toBe("suspended");
    expect(credentials.get("credential-1")?.revision).toBe(1);

    await expect(
      changeCredentialStatus(
        {
          actorUserId: "admin-1",
          credentialId: "credential-1",
          expectedRevision: 0,
          to: "revoked",
          reason: "Stale revision",
        },
        { credentials: repository, gate: allowAll, now: () => now },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const corrected = await correctCredential(
      {
        actorUserId: "admin-1",
        credentialId: "credential-1",
        expectedRevision: 1,
        displayTitle: "Clinical handover (corrected)",
        reason: "Course title typo",
      },
      {
        credentials: repository,
        gate: allowAll,
        now: () => now,
        createId: createIds(),
      },
    );
    expect(corrected.credential).toMatchObject({
      displayTitle: "Clinical handover (corrected)",
      category: "vocaclin_course_completion",
      issuingAuthority: "vocaclin",
      evidence: "course_completion_only",
      revision: 2,
    });
    expect(corrected.credential.completionSource).toEqual(
      issuedCredential().completionSource,
    );
  });

  it("blocks administration of credentials issued by another authority", async () => {
    const external = {
      ...issuedCredential(),
      category: "institution_issued",
      issuingAuthority: "institution",
    } as unknown as CourseCompletionCredential;
    const { repository } = createCredentialRepository([external]);
    await expect(
      correctCredential(
        {
          actorUserId: "admin-1",
          credentialId: "credential-1",
          expectedRevision: 0,
          displayTitle: "Changed",
          reason: "Not ours to change",
        },
        { credentials: repository, gate: allowAll, now: () => now },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("cannot change claim verification in this release", async () => {
    const denyGate: ClaimVerificationGate = {
      authorize: vi.fn(async () => ({ allowed: false })),
    };
    await expect(
      updateCredentialClaimVerification(
        { actorUserId: "admin-1", claimId: "claim-1", reason: "Check" },
        { gate: denyGate },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(denyGate.authorize).toHaveBeenCalledOnce();

    const allowGate: ClaimVerificationGate = {
      authorize: vi.fn(async () => ({ allowed: true })),
    };
    await expect(
      updateCredentialClaimVerification(
        { actorUserId: "admin-1", claimId: "claim-1", reason: "Check" },
        { gate: allowGate },
      ),
    ).rejects.toMatchObject({ code: "UNAVAILABLE" });
  });
});

describe("self-reported claim ownership", () => {
  const claimDraft = {
    issuerType: "institution" as const,
    issuerName: "Example Institute",
    credentialTitle: "Clinical Communication Certificate",
    issueDate: "2026-12-01",
    reference: "CERT-123",
  };

  it("creates, edits and removes only the learner's own claims", async () => {
    const { repository, claims } = createClaimRepository();
    const created = await recordCredentialClaim(
      { learnerUserId: "learner-1", ...claimDraft },
      { claims: repository, now: () => now, createId: createIds() },
    );
    expect(created.created).toBe(true);
    expect(created.claim).toMatchObject({
      verification: "self_reported_unverified",
      revision: 0,
    });

    await expect(
      recordCredentialClaim(
        {
          learnerUserId: "learner-2",
          claimId: created.claim.id,
          expectedRevision: 0,
          ...claimDraft,
        },
        { claims: repository, now: () => now },
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const updated = await recordCredentialClaim(
      {
        learnerUserId: "learner-1",
        claimId: created.claim.id,
        expectedRevision: 0,
        ...claimDraft,
        credentialTitle: "Updated Certificate",
      },
      { claims: repository, now: () => now },
    );
    expect(updated).toMatchObject({
      created: false,
      claim: {
        revision: 1,
        credentialTitle: "Updated Certificate",
        verification: "self_reported_unverified",
      },
    });

    await expect(
      recordCredentialClaim(
        {
          learnerUserId: "learner-1",
          claimId: created.claim.id,
          expectedRevision: 0,
          ...claimDraft,
        },
        { claims: repository, now: () => now },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    await expect(
      removeCredentialClaim(
        {
          learnerUserId: "learner-2",
          claimId: created.claim.id,
          expectedRevision: 1,
        },
        { claims: repository },
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      removeCredentialClaim(
        {
          learnerUserId: "learner-1",
          claimId: created.claim.id,
          expectedRevision: 0,
        },
        { claims: repository },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    await expect(
      removeCredentialClaim(
        {
          learnerUserId: "learner-1",
          claimId: created.claim.id,
          expectedRevision: 1,
        },
        { claims: repository },
      ),
    ).resolves.toEqual({ removed: true });
    expect(claims.size).toBe(0);
    expect(
      claims.get("claim-1") ?? (await repository.listForLearner("learner-1")),
    ).toEqual([]);
  });

  it("rejects invalid claim dates as application validation errors", async () => {
    const { repository } = createClaimRepository();
    await expect(
      recordCredentialClaim(
        {
          learnerUserId: "learner-1",
          ...claimDraft,
          issueDate: "2027-01-01",
        },
        { claims: repository, now: () => now, createId: createIds() },
      ),
    ).rejects.toBeInstanceOf(ApplicationError);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it("exposes self-reported claims as unverified domain objects", () => {
    const claim = createCredentialClaim({
      id: "claim-1",
      learnerUserId: "learner-1",
      ...claimDraft,
      at: now,
    });
    expect(claim.verification).toBe("self_reported_unverified");
  });

  it("caps self-reported claims per learner without affecting other learners", async () => {
    const { repository } = createClaimRepository();
    const createId = createIds();
    for (let index = 0; index < credentialClaimPerLearnerLimit; index += 1) {
      await recordCredentialClaim(
        {
          learnerUserId: "learner-1",
          ...claimDraft,
          credentialTitle: `Certificate ${index}`,
        },
        { claims: repository, now: () => now, createId },
      );
    }
    await expect(
      recordCredentialClaim(
        { learnerUserId: "learner-1", ...claimDraft },
        { claims: repository, now: () => now, createId },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      recordCredentialClaim(
        { learnerUserId: "learner-2", ...claimDraft },
        { claims: repository, now: () => now, createId },
      ),
    ).resolves.toMatchObject({ created: true });
  });
});
