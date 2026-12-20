import { Activity, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import { associateGoalLearningRecordAction } from "@/server/actions/learner-profile-goals/manage-learning-goals";
import { syncLearningProgressAction } from "@/server/actions/progress-competencies/sync-learning-progress";
import type { LearningGoal } from "@/server/modules/learner-profile-goals";
import type {
  EvidenceProcessingState,
  ProgressEvidence,
} from "@/server/modules/progress-competencies";

export function ProgressOverviewScreen({
  evidence,
  processingStates,
  goals,
  goalIdsByEvidence,
  olderCursor,
  syncStatus,
}: Readonly<{
  evidence: readonly ProgressEvidence[];
  processingStates: readonly EvidenceProcessingState[];
  goals: readonly LearningGoal[];
  goalIdsByEvidence: ReadonlyMap<string, readonly string[]>;
  olderCursor: Readonly<{ occurredAt: Date; id: string }> | null;
  syncStatus: string | null;
}>) {
  const goalsById = new Map(goals.map((goal) => [goal.id, goal]));
  return (
    <LearnerLearningShell activePath="/learn/progress">
      <header className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-brand-teal">
          Learner workspace
        </p>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Learning progress
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Review factual evidence from supported completed activities. These
          records are not a score, proficiency rating, or credential.
        </p>
      </header>

      <Card className="mb-6 border-brand-teal/20 bg-soft-teal/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity aria-hidden="true" className="size-5 text-brand-teal" />
            Evidence processing
          </CardTitle>
          <CardDescription>
            New activity records are reconciled in bounded, retry-safe batches.
            Unsupported activities and sources without a matching mapping are
            excluded or left unresolved; no learner answer text is shown here.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <form action={syncLearningProgressAction}>
            <Button type="submit" variant="outline">
              <RefreshCw aria-hidden="true" />
              Check for new evidence
            </Button>
          </form>
          {syncStatus && <output className="text-sm">{syncStatus}</output>}
        </CardContent>
      </Card>

      <section aria-labelledby="evidence-heading" className="mb-8">
        <h2
          className="mb-4 font-heading text-xl font-bold"
          id="evidence-heading"
        >
          Evidence history
        </h2>
        {evidence.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>No evidence recorded</CardTitle>
              <CardDescription>
                Evidence appears here only when a completed activity has an
                eligible, version-matched mapping.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <ol className="grid gap-3">
            {evidence.map((item) => {
              const linkedGoalIds = goalIdsByEvidence.get(item.id) ?? [];
              const linkedGoals = linkedGoalIds
                .map((id) => goalsById.get(id))
                .filter((goal) => goal !== undefined);
              return (
                <li key={item.id}>
                  <Card>
                    <CardContent className="grid gap-3 pt-5 sm:grid-cols-[1fr_auto] sm:items-start">
                      <div>
                        <p className="font-semibold">{evidenceTitle(item)}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Completed{" "}
                          <time dateTime={item.occurredAt.toISOString()}>
                            {item.occurredAt.toISOString().slice(0, 10)}
                          </time>
                        </p>
                        {linkedGoals.length > 0 && (
                          <p className="mt-2 text-sm text-muted-foreground">
                            Linked to:{" "}
                            {linkedGoals.map((goal) => goal.title).join(", ")}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="outline">{item.classification}</Badge>
                        {item.outcome && (
                          <Badge
                            variant={
                              item.outcome === "correct"
                                ? "secondary"
                                : "outline"
                            }
                          >
                            {item.outcome}
                          </Badge>
                        )}
                      </div>
                      {goals.some(
                        (goal) =>
                          goal.status === "active" &&
                          !linkedGoalIds.includes(goal.id),
                      ) && (
                        <form
                          action={associateGoalLearningRecordAction}
                          className="flex flex-wrap items-end gap-2 sm:col-span-2"
                        >
                          <input
                            name="recordType"
                            type="hidden"
                            value="progress_evidence"
                          />
                          <input
                            name="recordId"
                            type="hidden"
                            value={item.id}
                          />
                          <label className="grid gap-1 text-xs font-medium">
                            Link to a goal
                            <select
                              className="min-h-10 rounded-lg border border-input bg-background px-3 text-sm"
                              defaultValue=""
                              name="goalId"
                              required
                            >
                              <option disabled value="">
                                Choose a goal
                              </option>
                              {goals
                                .filter(
                                  (goal) =>
                                    goal.status === "active" &&
                                    !linkedGoalIds.includes(goal.id),
                                )
                                .map((goal) => (
                                  <option key={goal.id} value={goal.id}>
                                    {goal.title}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <Button type="submit" variant="outline">
                            Link
                          </Button>
                        </form>
                      )}
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {olderCursor && (
        <div className="mt-5">
          <Button
            render={
              <a
                href={`/learn/progress?beforeAt=${encodeURIComponent(olderCursor.occurredAt.toISOString())}&beforeId=${encodeURIComponent(olderCursor.id)}`}
              >
                Load older evidence
              </a>
            }
            variant="outline"
          />
        </div>
      )}

      <section aria-labelledby="processing-heading">
        <h2
          className="mb-4 font-heading text-xl font-bold"
          id="processing-heading"
        >
          Source checks
        </h2>
        {processingStates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No source checks have been recorded yet.
          </p>
        ) : (
          <ul className="grid gap-2">
            {processingStates.map((state) => (
              <li
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3"
                key={state.sourceAttemptId}
              >
                <span className="text-sm">
                  {state.reason
                    ? processingReason(state.reason)
                    : "Evidence recorded"}
                </span>
                <Badge
                  variant={state.state === "recorded" ? "secondary" : "outline"}
                >
                  {state.state}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </LearnerLearningShell>
  );
}

function evidenceTitle(evidence: ProgressEvidence): string {
  const skill = evidence.skill ? ` · ${evidence.skill}` : "";
  const part = evidence.itemId ? " · activity part" : "";
  return `${evidence.activityType}${skill}${part}`;
}

function processingReason(reason: EvidenceProcessingState["reason"]): string {
  switch (reason) {
    case "no_approved_mapping":
      return "No approved mapping is available for this source version.";
    case "source_not_eligible":
      return "This source is not eligible for progress evidence.";
    case "source_version_unavailable":
      return "The exact completed source version could not be verified.";
    case "mapping_version_unavailable":
      return "The exact mapping version is unavailable.";
    case "target_competency_unavailable":
      return "The mapped competency definition is unavailable.";
    case "processing_error":
      return "Evidence processing needs to be retried.";
    case null:
      return "Evidence recorded.";
  }
}
