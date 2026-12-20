import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProgressOverviewScreen } from "@/features/progress/components/progress-overview-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getLearnerProfileGoalsRuntime } from "@/server/application/composition/learner-profile-goals";
import { getProgressCompetenciesRuntime } from "@/server/application/composition/progress-competencies";
import {
  listGoalLearningAssociations,
  listLearningGoalsForLearner,
} from "@/server/modules/learner-profile-goals";
import { listLearnerProgress } from "@/server/modules/progress-competencies";

export const metadata: Metadata = {
  title: "Learning progress | VocaClin",
  description: "Review factual learning evidence from completed activities.",
};

export const instant = false;

export default async function LearningProgressPage({
  searchParams,
}: PageProps<"/learn/progress">) {
  const learner = await getCurrentLearner();
  if (!learner) redirect("/sign-in?redirect_url=%2Flearn%2Fprogress");
  const [query, goalsRuntime, progressRuntime] = await Promise.all([
    searchParams,
    getLearnerProfileGoalsRuntime(),
    getProgressCompetenciesRuntime(),
  ]);
  const before = parseEvidenceCursor(query.beforeAt, query.beforeId);
  if (
    (query.beforeAt !== undefined || query.beforeId !== undefined) &&
    !before
  ) {
    redirect("/learn/progress");
  }
  const [goals, progress] = await Promise.all([
    listLearningGoalsForLearner(
      { learnerUserId: learner.actor.userId },
      { goals: goalsRuntime.goals },
    ),
    listLearnerProgress(
      { learnerUserId: learner.actor.userId, limit: 100, before },
      {
        evidence: progressRuntime.evidence,
        competencies: progressRuntime.competencies,
      },
    ),
  ]);
  const associations = await Promise.all(
    goals.map(async (goal) =>
      listGoalLearningAssociations(
        { learnerUserId: learner.actor.userId, goalId: goal.id },
        {
          goals: goalsRuntime.goals,
          associations: goalsRuntime.goalAssociations,
        },
      ),
    ),
  );
  const goalIdsByEvidence = new Map<string, string[]>();
  for (const association of associations.flat()) {
    if (
      association.revokedAt !== null ||
      association.resourceType !== "progress_evidence"
    ) {
      continue;
    }
    const goalIds = goalIdsByEvidence.get(association.resourceId) ?? [];
    goalIds.push(association.goalId);
    goalIdsByEvidence.set(association.resourceId, goalIds);
  }
  const syncStatus = makeSyncStatus(query);
  return (
    <ProgressOverviewScreen
      evidence={progress.evidence}
      goalIdsByEvidence={goalIdsByEvidence}
      goals={goals}
      processingStates={progress.processingStates}
      olderCursor={progress.nextCursor}
      syncStatus={syncStatus}
    />
  );
}

function parseEvidenceCursor(
  rawDate: string | string[] | undefined,
  rawId: string | string[] | undefined,
): Readonly<{ occurredAt: Date; id: string }> | undefined {
  if (rawDate === undefined && rawId === undefined) return undefined;
  if (
    typeof rawDate !== "string" ||
    typeof rawId !== "string" ||
    rawId.length === 0 ||
    rawId.length > 128
  ) {
    return undefined;
  }
  const occurredAt = new Date(rawDate);
  if (
    Number.isNaN(occurredAt.getTime()) ||
    occurredAt.toISOString() !== rawDate
  ) {
    return undefined;
  }
  return { occurredAt, id: rawId };
}

function makeSyncStatus(
  query: Record<string, string | string[] | undefined>,
): string | null {
  if (query.sync === "already_processing") {
    return "Another evidence batch is already running. Try again shortly.";
  }
  if (query.sync === "processing_failed") {
    return "A source could not be processed. Its failure was recorded for retry.";
  }
  if (query.processed !== undefined) {
    const processed = numericQueryValue(query.processed);
    const excluded = numericQueryValue(query.excluded);
    const unresolved = numericQueryValue(query.unresolved);
    const hasMore = query.more === "1";
    if (processed === null || excluded === null || unresolved === null)
      return null;
    return `Batch complete: ${processed} evidence records added, ${excluded} sources excluded, ${unresolved} unresolved.${hasMore ? " More sources remain; check again to continue." : ""}`;
  }
  return null;
}

function numericQueryValue(
  value: string | string[] | undefined,
): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
