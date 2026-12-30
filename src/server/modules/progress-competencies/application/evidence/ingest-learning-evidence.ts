import { randomUUID } from "node:crypto";
import type { EvidenceMapping } from "../../domain/evidence/evidence-mapping";
import type { ProgressEvidence } from "../../domain/evidence/progress-evidence";
import type { CompetencyRepository } from "../../ports/competency-repository";
import type { EvidenceMappingRepository } from "../../ports/evidence-mapping-repository";
import type { EvidenceSourceReader } from "../../ports/evidence-source-reader";
import type {
  EvidenceProcessingState,
  ProgressEvidenceRepository,
} from "../../ports/progress-evidence-repository";

const maximumBatchSize = 100;
const leaseDurationMs = 30_000;

export async function ingestLearningEvidenceBatch(
  input: Readonly<{
    learnerUserId: string;
    limit?: number;
  }>,
  dependencies: Readonly<{
    sources: EvidenceSourceReader;
    mappings: EvidenceMappingRepository;
    competencies: CompetencyRepository;
    evidence: ProgressEvidenceRepository;
    now?: () => Date;
    createId?: () => string;
  }>,
) {
  const limit = input.limit ?? 50;
  if (
    !input.learnerUserId.trim() ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > maximumBatchSize
  ) {
    throw new Error("The progress evidence batch request is invalid.");
  }
  const now = dependencies.now?.() ?? new Date();
  const token = dependencies.createId?.() ?? randomUUID();
  const checkpoint = await dependencies.evidence.acquireCheckpointLease({
    learnerUserId: input.learnerUserId,
    token,
    at: now,
    expiresAt: new Date(now.getTime() + leaseDurationMs),
  });
  if (!checkpoint) {
    return Object.freeze({
      status: "already_processing" as const,
      processed: 0,
      excluded: 0,
      unresolved: 0,
      failed: 0,
      hasMore: true,
    });
  }

  try {
    const page = await dependencies.sources.listEvidenceSources({
      learnerUserId: input.learnerUserId,
      afterSourceId: checkpoint.cursor,
      limit,
    });
    const counts = { processed: 0, excluded: 0, unresolved: 0, failed: 0 };
    for (const source of page.sources) {
      if (source.status !== "completed") continue;
      try {
        const result = await processSource(
          source,
          dependencies,
          checkpoint.revision,
          token,
        );
        counts[result]++;
      } catch {
        counts.failed++;
        await recordState(dependencies.evidence, checkpoint.revision, {
          learnerUserId: input.learnerUserId,
          sourceAttemptId: source.id,
          state: "failed",
          reason: "processing_error",
          updatedAt: dependencies.now?.() ?? new Date(),
        });
        return Object.freeze({
          status: "processing_failed" as const,
          ...counts,
          hasMore: true,
        });
      }
    }

    const nextCursor = page.hasMore ? page.nextCursor : null;
    if (
      !(await dependencies.evidence.advanceCheckpoint({
        learnerUserId: input.learnerUserId,
        token,
        expectedRevision: checkpoint.revision,
        cursor: nextCursor,
        at: dependencies.now?.() ?? new Date(),
      }))
    ) {
      throw new Error(
        "The evidence checkpoint changed before the batch could be committed.",
      );
    }
    return Object.freeze({
      status: "processed" as const,
      ...counts,
      hasMore: page.hasMore,
    });
  } finally {
    await dependencies.evidence.releaseCheckpointLease({
      learnerUserId: input.learnerUserId,
      token,
      at: dependencies.now?.() ?? new Date(),
    });
  }
}

export async function resetLearningEvidenceCheckpoint(
  input: Readonly<{ learnerUserId: string }>,
  dependencies: Readonly<{
    evidence: ProgressEvidenceRepository;
    now?: () => Date;
  }>,
): Promise<boolean> {
  return dependencies.evidence.resetCheckpoint({
    ...input,
    at: dependencies.now?.() ?? new Date(),
  });
}

async function processSource(
  source: Awaited<
    ReturnType<EvidenceSourceReader["listEvidenceSources"]>
  >["sources"][number],
  dependencies: Readonly<{
    mappings: EvidenceMappingRepository;
    competencies: CompetencyRepository;
    evidence: ProgressEvidenceRepository;
    now?: () => Date;
    createId?: () => string;
  }>,
  generation: number,
  token: string,
): Promise<"processed" | "excluded" | "unresolved"> {
  const at = dependencies.now?.() ?? new Date();
  if (!source.completedAt || !source.sourceVersionVerified) {
    await recordState(dependencies.evidence, generation, {
      learnerUserId: source.learnerUserId,
      sourceAttemptId: source.id,
      state: "excluded",
      reason: "source_version_unavailable",
      updatedAt: at,
    });
    return "excluded";
  }
  if (
    (source.activityType === "listening" ||
      source.activityType === "video" ||
      source.activityType === "speaking_practice") &&
    !source.participationEligible
  ) {
    await recordState(dependencies.evidence, generation, {
      learnerUserId: source.learnerUserId,
      sourceAttemptId: source.id,
      state: "excluded",
      reason: "source_not_eligible",
      updatedAt: at,
    });
    return "excluded";
  }

  const mappings = await dependencies.mappings.findForSource({
    sourceActivityId: source.activityId,
    sourcePublishedVersionId: source.publishedVersionId,
    sourceActivityVersion: source.activityVersion,
    activityType: source.activityType,
  });
  const completedAt = source.completedAt;
  const effective = new Map<string, EvidenceMapping>();
  for (const mapping of mappings) {
    if (
      source.completedAt < mapping.authoredAt &&
      !mapping.appliesToHistoricalSources
    )
      continue;
    const previous = effective.get(mapping.id);
    if (!previous || previous.revision < mapping.revision)
      effective.set(mapping.id, mapping);
  }
  const applicableMappings = [...effective.values()].filter(
    (mapping) => mapping.retiredAt === null || completedAt <= mapping.retiredAt,
  );
  if (applicableMappings.length === 0) {
    await recordState(dependencies.evidence, generation, {
      learnerUserId: source.learnerUserId,
      sourceAttemptId: source.id,
      state: "unresolved",
      reason: "no_approved_mapping",
      updatedAt: at,
    });
    return "unresolved";
  }

  let generated = 0;
  for (const mapping of applicableMappings) {
    const competency = await dependencies.competencies.findVersion({
      competencyId: mapping.competencyId,
      version: mapping.competencyVersion,
    });
    if (!competency) {
      await recordState(dependencies.evidence, generation, {
        learnerUserId: source.learnerUserId,
        sourceAttemptId: source.id,
        state: "unresolved",
        reason: "target_competency_unavailable",
        updatedAt: at,
      });
      return "unresolved";
    }
    if (
      competency.domain === "medical_knowledge" ||
      (mapping.skill !== null && !source.activitySkills.includes(mapping.skill))
    ) {
      await recordState(dependencies.evidence, generation, {
        learnerUserId: source.learnerUserId,
        sourceAttemptId: source.id,
        state: "excluded",
        reason: "source_not_eligible",
        updatedAt: at,
      });
      continue;
    }
    const evidenceRecords = createEvidenceRecords(
      source,
      mapping,
      at,
      dependencies.createId,
    );
    if (evidenceRecords.length === 0) continue;
    generated += evidenceRecords.length;
    for (const evidence of evidenceRecords) {
      await dependencies.evidence.createOrGet(evidence, { token, generation });
    }
  }
  await recordState(dependencies.evidence, generation, {
    learnerUserId: source.learnerUserId,
    sourceAttemptId: source.id,
    state: generated > 0 ? "recorded" : "excluded",
    reason: generated > 0 ? null : "source_not_eligible",
    updatedAt: at,
  });
  return generated > 0 ? "processed" : "excluded";
}

export function createEvidenceRecords(
  source: Awaited<
    ReturnType<EvidenceSourceReader["listEvidenceSources"]>
  >["sources"][number],
  mapping: EvidenceMapping,
  recordedAt: Date,
  createId: (() => string) | undefined,
): ProgressEvidence[] {
  const common = {
    id: "",
    learnerUserId: source.learnerUserId,
    sourceModule: "learning" as const,
    sourceType: "activity_attempt" as const,
    sourceAttemptId: source.id,
    sourceActivityId: source.activityId,
    sourceActivityVersion: source.activityVersion,
    sourcePublishedVersionId: source.publishedVersionId,
    activityType: source.activityType,
    enrollmentId: source.learningEnrolmentId,
    assignmentId: source.organizationAssignmentId,
    competencyId: mapping.competencyId,
    competencyVersion: mapping.competencyVersion,
    mappingId: mapping.id,
    mappingRevision: mapping.revision,
    skill: mapping.skill,
    itemId: mapping.itemId,
    classification: mapping.classification,
    outcome: null as "correct" | "incorrect" | null,
    occurredAt: source.completedAt as Date,
    recordedAt,
  };
  if (mapping.classification === "participation") {
    if (!source.participationEligible) return [];
    return [{ ...common, id: createId?.() ?? randomUUID() }];
  }
  const outcomes = source.performanceOutcomes.filter(
    ({ partId }) => mapping.itemId === null || mapping.itemId === partId,
  );
  return outcomes.map(({ partId, correct }) => ({
    ...common,
    id: createId?.() ?? randomUUID(),
    itemId: partId,
    outcome: correct ? "correct" : "incorrect",
  }));
}

function recordState(
  repository: ProgressEvidenceRepository,
  generation: number,
  state: EvidenceProcessingState,
): Promise<void> {
  return repository.upsertProcessingState(state, generation);
}
