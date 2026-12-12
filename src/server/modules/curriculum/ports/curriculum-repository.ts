import type {
  Curriculum,
  CurriculumReferenceIds,
} from "../domain/curriculum/curriculum";

export interface CurriculumRepository {
  createVersion(curriculum: Curriculum): Promise<void>;
  findById(
    input: Readonly<{
      id: string;
      version?: number;
    }>,
  ): Promise<Curriculum | null>;
  listPublished(
    referenceIds?: CurriculumReferenceIds,
  ): Promise<readonly Curriculum[]>;
  updateStatus(
    input: Readonly<{
      id: string;
      version: number;
      expectedStatus: Curriculum["status"];
      curriculum: Curriculum;
    }>,
  ): Promise<boolean>;
  unpublishPublishedVersion(
    input: Readonly<{
      id: string;
      version: number;
      updatedAt: Date;
    }>,
  ): Promise<boolean>;
}
