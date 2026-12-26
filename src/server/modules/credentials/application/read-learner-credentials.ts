import type { CourseCompletionCredential } from "../domain/credential";
import type { CredentialHistoryEvent } from "../domain/credential-history";
import type { CredentialRepository } from "../ports/credential-repository";

export async function listLearnerCredentials(
  learnerUserId: string,
  dependencies: Readonly<{ credentials: CredentialRepository }>,
): Promise<readonly CourseCompletionCredential[]> {
  return dependencies.credentials.listForLearner(learnerUserId);
}

export async function getLearnerCredentialHistory(
  input: Readonly<{ learnerUserId: string; credentialId: string }>,
  dependencies: Readonly<{ credentials: CredentialRepository }>,
): Promise<Readonly<{
  credential: CourseCompletionCredential;
  history: readonly CredentialHistoryEvent[];
}> | null> {
  const credential = await dependencies.credentials.findByIdForLearner({
    credentialId: input.credentialId,
    learnerUserId: input.learnerUserId,
  });
  if (!credential) return null;
  const history = await dependencies.credentials.listHistory(credential.id);
  return Object.freeze({
    credential,
    history: Object.freeze(
      [...history].sort((first, second) => first.sequence - second.sequence),
    ),
  });
}
