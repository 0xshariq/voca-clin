export interface CurriculumReader {
  isPublishedVersion(input: {
    curriculumId: string;
    version: number;
  }): Promise<boolean>;
}
