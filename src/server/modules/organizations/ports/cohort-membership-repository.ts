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
  listUsersByCohort(input: {
    organizationId: string;
    cohortIds: readonly string[];
  }): Promise<Readonly<Record<string, readonly string[]>>>;
  countUsersByCohort(input: {
    organizationId: string;
    cohortIds: readonly string[];
  }): Promise<Readonly<Record<string, number>>>;
  listCohortsForUser(input: {
    organizationId: string;
    userId: string;
  }): Promise<readonly string[]>;
}
