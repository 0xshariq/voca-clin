export type ConsentDecision = "granted" | "withdrawn";

export type ConsentRecord = Readonly<{
  id: string;
  userId: string;
  purposeId: string;
  dataCategoryId: string;
  decision: ConsentDecision;
  noticeVersion: string;
  recordedAt: Date;
}>;

export class ConsentInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConsentInvariantError";
  }
}

export function createConsentRecord(input: ConsentRecord): ConsentRecord {
  const requiredIdentifiers = [
    input.id,
    input.userId,
    input.purposeId,
    input.dataCategoryId,
    input.noticeVersion,
  ];
  if (requiredIdentifiers.some((value) => !value.trim())) {
    throw new ConsentInvariantError(
      "Consent records require a user, purpose, data category, and notice version.",
    );
  }
  if (
    !(input.recordedAt instanceof Date) ||
    Number.isNaN(input.recordedAt.getTime())
  ) {
    throw new ConsentInvariantError(
      "Consent records require a valid timestamp.",
    );
  }
  if (input.decision !== "granted" && input.decision !== "withdrawn") {
    throw new ConsentInvariantError("The consent decision is not supported.");
  }

  return { ...input };
}

export function createWithdrawalRecord(
  input: Readonly<{
    id: string;
    activeGrant: ConsentRecord | null;
    recordedAt: Date;
  }>,
): ConsentRecord {
  const grant = input.activeGrant;
  if (!grant || grant.decision !== "granted") {
    throw new ConsentInvariantError("There is no active consent to withdraw.");
  }
  return createConsentRecord({
    id: input.id,
    userId: grant.userId,
    purposeId: grant.purposeId,
    dataCategoryId: grant.dataCategoryId,
    decision: "withdrawn",
    noticeVersion: grant.noticeVersion,
    recordedAt: input.recordedAt,
  });
}

export function hasActiveConsent(
  history: readonly ConsentRecord[],
  purposeId: string,
  dataCategoryId: string,
): boolean {
  const latest = history
    .filter(
      (record) =>
        record.purposeId === purposeId &&
        record.dataCategoryId === dataCategoryId,
    )
    .sort((left, right) => {
      const timestampOrder =
        right.recordedAt.getTime() - left.recordedAt.getTime();
      if (timestampOrder !== 0) return timestampOrder;
      if (left.decision === right.decision) return 0;
      return left.decision === "withdrawn" ? -1 : 1;
    })[0];

  return latest?.decision === "granted";
}
