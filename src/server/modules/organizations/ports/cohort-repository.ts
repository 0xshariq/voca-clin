import type { OrganizationCohort } from "../domain/cohort/cohort";

export interface CohortRepository {
  create(cohort: OrganizationCohort): Promise<void>;
  findByIdForTenant(input: {
    organizationId: string;
    cohortId: string;
  }): Promise<OrganizationCohort | null>;
  listForTenant(input: {
    organizationId: string;
  }): Promise<readonly OrganizationCohort[]>;
  updateForTenant(input: {
    organizationId: string;
    cohortId: string;
    name: string;
    description: string | null;
    at: Date;
  }): Promise<boolean>;
}
