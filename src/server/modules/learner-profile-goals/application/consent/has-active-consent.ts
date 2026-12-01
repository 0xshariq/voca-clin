import { hasActiveConsent } from "../../domain/consent/consent-record";
import type { ConsentRepository } from "../../ports/consent-repository";

export async function isConsentActive(
  input: Readonly<{
    userId: string;
    purposeId: string;
    dataCategoryId: string;
  }>,
  dependencies: Readonly<{ consents: ConsentRepository }>,
): Promise<boolean> {
  const latest = await dependencies.consents.getLatestForPurpose(
    input.userId,
    input.purposeId,
    input.dataCategoryId,
  );
  return latest
    ? hasActiveConsent([latest], input.purposeId, input.dataCategoryId)
    : false;
}
