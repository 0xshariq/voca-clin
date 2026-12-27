import type { LearningEnrolment } from "../domain/enrolment/learning-enrolment";

export type LearningEnrolmentIdentity = Readonly<
  Pick<
    LearningEnrolment,
    "learnerUserId" | "curriculumId" | "curriculumVersion" | "context"
  >
>;

export interface LearningRepository {
  listActiveForLearner(
    learnerUserId: string,
  ): Promise<readonly LearningEnrolment[]>;
  listCompletedForLearner(
    learnerUserId: string,
  ): Promise<readonly LearningEnrolment[]>;
  listForLearner(learnerUserId: string): Promise<readonly LearningEnrolment[]>;
  listInstitutionalForOrganization(input: {
    organizationId: string;
  }): Promise<readonly LearningEnrolment[]>;
  countInstitutional(): Promise<Readonly<{ total: number; completed: number }>>;
  findActiveByIdentity(
    identity: LearningEnrolmentIdentity,
  ): Promise<LearningEnrolment | null>;
  findCompletedByIdentity(
    identity: LearningEnrolmentIdentity,
  ): Promise<LearningEnrolment | null>;
  createOrGetActive(
    enrolment: LearningEnrolment,
  ): Promise<Readonly<{ enrolment: LearningEnrolment; created: boolean }>>;
  findByIdForLearner(input: {
    enrolmentId: string;
    learnerUserId: string;
  }): Promise<LearningEnrolment | null>;
  updateLifecycle(input: {
    enrolment: LearningEnrolment;
    expectedRevision: number;
  }): Promise<boolean>;
}
