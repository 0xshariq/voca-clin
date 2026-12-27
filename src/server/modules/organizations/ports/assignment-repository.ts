import type {
  AssignmentStatus,
  OrganizationAssignment,
} from "../domain/assignment/organization-assignment";

export interface AssignmentRepository {
  create(assignment: OrganizationAssignment): Promise<void>;
  findByIdForTenant(input: {
    organizationId: string;
    assignmentId: string;
  }): Promise<OrganizationAssignment | null>;
  listForTenant(input: {
    organizationId: string;
  }): Promise<readonly OrganizationAssignment[]>;
  /**
   * Revision-guarded replacement of an assignment within its tenant. When
   * `requiredStatus` is set the stored assignment must currently have that
   * status, which makes lifecycle transitions idempotent under concurrency.
   */
  updateForTenant(input: {
    assignment: OrganizationAssignment;
    expectedRevision: number;
    requiredStatus?: AssignmentStatus;
  }): Promise<boolean>;
  cancelForTenant(input: {
    organizationId: string;
    assignmentId: string;
    at: Date;
  }): Promise<boolean>;
}
