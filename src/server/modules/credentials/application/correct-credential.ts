import { randomBytes } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  assertAdministrableCredential,
  type CourseCompletionCredential,
  correctCourseCompletionCredential,
} from "../domain/credential";
import type { CredentialHistoryEvent } from "../domain/credential-history";
import type { CredentialAdministrationGate } from "../ports/credential-administration-gate";
import type { CredentialRepository } from "../ports/credential-repository";
import { mapCredentialError } from "./credentials-errors";

export async function correctCredential(
  input: Readonly<{
    actorUserId: string;
    credentialId: string;
    expectedRevision: number;
    displayTitle: string;
    reason: string;
  }>,
  dependencies: Readonly<{
    credentials: Pick<CredentialRepository, "findById" | "applyCorrection">;
    gate: CredentialAdministrationGate;
    now?: () => Date;
    createId?: () => string;
  }>,
): Promise<
  Readonly<{
    credential: CourseCompletionCredential;
    event: CredentialHistoryEvent;
  }>
> {
  const actorUserId = input.actorUserId.trim();
  const credentialId = input.credentialId.trim();
  const reason = input.reason.trim();
  const displayTitle = input.displayTitle.trim();
  if (
    !actorUserId ||
    !credentialId ||
    !reason ||
    reason.length > 500 ||
    !displayTitle ||
    displayTitle.length > 200
  ) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "A credential, corrected title and reason are required for a correction.",
    );
  }
  if (
    !Number.isSafeInteger(input.expectedRevision) ||
    input.expectedRevision < 0
  ) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "The expected credential revision must be valid.",
    );
  }
  const decision = await dependencies.gate.authorize({
    operation: "correction",
    actorUserId,
    credentialId,
    reason,
  });
  if (!decision.allowed) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "Credential corrections are not authorized.",
    );
  }
  const credential = await dependencies.credentials.findById(credentialId);
  if (!credential) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The credential record was not found.",
    );
  }
  if (
    credential.category !== "vocaclin_course_completion" ||
    credential.issuingAuthority !== "vocaclin"
  ) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "Only VocaClin-issued completion records can be administered by VocaClin.",
    );
  }
  if (credential.revision !== input.expectedRevision) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The credential changed. Reload and retry.",
    );
  }
  try {
    assertAdministrableCredential(credential);
    const now = dependencies.now?.() ?? new Date();
    const change = correctCourseCompletionCredential(credential, {
      displayTitle,
      actorUserId,
      reason,
      eventId: (dependencies.createId ?? createObjectIdHex)(),
      at: now,
    });
    const result = await dependencies.credentials.applyCorrection({
      credential: change.credential,
      expectedRevision: input.expectedRevision,
      event: change.event,
    });
    if (result === "conflict") {
      throw new ApplicationError(
        applicationErrorCodes.conflict,
        "The credential changed. Reload and retry.",
      );
    }
    return change;
  } catch (error) {
    if (error instanceof ApplicationError) throw error;
    return mapCredentialError(error);
  }
}

const createObjectIdHex = () => randomBytes(12).toString("hex");
