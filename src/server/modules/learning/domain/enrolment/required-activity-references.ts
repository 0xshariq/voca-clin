export const learningContentModule = "learning";

export type RequiredActivityReference = Readonly<{
  module: string;
  contentId: string;
  versionId: string;
}>;

export type CompletionCurriculumStructure = Readonly<{
  nodes: readonly Readonly<{ content: readonly RequiredActivityReference[] }>[];
}>;

export function requiredActivityReferences(
  curriculum: CompletionCurriculumStructure,
): readonly RequiredActivityReference[] {
  const seen = new Set<string>();
  const references: RequiredActivityReference[] = [];
  for (const node of curriculum.nodes) {
    for (const reference of node.content) {
      if (reference.module !== learningContentModule) continue;
      const key = `${reference.contentId}\u0000${reference.versionId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      references.push(
        Object.freeze({
          module: reference.module,
          contentId: reference.contentId,
          versionId: reference.versionId,
        }),
      );
    }
  }
  return Object.freeze(references);
}
