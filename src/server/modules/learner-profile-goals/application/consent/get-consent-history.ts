import type { ConsentRepository } from "../../ports/consent-repository";

export function getConsentHistory(
  userId: string,
  dependencies: Readonly<{ consents: ConsentRepository }>,
) {
  return dependencies.consents.getHistoryForUser(userId);
}
