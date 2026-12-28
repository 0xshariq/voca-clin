export type AiTaskPolicy = Readonly<{
  purposeId: string;
  dataCategoryId: string;
  capability: string;
}>;

export type AiTaskDecision =
  | "consent-required"
  | "entitlement-required"
  | "processing-disabled";
