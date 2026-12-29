import { describe, expect, it, vi } from "vitest";
import { createCompetency } from "@/server/modules/progress-competencies/application/competencies/create-competency";
import { ingestLearningEvidenceBatch } from "@/server/modules/progress-competencies/application/evidence/ingest-learning-evidence";
import type { CompetencyDefinition } from "@/server/modules/progress-competencies/domain/competency/competency";
import type { EvidenceMapping } from "@/server/modules/progress-competencies/domain/evidence/evidence-mapping";
import type { CompletedLearningEvidenceSource } from "@/server/modules/progress-competencies/ports/evidence-source-reader";
import type {
  EvidenceCheckpoint,
  EvidenceProcessingState,
  ProgressEvidenceRepository,
} from "@/server/modules/progress-competencies/ports/progress-evidence-repository";

const at = new Date("2026-12-19T10:00:00.000Z");
const source: CompletedLearningEvidenceSource = {
  id: "attempt-1",
  learnerUserId: "learner-1",
  activityId: "activity-1",
  activityTitle: "Choose an answer",
  activityVersion: 2,
  publishedVersionId: "published-version-2",
  activityType: "single_choice",
  activitySkills: ["reading"],
  learningEnrolmentId: "enrolment-1",
  organizationAssignmentId: null,
  status: "completed",
  completedAt: at,
  sourceVersionVerified: true,
  participationEligible: true,
  performanceOutcomes: [
    { partId: "part-a", correct: true },
    { partId: "part-b", correct: false },
  ],
};

const mappings: readonly EvidenceMapping[] = [
  {
    id: "mapping-reading",
    revision: 1,
    sourceModule: "learning",
    sourceType: "activity_attempt",
    sourceActivityId: "activity-1",
    sourcePublishedVersionId: "published-version-2",
    sourceActivityVersion: 2,
    activityType: "single_choice",
    itemId: null,
    skill: "reading",
    competencyId: "01234567-89ab-4cde-8fab-0123456789ab",
    competencyVersion: 1,
    classification: "performance",
    appliesToHistoricalSources: false,
    approvalReference: "decision-1",
    authoredAt: new Date("2026-12-18T10:00:00.000Z"),
    retiredAt: null,
  },
  {
    id: "mapping-communication",
    revision: 1,
    sourceModule: "learning",
    sourceType: "activity_attempt",
    sourceActivityId: "activity-1",
    sourcePublishedVersionId: "published-version-2",
    sourceActivityVersion: 2,
    activityType: "single_choice",
    itemId: "part-a",
    skill: "reading",
    competencyId: "11234567-89ab-4cde-8fab-0123456789ab",
    competencyVersion: 1,
    classification: "performance",
    appliesToHistoricalSources: false,
    approvalReference: "decision-2",
    authoredAt: new Date("2026-12-18T10:00:00.000Z"),
    retiredAt: null,
  },
];
const competencyTemplate: Omit<CompetencyDefinition, "id"> = {
  version: 1,
  code: "reading.comprehension",
  name: "Reading comprehension",
  description: "Understand written language.",
  learningOutcomes: ["Identify key details."],
  parentCompetencyId: null,
  parentCompetencyVersion: null,
  skills: ["reading"],
  category: "language",
  domain: "language_communication",
  lifecycle: "active",
  approvalReference: "decision-record",
  createdAt: at,
};

function createCheckpoint(): EvidenceCheckpoint {
  return {
    learnerUserId: "learner-1",
    cursor: null,
    revision: 0,
    leaseToken: "lease-1",
    leaseExpiresAt: new Date(at.getTime() + 30_000),
    updatedAt: at,
  };
}

function createEvidenceRepository() {
  const logicalRecords = new Set<string>();
  const states = new Map<string, EvidenceProcessingState>();
  const repository: ProgressEvidenceRepository = {
    async createOrGet(evidence) {
      const key = [
        evidence.sourceAttemptId,
        evidence.competencyId,
        evidence.itemId,
        evidence.classification,
      ].join(":");
      if (logicalRecords.has(key)) return false;
      logicalRecords.add(key);
      return true;
    },
    async findByIdForLearner() {
      return null;
    },
    async listForLearner() {
      return [];
    },
    async upsertProcessingState(state) {
      states.set(state.sourceAttemptId, state);
    },
    async listProcessingStates() {
      return [...states.values()];
    },
    async acquireCheckpointLease() {
      return createCheckpoint();
    },
    async advanceCheckpoint() {
      return true;
    },
    async resetCheckpoint() {
      return true;
    },
    async releaseCheckpointLease() {},
  };
  return { repository, logicalRecords, states };
}

describe("learning evidence ingestion", () => {
  it("records per-part evidence for multiple mapped competencies and remains idempotent on replay", async () => {
    const evidence = createEvidenceRepository();
    const sources = {
      async listEvidenceSources() {
        return { sources: [source], nextCursor: null, hasMore: false };
      },
    };
    const mappingReader = {
      async create() {},
      findForSource: vi.fn(async () => mappings),
    };
    const competencies = {
      async createFirstVersion() {
        return false;
      },
      async appendVersion() {
        return false;
      },
      findVersion: vi.fn(
        async ({ competencyId }: { competencyId: string }) => ({
          ...competencyTemplate,
          id: competencyId,
        }),
      ),
      async findCurrent() {
        return null;
      },
      async listCurrent() {
        return [];
      },
    };
    const dependencies = {
      sources,
      mappings: mappingReader,
      competencies,
      evidence: evidence.repository,
      now: () => at,
      createId: () => "21234567-89ab-4cde-8fab-0123456789ab",
    };

    const [original, other] = mappings;
    const revised = { ...original, revision: 2, authoredAt: at };
    const future = {
      ...original,
      revision: 3,
      authoredAt: new Date(at.getTime() + 1000),
    };
    mappingReader.findForSource.mockResolvedValue([
      original,
      other,
      future,
      revised,
    ]);
    const written = vi.spyOn(evidence.repository, "createOrGet");
    const first = await ingestLearningEvidenceBatch(
      { learnerUserId: "learner-1" },
      dependencies,
    );
    expect(written.mock.calls.map(([entry]) => entry.mappingRevision)).toEqual([
      2, 2, 1,
    ]);
    const replay = await ingestLearningEvidenceBatch(
      { learnerUserId: "learner-1" },
      dependencies,
    );

    expect(first).toMatchObject({ status: "processed", processed: 1 });
    expect(replay).toMatchObject({ status: "processed", processed: 1 });
    expect(evidence.logicalRecords.size).toBe(3);
    expect(evidence.states.get("attempt-1")?.state).toBe("recorded");
    expect(mappingReader.findForSource).toHaveBeenCalledWith({
      sourceActivityId: "activity-1",
      sourcePublishedVersionId: "published-version-2",
      sourceActivityVersion: 2,
      activityType: "single_choice",
    });
  });

  it("excludes unverified historical versions and does not create evidence", async () => {
    const evidence = createEvidenceRepository();
    const result = await ingestLearningEvidenceBatch(
      { learnerUserId: "learner-1" },
      {
        sources: {
          async listEvidenceSources() {
            return {
              sources: [{ ...source, sourceVersionVerified: false }],
              nextCursor: null,
              hasMore: false,
            };
          },
        },
        mappings: { create: async () => {}, findForSource: vi.fn() },
        competencies: {
          createFirstVersion: async () => false,
          appendVersion: async () => false,
          findVersion: vi.fn(),
          findCurrent: async () => null,
          listCurrent: async () => [],
        },
        evidence: evidence.repository,
        now: () => at,
      },
    );

    expect(result).toMatchObject({ status: "processed", excluded: 1 });
    expect(evidence.logicalRecords.size).toBe(0);
    expect(evidence.states.get("attempt-1")).toMatchObject({
      state: "excluded",
      reason: "source_version_unavailable",
    });
  });
});

it("reports a missing parent version as a possible competency creation failure", async () => {
  await expect(
    createCompetency(
      {
        ...competencyTemplate,
        parentCompetencyId: mappings[0].competencyId,
        parentCompetencyVersion: 2,
      },
      {
        competencies: {
          createFirstVersion: async () => false,
          appendVersion: vi.fn(),
          findVersion: vi.fn(),
          findCurrent: vi.fn(),
          listCurrent: vi.fn(),
        },
      },
    ),
  ).rejects.toThrow(/duplicate.*missing parent competency version/);
});
