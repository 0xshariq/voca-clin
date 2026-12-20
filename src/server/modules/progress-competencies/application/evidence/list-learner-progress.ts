import type { CompetencyRepository } from "../../ports/competency-repository";
import type { ProgressEvidenceRepository } from "../../ports/progress-evidence-repository";

export async function listLearnerProgress(
  input: Readonly<{
    learnerUserId: string;
    before?: Readonly<{ occurredAt: Date; id: string }>;
    limit?: number;
  }>,
  dependencies: Readonly<{
    evidence: ProgressEvidenceRepository;
    competencies: CompetencyRepository;
  }>,
) {
  const limit = input.limit ?? 100;
  if (
    !input.learnerUserId.trim() ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 499
  ) {
    throw new Error("The learner progress request is invalid.");
  }
  const [records, processingStates, competencies] = await Promise.all([
    dependencies.evidence.listForLearner({
      learnerUserId: input.learnerUserId,
      before: input.before,
      limit: limit + 1,
    }),
    dependencies.evidence.listProcessingStates({
      learnerUserId: input.learnerUserId,
      limit: 50,
    }),
    dependencies.competencies.listCurrent({ limit: 200 }),
  ]);
  const hasMore = records.length > limit;
  const evidence = records.slice(0, limit);
  const last = evidence.at(-1);
  return Object.freeze({
    evidence,
    processingStates,
    competencies,
    hasMore,
    nextCursor:
      hasMore && last
        ? Object.freeze({ occurredAt: last.occurredAt, id: last.id })
        : null,
  });
}
