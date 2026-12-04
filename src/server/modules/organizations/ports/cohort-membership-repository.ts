import type { CohortMembership } from "../domain/cohort/cohort-membership";

export interface CohortMembershipRepository {
  add(input: CohortMembership): Promise<void>;
  remove(input: {
    organizationId: string;
    cohortId: string;
    userId: string;
    at: Date;
  }): Promise<boolean>;
  listUsers(input: {
    organizationId: string;
    cohortId: string;
  }): Promise<readonly string[]>;
  listCohortsForUser(input: {
    organizationId: string;
    userId: string;
  }): Promise<readonly string[]>;
}
