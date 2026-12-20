import { z } from "zod";

const identifierSchema = z.string().trim().min(1).max(128);

export const learningPathCandidateSchema = z
  .object({
    id: identifierSchema,
    activityId: identifierSchema,
    publishedVersionId: identifierSchema,
    title: z.string().trim().min(1).max(500),
    curriculumId: identifierSchema,
    curriculumVersion: z.number().int().positive(),
    nodeId: z.string().trim().min(1),
    curriculumOrder: z.number().int().nonnegative(),
    prerequisites: z.array(identifierSchema),
    completed: z.boolean(),
    eligible: z.boolean(),
  })
  .strict();

export type LearningPathCandidate = z.infer<typeof learningPathCandidateSchema>;

export type LearningPathRecommendation = Readonly<{
  candidate: LearningPathCandidate;
  reason:
    | "unfinished_current_learning"
    | "required_prerequisite"
    | "required_remaining_learning";
  prerequisiteFor: string | null;
}>;

export class LearningPathInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LearningPathInvariantError";
  }
}

export function generateLearningPathRecommendations(
  candidates: readonly LearningPathCandidate[],
): readonly LearningPathRecommendation[] {
  const parsed = candidates.map((candidate) =>
    learningPathCandidateSchema.parse(candidate),
  );
  const byId = new Map(parsed.map((candidate) => [candidate.id, candidate]));
  if (byId.size !== parsed.length) {
    throw new LearningPathInvariantError(
      "Learning path candidate identities must be unique.",
    );
  }
  const satisfied = collectSatisfiedPrerequisites(parsed, byId);

  const recommendations = new Map<string, LearningPathRecommendation>();
  for (const candidate of parsed) {
    if (candidate.completed || !candidate.eligible) continue;
    const prerequisiteCandidates = candidate.prerequisites.map((id) =>
      byId.get(id),
    );
    if (prerequisiteCandidates.some((prerequisite) => !prerequisite)) continue;
    const unmet = prerequisiteCandidates.filter(
      (prerequisite): prerequisite is LearningPathCandidate =>
        prerequisite !== undefined && !satisfied.has(prerequisite.id),
    );
    if (unmet.length === 0) {
      if (
        recommendations.get(candidate.id)?.reason === "required_prerequisite"
      ) {
        continue;
      }
      recommendations.set(
        candidate.id,
        Object.freeze({
          candidate,
          reason: "unfinished_current_learning",
          prerequisiteFor: null,
        }),
      );
      continue;
    }

    for (const prerequisite of unmet) {
      collectReadyPrerequisites(
        prerequisite,
        candidate.id,
        byId,
        satisfied,
        recommendations,
        new Set(),
      );
    }
  }
  return Object.freeze(
    [...recommendations.values()].sort(
      (first, second) =>
        recommendationPriority(first.reason) -
          recommendationPriority(second.reason) ||
        first.candidate.curriculumOrder - second.candidate.curriculumOrder ||
        first.candidate.id.localeCompare(second.candidate.id),
    ),
  );
}

function collectSatisfiedPrerequisites(
  candidates: readonly LearningPathCandidate[],
  byId: ReadonlyMap<string, LearningPathCandidate>,
): ReadonlySet<string> {
  const satisfied = new Set<string>();
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const visit = (candidateId: string) => {
    if (visiting.has(candidateId)) {
      throw new LearningPathInvariantError(
        "Learning path prerequisites cannot contain cycles.",
      );
    }
    if (visited.has(candidateId)) return;
    visiting.add(candidateId);
    const candidate = byId.get(candidateId);
    for (const prerequisiteId of candidate?.prerequisites ?? []) {
      if (byId.has(prerequisiteId)) visit(prerequisiteId);
    }
    // Lesson completion does not certify that earlier activities were completed.
    if (
      candidate?.eligible &&
      candidate.completed &&
      candidate.prerequisites.every((id) => satisfied.has(id))
    ) {
      satisfied.add(candidateId);
    }
    visiting.delete(candidateId);
    visited.add(candidateId);
  };
  for (const candidate of candidates) visit(candidate.id);
  return satisfied;
}

function recommendationPriority(
  reason: LearningPathRecommendation["reason"],
): number {
  switch (reason) {
    case "unfinished_current_learning":
      return 0;
    case "required_prerequisite":
      return 1;
    case "required_remaining_learning":
      return 2;
  }
}

function collectReadyPrerequisites(
  candidate: LearningPathCandidate,
  prerequisiteFor: string,
  byId: ReadonlyMap<string, LearningPathCandidate>,
  satisfied: ReadonlySet<string>,
  recommendations: Map<string, LearningPathRecommendation>,
  visiting: Set<string>,
): void {
  if (
    satisfied.has(candidate.id) ||
    !candidate.eligible ||
    visiting.has(candidate.id)
  ) {
    return;
  }
  const prerequisites = candidate.prerequisites.map((id) => byId.get(id));
  if (prerequisites.some((prerequisite) => !prerequisite)) return;
  const unmet = prerequisites.filter(
    (prerequisite): prerequisite is LearningPathCandidate =>
      prerequisite !== undefined && !satisfied.has(prerequisite.id),
  );
  if (unmet.length === 0) {
    if (candidate.completed) return;
    recommendations.set(
      candidate.id,
      Object.freeze({
        candidate,
        reason: "required_prerequisite",
        prerequisiteFor,
      }),
    );
    return;
  }
  visiting.add(candidate.id);
  for (const prerequisite of unmet) {
    collectReadyPrerequisites(
      prerequisite,
      prerequisiteFor,
      byId,
      satisfied,
      recommendations,
      visiting,
    );
  }
  visiting.delete(candidate.id);
}
