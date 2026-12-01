export type ApprovedConsentPurpose = Readonly<{
  id: string;
  noticeVersion: string;
  dataCategoryIds: readonly string[];
}>;

export interface ApprovedConsentPurposeReader {
  findActiveById(purposeId: string): Promise<ApprovedConsentPurpose | null>;
}
