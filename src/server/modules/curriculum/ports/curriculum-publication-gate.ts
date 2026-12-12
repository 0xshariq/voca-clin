import type { Curriculum } from "../domain/curriculum/curriculum";

export type CurriculumPublicationEligibility = Readonly<{
  rightsEvidenceRecorded: boolean;
  reviewApproved: boolean;
  referencedContentPublished: boolean;
}>;

export interface CurriculumPublicationGate {
  check(curriculum: Curriculum): Promise<CurriculumPublicationEligibility>;
}
