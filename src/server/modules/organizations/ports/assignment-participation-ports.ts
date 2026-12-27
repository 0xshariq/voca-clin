import type { AssignmentResource } from "../domain/assignment/organization-assignment";

export type ProvisionOutcome = "created" | "existing";

export interface AssignmentCurriculumProvisioner {
  ensureInstitutionalEnrolment(input: {
    learnerUserId: string;
    curriculumId: string;
    curriculumVersion: number;
    organizationId: string;
    assignmentId: string;
    at: Date;
  }): Promise<ProvisionOutcome>;
  listProvisionedLearners(input: {
    organizationId: string;
    assignmentId: string;
  }): Promise<readonly string[]>;
  revokeAssignmentAccess(input: {
    learnerUserId: string;
    organizationId: string;
    assignmentId: string;
    curriculumId: string;
    curriculumVersion: number;
    at: Date;
    reason: string;
  }): Promise<boolean>;
}

export interface AssignmentExaminationProvisioner {
  ensureParticipation(input: {
    learnerUserId: string;
    organizationId: string;
    assignmentId: string;
    examinationId: string;
    examinationVersionId: string;
    availableFrom: Date | null;
    dueAt: Date | null;
    at: Date;
    actorUserId: string;
  }): Promise<ProvisionOutcome>;
  listParticipatingLearners(input: {
    organizationId: string;
    assignmentId: string;
  }): Promise<readonly string[]>;
  revokeParticipation(input: {
    learnerUserId: string;
    organizationId: string;
    assignmentId: string;
    examinationId: string;
    examinationVersionId: string;
    at: Date;
    reason: string;
    actorUserId: string | null;
  }): Promise<boolean>;
}

export type AssignableResourceOption = Readonly<{
  module: AssignmentResource["module"];
  resourceId: string;
  versionId: string;
  owner: AssignmentResource["owner"];
  title: string;
  detail: string | null;
}>;

export interface AssignableResourceReader {
  listAssignableResources(input: {
    organizationId: string;
  }): Promise<readonly AssignableResourceOption[]>;
  resolveAssignableResource(input: {
    organizationId: string;
    resource: AssignmentResource;
  }): Promise<Readonly<{ available: boolean; title: string | null }>>;
}

export interface AssignmentAuditRecorder {
  record(input: {
    actorUserId: string;
    organizationId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    outcome: "success" | "denied" | "failure";
    reason: string;
  }): Promise<void>;
}
