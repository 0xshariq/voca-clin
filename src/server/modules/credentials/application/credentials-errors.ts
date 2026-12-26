import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { CredentialInvariantError } from "../domain/credential";
import { CredentialCategoryUnavailableError } from "../domain/credential-category";
import {
  CredentialClaimConflictError,
  CredentialClaimInvariantError,
} from "../domain/credential-claim/credential-claim";
import { CredentialHistoryInvariantError } from "../domain/credential-history";
import { CredentialStatusInvariantError } from "../domain/credential-status";

export function mapCredentialError(error: unknown): never {
  if (error instanceof CredentialClaimConflictError) {
    throw new ApplicationError(applicationErrorCodes.conflict, error.message);
  }
  if (
    error instanceof CredentialInvariantError ||
    error instanceof CredentialStatusInvariantError ||
    error instanceof CredentialHistoryInvariantError ||
    error instanceof CredentialClaimInvariantError
  ) {
    throw new ApplicationError(applicationErrorCodes.validation, error.message);
  }
  if (error instanceof CredentialCategoryUnavailableError) {
    throw new ApplicationError(
      applicationErrorCodes.unavailable,
      error.message,
    );
  }
  throw error;
}
