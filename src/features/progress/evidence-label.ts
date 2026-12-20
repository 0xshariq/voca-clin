import type { ProgressEvidence } from "@/server/modules/progress-competencies";

export function formatEvidenceLabel(
  evidence: Pick<
    ProgressEvidence,
    | "id"
    | "activityType"
    | "skill"
    | "outcome"
    | "itemId"
    | "classification"
    | "sourceActivityVersion"
  >,
  includeOutcome = true,
): string {
  const skill = evidence.skill ? ` · ${evidence.skill}` : "";
  const outcome = evidence.outcome ? ` · ${evidence.outcome}` : "";
  const part = evidence.itemId ? `part ${evidence.itemId}` : "whole activity";
  const result = includeOutcome
    ? ` · ${evidence.classification}${outcome}`
    : "";
  return `${evidence.activityType} v${evidence.sourceActivityVersion}${skill}${result} · ${part} · evidence ${evidence.id}`;
}

export function formatHistoricalEvidenceLabel(evidenceId: string): string {
  return `Learning evidence (historical · ${evidenceId})`;
}
