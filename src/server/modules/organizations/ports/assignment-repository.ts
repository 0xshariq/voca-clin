import type { OrganizationAssignment } from "../domain/assignment/organization-assignment";

export interface AssignmentRepository {
  create(assignment: OrganizationAssignment): Promise<void>;
  findByIdForTenant(input: {
    organizationId: string;
    assignmentId: string;
  }): Promise<OrganizationAssignment | null>;
  listForTenant(input: {
    organizationId: string;
  }): Promise<readonly OrganizationAssignment[]>;
  updateForTenant(input: {
    organizationId: string;
    assignmentId: string;
    cohortIds: readonly string[];
    learnerUserIds: readonly string[];
    at: Date;
  }): Promise<boolean>;
  cancelForTenant(input: {
    organizationId: string;
    assignmentId: string;
    at: Date;
  }): Promise<boolean>;
}
