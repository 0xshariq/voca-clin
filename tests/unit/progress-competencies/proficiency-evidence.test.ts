import { describe, expect, it } from "vitest";
import {
  formatEvidenceLabel,
  formatHistoricalEvidenceLabel,
} from "@/features/progress/evidence-label";
import { evidenceMappingSchema } from "@/server/modules/progress-competencies/domain/evidence/evidence-mapping";
import { progressEvidenceSchema } from "@/server/modules/progress-competencies/domain/evidence/progress-evidence";

const mapping = {
  id: "mapping-1",
  revision: 1,
  sourceModule: "learning",
  sourceType: "activity_attempt",
  sourceActivityId: "activity-1",
  sourcePublishedVersionId: "published-version-1",
  sourceActivityVersion: 1,
  activityType: "single_choice",
  itemId: null,
  skill: "reading",
  competencyId: "01234567-89ab-4cde-8fab-0123456789ab",
  competencyVersion: 1,
  classification: "performance",
  appliesToHistoricalSources: false,
  approvalReference: "decision-record-1",
  authoredAt: new Date("2026-12-19T10:00:00.000Z"),
  retiredAt: null,
} as const;

describe("progress evidence constraints", () => {
  it("requires a deterministic performance outcome and preserves exact source identity", () => {
    const result = evidenceMappingSchema.parse(mapping);
    expect(result.sourcePublishedVersionId).toBe("published-version-1");

    expect(() =>
      progressEvidenceSchema.parse({
        id: "11234567-89ab-4cde-8fab-0123456789ab",
        learnerUserId: "learner-1",
        sourceModule: "learning",
        sourceType: "activity_attempt",
        sourceAttemptId: "attempt-1",
        sourceActivityId: "activity-1",
        sourceActivityVersion: 1,
        sourcePublishedVersionId: "published-version-1",
        activityType: "single_choice",
        enrollmentId: null,
        assignmentId: null,
        competencyId: mapping.competencyId,
        competencyVersion: 1,
        mappingId: mapping.id,
        mappingRevision: 1,
        skill: "reading",
        itemId: "answer",
        classification: "performance",
        outcome: null,
        occurredAt: new Date("2026-12-19T10:00:00.000Z"),
        recordedAt: new Date("2026-12-19T10:00:00.000Z"),
      }),
    ).toThrow("Performance evidence requires a server-verified outcome.");
  });

  it("rejects performance mappings for reading and unavailable media activities", () => {
    expect(() =>
      evidenceMappingSchema.parse({ ...mapping, activityType: "reading" }),
    ).toThrow("This activity type is not approved for performance evidence.");
    expect(() =>
      evidenceMappingSchema.parse({
        ...mapping,
        activityType: "speaking_practice",
      }),
    ).toThrow("This activity type is not approved for performance evidence.");
  });
});

it("distinguishes same-part evidence in goal options, progress and historical links", () => {
  const item = { ...mapping, itemId: "part-a", outcome: "correct" as const };
  const other = { ...item, id: "another-record" };
  for (const includeOutcome of [true, false]) {
    expect(formatEvidenceLabel(item, includeOutcome)).not.toEqual(
      formatEvidenceLabel(other, includeOutcome),
    );
    expect(formatEvidenceLabel(item, includeOutcome)).toContain("part-a");
  }
  expect(formatHistoricalEvidenceLabel(item.id)).not.toEqual(
    formatHistoricalEvidenceLabel(other.id),
  );
});
