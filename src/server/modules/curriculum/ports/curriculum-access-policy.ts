export type CurriculumAction =
  | "curriculum.read"
  | "curriculum.create"
  | "curriculum.update"
  | "curriculum.publish"
  | "curriculum.retire";

export interface CurriculumAccessPolicy {
  authorize(
    input: Readonly<{
      action: CurriculumAction;
      curriculumId?: string;
    }>,
  ): Promise<Readonly<{ userId: string }>>;
}
