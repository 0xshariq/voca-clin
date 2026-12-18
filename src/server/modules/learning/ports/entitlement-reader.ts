import type { EntitlementGrant } from "@/server/modules/commercial/domain/entitlement-grant/entitlement-grant";

export interface LearningEntitlementReader {
  findCurrentForUser(input: {
    userId: string;
    at: Date;
  }): Promise<readonly EntitlementGrant[]>;
}
