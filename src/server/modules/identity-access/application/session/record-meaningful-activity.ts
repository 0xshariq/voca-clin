import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  isMeaningfulActivity,
  type MeaningfulActivityKind,
} from "../../domain/session-policy";
import type { MeaningfulActivityRepository } from "../../ports/meaningful-activity-repository";

/**
 * Records a user-initiated meaningful activity for the authenticated session.
 * It only ever resets the inactivity timeout; the absolute session lifetime is
 * derived from the session start and never extended here.
 */
export async function recordMeaningfulActivity(
  input: Readonly<{
    userId: string;
    sessionId: string;
    kind: MeaningfulActivityKind | string;
  }>,
  dependencies: Readonly<{
    repository: MeaningfulActivityRepository;
    now?: () => Date;
  }>,
) {
  if (!input.userId.trim() || !input.sessionId.trim()) {
    throw new ApplicationError(
      applicationErrorCodes.unauthenticated,
      "An authenticated session is required to record activity.",
    );
  }
  if (!isMeaningfulActivity(input.kind)) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "Only user-initiated meaningful activity resets inactivity.",
    );
  }
  const at = dependencies.now?.() ?? new Date();
  return dependencies.repository.record({
    userId: input.userId,
    sessionId: input.sessionId,
    kind: input.kind as MeaningfulActivityKind,
    at,
  });
}
