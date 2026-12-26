import { describe, expect, it } from "vitest";
import {
  assertAdministrableCredential,
  type CourseCompletionCredential,
  CredentialInvariantError,
  changeCourseCompletionCredentialStatus,
  correctCourseCompletionCredential,
  createCourseCompletionCredential,
} from "@/server/modules/credentials/domain/credential";
import {
  assertCategoryIssuableInR1,
  CredentialCategoryUnavailableError,
  credentialCategories,
  credentialCategoryDefinitions,
  isAllowedIssuingAuthority,
  isExternalClaimCategory,
  isIssuableInR1,
  requiresOriginalIssuerAuthority,
} from "@/server/modules/credentials/domain/credential-category";
import {
  CredentialClaimConflictError,
  CredentialClaimInvariantError,
  createCredentialClaim,
  credentialClaimIssuerTypes,
  reviseCredentialClaim,
} from "@/server/modules/credentials/domain/credential-claim/credential-claim";
import {
  CredentialHistoryInvariantError,
  createCorrectedCredentialEvent,
  createIssuedCredentialEvent,
  createStatusChangedCredentialEvent,
} from "@/server/modules/credentials/domain/credential-history";
import {
  CredentialStatusInvariantError,
  canTransitionCredentialStatus,
} from "@/server/modules/credentials/domain/credential-status";

const completedAt = new Date("2026-12-20T10:00:00.000Z");
const issuedAt = new Date("2026-12-20T10:05:00.000Z");

function createCredential(
  overrides: Partial<
    Parameters<typeof createCourseCompletionCredential>[0]
  > = {},
): CourseCompletionCredential {
  return createCourseCompletionCredential({
    id: "credential-1",
    learnerUserId: "learner-1",
    enrolmentId: "enrolment-1",
    curriculumId: "curriculum-1",
    curriculumVersion: 2,
    curriculumTitle: "Clinical handover",
    completedAt,
    issuedAt,
    ...overrides,
  });
}

describe("credential taxonomy", () => {
  it("defines five categories with issuing authority and release availability", () => {
    expect(credentialCategories).toHaveLength(5);
    expect(
      credentialCategoryDefinitions.vocaclin_course_completion,
    ).toMatchObject({
      issuingAuthority: "vocaclin",
      issuanceRelease: "R1",
      issuableInR1: true,
      externalClaim: false,
    });
    expect(
      credentialCategoryDefinitions.vocaclin_language_proficiency,
    ).toMatchObject({
      issuingAuthority: "vocaclin",
      availability: "reserved",
      issuanceRelease: "R3",
      issuableInR1: false,
      externalClaim: false,
    });
    expect(credentialCategoryDefinitions.institution_issued).toMatchObject({
      issuingAuthority: "institution",
      availability: "claim_only",
      issuableInR1: false,
      externalClaim: true,
    });
    expect(credentialCategoryDefinitions.external_exam_body).toMatchObject({
      issuingAuthority: "external_exam_body",
      externalClaim: true,
    });
    expect(credentialCategoryDefinitions.other_external).toMatchObject({
      issuingAuthority: "original_external_issuer",
      externalClaim: true,
    });
  });

  it("keeps R3 proficiency and external categories non-issuable in R1", () => {
    expect(isIssuableInR1("vocaclin_course_completion")).toBe(true);
    for (const category of [
      "vocaclin_language_proficiency",
      "institution_issued",
      "external_exam_body",
      "other_external",
    ] as const) {
      expect(isIssuableInR1(category)).toBe(false);
      expect(() => assertCategoryIssuableInR1(category)).toThrow(
        CredentialCategoryUnavailableError,
      );
    }
    for (const category of [
      "institution_issued",
      "external_exam_body",
      "other_external",
    ] as const) {
      expect(isExternalClaimCategory(category)).toBe(true);
      expect(requiresOriginalIssuerAuthority(category)).toBe(true);
    }
    expect(isExternalClaimCategory("vocaclin_course_completion")).toBe(false);
  });

  it("requires the category's approved issuing authority", () => {
    expect(
      isAllowedIssuingAuthority("vocaclin_course_completion", "vocaclin"),
    ).toBe(true);
    expect(
      isAllowedIssuingAuthority("vocaclin_course_completion", "institution"),
    ).toBe(false);
    expect(isAllowedIssuingAuthority("institution_issued", "institution")).toBe(
      true,
    );
  });
});

describe("completion credential invariants", () => {
  it("creates an active completable credential with completion-only evidence", () => {
    const credential = createCredential();
    expect(credential).toMatchObject({
      category: "vocaclin_course_completion",
      issuingAuthority: "vocaclin",
      status: "active",
      evidence: "course_completion_only",
      revision: 0,
      issuedAt,
      updatedAt: issuedAt,
      displayTitle: "Clinical handover",
    });
    expect(credential.completionSource).toEqual({
      enrolmentId: "enrolment-1",
      curriculumId: "curriculum-1",
      curriculumVersion: 2,
      curriculumTitle: "Clinical handover",
    });
    expect(Object.keys(credential)).not.toEqual(
      expect.arrayContaining(["proficiency", "cefr", "score"]),
    );
  });

  it("rejects issuance before completion or with invalid identity", () => {
    expect(() =>
      createCredential({ issuedAt: new Date(completedAt.getTime() - 1) }),
    ).toThrow(CredentialInvariantError);
    expect(() => createCredential({ curriculumVersion: 0 })).toThrow(
      CredentialInvariantError,
    );
    expect(() => createCredential({ curriculumTitle: "  " })).toThrow(
      CredentialInvariantError,
    );
    expect(() => createCredential({ learnerUserId: " " })).toThrow(
      CredentialInvariantError,
    );
  });
});

describe("credential status and correction lifecycle", () => {
  it("allows only the explicit status transitions and keeps revoked terminal", () => {
    expect(canTransitionCredentialStatus("active", "suspended")).toBe(true);
    expect(canTransitionCredentialStatus("suspended", "active")).toBe(true);
    expect(canTransitionCredentialStatus("active", "revoked")).toBe(true);
    expect(canTransitionCredentialStatus("suspended", "revoked")).toBe(true);
    expect(canTransitionCredentialStatus("revoked", "active")).toBe(false);
    expect(canTransitionCredentialStatus("active", "active")).toBe(false);
  });

  it("records status changes with an authorized administrator history event", () => {
    const credential = createCredential();
    const change = changeCourseCompletionCredentialStatus(credential, {
      to: "suspended",
      actorUserId: "admin-1",
      reason: "Compliance review",
      eventId: "event-2",
      at: new Date(completedAt.getTime() + 60_000),
    });
    expect(change.credential).toMatchObject({
      status: "suspended",
      revision: 1,
    });
    expect(change.event).toMatchObject({
      credentialId: credential.id,
      sequence: 2,
      type: "status_changed",
      actorKind: "authorized-administrator",
      actorUserId: "admin-1",
      reason: "Compliance review",
      fromStatus: "active",
      toStatus: "suspended",
    });

    const revoked = changeCourseCompletionCredentialStatus(change.credential, {
      to: "revoked",
      actorUserId: "admin-1",
      reason: "Issued in error",
      eventId: "event-3",
      at: new Date(completedAt.getTime() + 120_000),
    });
    expect(revoked.credential.status).toBe("revoked");
    expect(() =>
      changeCourseCompletionCredentialStatus(revoked.credential, {
        to: "active",
        actorUserId: "admin-1",
        reason: "Reinstate",
        eventId: "event-4",
        at: new Date(completedAt.getTime() + 180_000),
      }),
    ).toThrow(CredentialStatusInvariantError);
  });

  it("corrects only the display title and never issuer, category or completion evidence", () => {
    const credential = createCredential();
    const correction = correctCourseCompletionCredential(credential, {
      displayTitle: "Clinical handover (corrected)",
      actorUserId: "admin-1",
      reason: "Course title typo",
      eventId: "event-2",
      at: new Date(completedAt.getTime() + 60_000),
    });
    expect(correction.credential.displayTitle).toBe(
      "Clinical handover (corrected)",
    );
    expect(correction.credential.category).toBe(credential.category);
    expect(correction.credential.issuingAuthority).toBe(
      credential.issuingAuthority,
    );
    expect(correction.credential.completionSource).toEqual(
      credential.completionSource,
    );
    expect(correction.credential.evidence).toBe(credential.evidence);
    expect(correction.event).toMatchObject({
      type: "corrected",
      sequence: 2,
      previousDisplayTitle: "Clinical handover",
      newDisplayTitle: "Clinical handover (corrected)",
    });
    expect(() =>
      correctCourseCompletionCredential(correction.credential, {
        displayTitle: "Clinical handover (corrected)",
        actorUserId: "admin-1",
        reason: "No change",
        eventId: "event-3",
        at: new Date(completedAt.getTime() + 120_000),
      }),
    ).toThrow(CredentialInvariantError);
  });

  it("protects credentials issued by other authorities from VocaClin administration", () => {
    const external = {
      ...createCredential(),
      category: "institution_issued",
      issuingAuthority: "institution",
    } as unknown as CourseCompletionCredential;
    expect(() => assertAdministrableCredential(external)).toThrow(
      CredentialInvariantError,
    );
    expect(() =>
      changeCourseCompletionCredentialStatus(external, {
        to: "revoked",
        actorUserId: "admin-1",
        reason: "Attempted change",
        eventId: "event-2",
        at: issuedAt,
      }),
    ).toThrow(CredentialInvariantError);
    expect(() =>
      correctCourseCompletionCredential(external, {
        displayTitle: "Changed",
        actorUserId: "admin-1",
        reason: "Attempted change",
        eventId: "event-2",
        at: issuedAt,
      }),
    ).toThrow(CredentialInvariantError);
  });
});

describe("credential history events", () => {
  it("creates an issued event owned by the system", () => {
    const event = createIssuedCredentialEvent({
      id: "event-1",
      credentialId: "credential-1",
      sequence: 1,
      at: issuedAt,
    });
    expect(event).toMatchObject({
      type: "issued",
      sequence: 1,
      actorKind: "system",
      actorUserId: null,
      toStatus: "active",
    });
    expect(Object.isFrozen(event)).toBe(true);
    expect(() =>
      createIssuedCredentialEvent({
        id: "event-1",
        credentialId: "credential-1",
        sequence: 2,
        at: issuedAt,
      }),
    ).toThrow(CredentialHistoryInvariantError);
  });

  it("requires an administrator, reason and later sequence for changes", () => {
    expect(() =>
      createStatusChangedCredentialEvent({
        id: "event-2",
        credentialId: "credential-1",
        sequence: 1,
        actorUserId: "admin-1",
        reason: "Review",
        from: "active",
        to: "suspended",
        at: issuedAt,
      }),
    ).toThrow(CredentialHistoryInvariantError);
    expect(() =>
      createStatusChangedCredentialEvent({
        id: "event-2",
        credentialId: "credential-1",
        sequence: 2,
        actorUserId: "admin-1",
        reason: " ",
        from: "active",
        to: "suspended",
        at: issuedAt,
      }),
    ).toThrow(CredentialHistoryInvariantError);
    expect(() =>
      createCorrectedCredentialEvent({
        id: "event-3",
        credentialId: "credential-1",
        sequence: 2,
        actorUserId: "admin-1",
        reason: "Typo",
        previousDisplayTitle: "Same",
        newDisplayTitle: "Same",
        at: issuedAt,
      }),
    ).toThrow(CredentialHistoryInvariantError);
  });
});

describe("self-reported external credential claims", () => {
  const at = new Date("2026-12-26T12:00:00.000Z");

  it("creates a learner-owned, self-reported and unverified claim", () => {
    const claim = createCredentialClaim({
      id: "claim-1",
      learnerUserId: "learner-1",
      issuerType: "institution",
      issuerName: "Example Institute",
      credentialTitle: "Clinical Communication Certificate",
      issueDate: "2026-12-01",
      reference: "CERT-123",
      at,
    });
    expect(claim).toMatchObject({
      verification: "self_reported_unverified",
      revision: 0,
      issueDate: "2026-12-01",
      reference: "CERT-123",
    });
    expect(credentialClaimIssuerTypes).toEqual([
      "institution",
      "external_exam_body",
      "employer",
      "other",
    ]);
  });

  it("validates issuer, title, reference and issue date boundaries", () => {
    const base = {
      id: "claim-1",
      learnerUserId: "learner-1",
      at,
    };
    expect(() =>
      createCredentialClaim({
        ...base,
        issuerType: "institution",
        issuerName: " ",
        credentialTitle: "Title",
      }),
    ).toThrow(CredentialClaimInvariantError);
    expect(() =>
      createCredentialClaim({
        ...base,
        issuerType: "institution",
        issuerName: "Issuer",
        credentialTitle: "x".repeat(161),
      }),
    ).toThrow(CredentialClaimInvariantError);
    expect(() =>
      createCredentialClaim({
        ...base,
        issuerType: "institution",
        issuerName: "Issuer",
        credentialTitle: "Title",
        reference: "x".repeat(201),
      }),
    ).toThrow(CredentialClaimInvariantError);
    expect(
      createCredentialClaim({
        ...base,
        issuerType: "institution",
        issuerName: "Issuer",
        credentialTitle: "Title",
        issueDate: "2026-12-27",
      }).issueDate,
    ).toBe("2026-12-27");
    expect(() =>
      createCredentialClaim({
        ...base,
        issuerType: "institution",
        issuerName: "Issuer",
        credentialTitle: "Title",
        issueDate: "2026-12-28",
      }),
    ).toThrow(CredentialClaimInvariantError);
    expect(() =>
      createCredentialClaim({
        ...base,
        issuerType: "institution",
        issuerName: "Issuer",
        credentialTitle: "Title",
        issueDate: "1949-12-31",
      }),
    ).toThrow(CredentialClaimInvariantError);
    expect(() =>
      createCredentialClaim({
        ...base,
        issuerType: "institution",
        issuerName: "Issuer",
        credentialTitle: "Title",
        issueDate: "2026-02-31",
      }),
    ).toThrow(CredentialClaimInvariantError);
  });

  it("revises with revision protection and keeps verification fixed", () => {
    const claim = createCredentialClaim({
      id: "claim-1",
      learnerUserId: "learner-1",
      issuerType: "employer",
      issuerName: "Example Employer",
      credentialTitle: "Workplace Certificate",
      at,
    });
    const revised = reviseCredentialClaim(claim, {
      issuerType: "external_exam_body",
      issuerName: "Example Board",
      credentialTitle: "Updated Certificate",
      issueDate: "",
      reference: "",
      expectedRevision: 0,
      at: new Date(at.getTime() + 60_000),
    });
    expect(revised).toMatchObject({
      revision: 1,
      verification: "self_reported_unverified",
      learnerUserId: "learner-1",
      issuerType: "external_exam_body",
      issueDate: null,
      reference: null,
    });
    expect(() =>
      reviseCredentialClaim(claimedWithVerification(revised), {
        issuerType: "external_exam_body",
        issuerName: "Example Board",
        credentialTitle: "Attempted verification",
        expectedRevision: 0,
        at,
      }),
    ).toThrow(CredentialClaimConflictError);
    expect(
      reviseCredentialClaim(claimedWithVerification(revised), {
        issuerType: "external_exam_body",
        issuerName: "Example Board",
        credentialTitle: "Attempted verification",
        expectedRevision: 1,
        at: new Date(at.getTime() + 120_000),
      }).verification,
    ).toBe("self_reported_unverified");
  });
});

function claimedWithVerification(
  claim: ReturnType<typeof createCredentialClaim>,
) {
  return { ...claim, verification: "verified" } as unknown as typeof claim;
}
