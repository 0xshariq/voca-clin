import {
  createConsentRecord,
  createWithdrawalRecord,
} from "../../domain/consent/consent-record";
import type { ApprovedConsentPurposeReader } from "../../ports/consent-purpose-reader";
import type { ConsentRepository } from "../../ports/consent-repository";

export class ConsentPurposeUnavailableError extends Error {
  constructor() {
    super("Consent requires an active, approved purpose and data category.");
    this.name = "ConsentPurposeUnavailableError";
  }
}

export async function recordConsent(
  input: Readonly<{
    userId: string;
    purposeId: string;
    dataCategoryId: string;
    decision: "granted" | "withdrawn";
  }>,
  dependencies: Readonly<{
    consents: ConsentRepository;
    purposes: ApprovedConsentPurposeReader;
  }>,
) {
  const recordedAt = new Date();
  if (input.decision === "withdrawn") {
    const activeGrant = await dependencies.consents.getLatestForPurpose(
      input.userId,
      input.purposeId,
      input.dataCategoryId,
    );
    const withdrawal = createWithdrawalRecord({
      id: "pending-persistence-id",
      activeGrant,
      recordedAt,
    });
    const { id: _id, ...record } = withdrawal;
    return dependencies.consents.append(record);
  }

  const purpose = await dependencies.purposes.findActiveById(input.purposeId);
  if (
    !purpose ||
    purpose.id !== input.purposeId ||
    !purpose.dataCategoryIds.includes(input.dataCategoryId) ||
    !purpose.noticeVersion.trim()
  ) {
    throw new ConsentPurposeUnavailableError();
  }

  const grant = createConsentRecord({
    id: "pending-persistence-id",
    userId: input.userId,
    purposeId: purpose.id,
    dataCategoryId: input.dataCategoryId,
    decision: "granted",
    noticeVersion: purpose.noticeVersion,
    recordedAt,
  });
  const { id: _id, ...record } = grant;
  return dependencies.consents.append(record);
}
