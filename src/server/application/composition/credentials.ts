import "server-only";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  type ClaimVerificationGate,
  type CompletionEligibilityReader,
  type CredentialAdministrationGate,
  CredentialClaimMongoRepository,
  CredentialMongoRepository,
  changeCredentialStatus,
  checkCourseCompletionEligibility,
  correctCredential,
  getLearnerCredentialHistory,
  issueCourseCompletionCredential,
  issueEligibleCourseCompletionCredentials,
  listCourseCompletionEligibilities,
  listLearnerCredentials,
  recordCredentialClaim,
  removeCredentialClaim,
  updateCredentialClaimVerification,
} from "@/server/modules/credentials";
import { getLearningDeliveryRuntime } from "./learning-delivery";

function createDenyAllAdministrationGate(): CredentialAdministrationGate {
  return {
    async authorize() {
      return Object.freeze({
        allowed: false,
        reason: "Credential administration is not authorized in this release.",
      });
    },
  };
}

function createDenyAllVerificationGate(): ClaimVerificationGate {
  return {
    async authorize() {
      return Object.freeze({
        allowed: false,
        reason:
          "Credential claim verification is not authorized in this release.",
      });
    },
  };
}

export async function getCredentialsRuntime() {
  const [database, learning] = await Promise.all([
    getDatabase(),
    getLearningDeliveryRuntime(),
  ]);
  const credentials = new CredentialMongoRepository(database);
  const claims = new CredentialClaimMongoRepository(database);
  const evidence: CompletionEligibilityReader = {
    findCompletedForLearner: (input) =>
      learning.findCompletedCourseCompletionEvidence(input),
    listCompletedForLearner: (learnerUserId) =>
      learning.listCompletedCourseCompletionEvidence(learnerUserId),
  };
  const administrationGate = createDenyAllAdministrationGate();
  const verificationGate = createDenyAllVerificationGate();

  return {
    credentials,
    claims,
    evidence,
    administrationGate,
    verificationGate,
    listLearnerCredentials: (learnerUserId: string) =>
      listLearnerCredentials(learnerUserId, { credentials }),
    getLearnerCredentialHistory: (input: {
      learnerUserId: string;
      credentialId: string;
    }) => getLearnerCredentialHistory(input, { credentials }),
    listEligibilities: (learnerUserId: string) =>
      listCourseCompletionEligibilities(learnerUserId, {
        evidence,
        credentials,
      }),
    checkEligibility: (input: { learnerUserId: string; enrolmentId: string }) =>
      checkCourseCompletionEligibility(input, { evidence, credentials }),
    issueForEnrolment: (input: {
      learnerUserId: string;
      enrolmentId: string;
    }) => issueCourseCompletionCredential(input, { evidence, credentials }),
    issueEligible: (learnerUserId: string) =>
      issueEligibleCourseCompletionCredentials(
        { learnerUserId },
        { evidence, credentials },
      ),
    listClaims: (learnerUserId: string) => claims.listForLearner(learnerUserId),
    recordClaim: (input: Parameters<typeof recordCredentialClaim>[0]) =>
      recordCredentialClaim(input, { claims }),
    removeClaim: (input: Parameters<typeof removeCredentialClaim>[0]) =>
      removeCredentialClaim(input, { claims }),
    changeStatus: (input: Parameters<typeof changeCredentialStatus>[0]) =>
      changeCredentialStatus(input, { credentials, gate: administrationGate }),
    correct: (input: Parameters<typeof correctCredential>[0]) =>
      correctCredential(input, { credentials, gate: administrationGate }),
    updateClaimVerification: (
      input: Parameters<typeof updateCredentialClaimVerification>[0],
    ) => updateCredentialClaimVerification(input, { gate: verificationGate }),
  } as const;
}

export type CredentialsRuntime = Awaited<
  ReturnType<typeof getCredentialsRuntime>
>;
