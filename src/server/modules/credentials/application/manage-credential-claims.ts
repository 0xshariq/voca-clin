import { randomBytes } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  type CredentialClaimIssuerType,
  createCredentialClaim,
  credentialClaimPerLearnerLimit,
  type ExternalCredentialClaim,
  reviseCredentialClaim,
} from "../domain/credential-claim/credential-claim";
import type { ClaimVerificationGate } from "../ports/credential-administration-gate";
import type { CredentialClaimRepository } from "../ports/credential-claim-repository";
import { mapCredentialError } from "./credentials-errors";

export type CredentialClaimDraft = Readonly<{
  issuerType: CredentialClaimIssuerType;
  issuerName: string;
  credentialTitle: string;
  issueDate?: string | null;
  reference?: string | null;
}>;

export async function recordCredentialClaim(
  input: CredentialClaimDraft &
    Readonly<{
      learnerUserId: string;
      claimId?: string | null;
      expectedRevision?: number | null;
    }>,
  dependencies: Readonly<{
    claims: CredentialClaimRepository;
    now?: () => Date;
    createId?: () => string;
  }>,
): Promise<Readonly<{ claim: ExternalCredentialClaim; created: boolean }>> {
  const learnerUserId = input.learnerUserId.trim();
  if (!learnerUserId) {
    throw new ApplicationError(
      applicationErrorCodes.unauthenticated,
      "An authenticated learner is required.",
    );
  }
  const now = dependencies.now?.() ?? new Date();
  const createId = dependencies.createId ?? createObjectIdHex;
  const details: CredentialClaimDraft = {
    issuerType: input.issuerType,
    issuerName: input.issuerName,
    credentialTitle: input.credentialTitle,
    issueDate: input.issueDate ?? null,
    reference: input.reference ?? null,
  };

  try {
    const claimId = input.claimId?.trim();
    if (!claimId) {
      const existingCount =
        await dependencies.claims.countForLearner(learnerUserId);
      if (existingCount >= credentialClaimPerLearnerLimit) {
        throw new ApplicationError(
          applicationErrorCodes.validation,
          `You can save up to ${credentialClaimPerLearnerLimit} self-reported credentials. Remove one before adding another.`,
        );
      }
      const claim = createCredentialClaim({
        id: createId(),
        learnerUserId,
        ...details,
        at: now,
      });
      await dependencies.claims.create(claim);
      return Object.freeze({ claim, created: true });
    }
    if (
      input.expectedRevision === null ||
      input.expectedRevision === undefined ||
      !Number.isSafeInteger(input.expectedRevision) ||
      input.expectedRevision < 0
    ) {
      throw new ApplicationError(
        applicationErrorCodes.validation,
        "The claim revision is required to save changes.",
      );
    }
    const existing = await dependencies.claims.findByIdForLearner({
      claimId,
      learnerUserId,
    });
    if (!existing) {
      throw new ApplicationError(
        applicationErrorCodes.notFound,
        "The self-reported credential was not found.",
      );
    }
    const revised = reviseCredentialClaim(existing, {
      ...details,
      expectedRevision: input.expectedRevision,
      at: now,
    });
    const updated = await dependencies.claims.updateIfRevision({
      claim: revised,
      expectedRevision: input.expectedRevision,
    });
    if (!updated) {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The self-reported credential changed. Reload and retry.",
      );
    }
    return Object.freeze({ claim: revised, created: false });
  } catch (error) {
    if (error instanceof ApplicationError) throw error;
    return mapCredentialError(error);
  }
}

export async function removeCredentialClaim(
  input: Readonly<{
    learnerUserId: string;
    claimId: string;
    expectedRevision: number;
  }>,
  dependencies: Readonly<{ claims: CredentialClaimRepository }>,
): Promise<Readonly<{ removed: true }>> {
  const learnerUserId = input.learnerUserId.trim();
  const claimId = input.claimId.trim();
  if (
    !learnerUserId ||
    !claimId ||
    !Number.isSafeInteger(input.expectedRevision) ||
    input.expectedRevision < 0
  ) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "A self-reported credential and revision are required for removal.",
    );
  }
  const existing = await dependencies.claims.findByIdForLearner({
    claimId,
    learnerUserId,
  });
  if (!existing) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The self-reported credential was not found.",
    );
  }
  if (existing.revision !== input.expectedRevision) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The self-reported credential changed. Reload and retry.",
    );
  }
  const removed = await dependencies.claims.deleteIfRevision({
    claimId,
    learnerUserId,
    expectedRevision: input.expectedRevision,
  });
  if (!removed) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The self-reported credential changed. Reload and retry.",
    );
  }
  return Object.freeze({ removed: true });
}

export async function updateCredentialClaimVerification(
  input: Readonly<{ actorUserId: string; claimId: string; reason: string }>,
  dependencies: Readonly<{ gate: ClaimVerificationGate }>,
): Promise<never> {
  const decision = await dependencies.gate.authorize({
    actorUserId: input.actorUserId.trim(),
    claimId: input.claimId.trim(),
    reason: input.reason.trim(),
  });
  if (!decision.allowed) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "Credential claim verification changes are not authorized.",
    );
  }
  throw new ApplicationError(
    applicationErrorCodes.unavailable,
    "Credential claim verification is not available in this release.",
  );
}

const createObjectIdHex = () => randomBytes(12).toString("hex");
