import { ArrowRight, Route } from "lucide-react";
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
import type { LearningGoal } from "@/server/modules/learner-profile-goals";
import type { LearningPathRecommendation } from "@/server/modules/learning";
import { explainLearningRecommendation } from "@/server/modules/learning";

export function LearningPathView({
  goals,
  selectedGoalId,
  available,
  hasUnavailableLearning,
  reason,
  recommendations,
}: Readonly<{
  goals: readonly LearningGoal[];
  selectedGoalId: string | null;
  available: boolean;
  hasUnavailableLearning: boolean;
  reason: string | null;
  recommendations: readonly LearningPathRecommendation[];
}>) {
  const selectedGoal = goals.find((goal) => goal.id === selectedGoalId);
  return (
    <LearnerLearningShell activePath="/learn/learning-path">
      <header className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-brand-teal">
          Learner workspace
        </p>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Learning path
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Suggestions are based only on linked active course versions, recorded
          completion, and explicit curriculum prerequisites.
        </p>
      </header>

      <form className="mb-6 flex flex-wrap items-end gap-3">
        <label className="grid min-w-64 gap-2 text-sm font-medium">
          Choose a goal
          <select
            className="min-h-11 rounded-lg border border-input bg-background px-3"
            defaultValue={selectedGoalId ?? ""}
            name="goalId"
            required
          >
            <option disabled value="">
              Select a goal
            </option>
            {goals.map((goal) => (
              <option key={goal.id} value={goal.id}>
                {goal.title} · {goal.status}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline">
          Show path
        </Button>
      </form>

      {hasUnavailableLearning && (
        <p className="mb-4 rounded-lg border border-border bg-muted p-4 text-sm">
          Some linked learning could not be verified. Only verified activities
          can appear in this path.
        </p>
      )}

      {!selectedGoalId ? (
        <Card>
          <CardHeader>
            <CardTitle>Select a learning goal</CardTitle>
            <CardDescription>
              Choose a goal to check its linked learning and prerequisites.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : !selectedGoal ? (
        <Card>
          <CardHeader>
            <CardTitle>Goal unavailable</CardTitle>
            <CardDescription>
              This goal is not available in your account.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : !available ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {reason === "goal_not_active"
                ? "This goal is not active"
                : reason === "no_linked_learning"
                  ? "No linked learning is available"
                  : "No eligible next activity is available"}
            </CardTitle>
            <CardDescription>
              {reason === "no_linked_learning"
                ? "Link an active personal course enrollment to this goal to build a path."
                : "A path is shown only when linked, exact-version learning and its required prerequisites can be verified. No scores or proficiency estimates are inferred."}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <section aria-labelledby="recommendations-heading">
          <div className="mb-4 flex items-center gap-3">
            <Route aria-hidden="true" className="size-5 text-brand-teal" />
            <div>
              <h2
                className="font-heading text-xl font-bold"
                id="recommendations-heading"
              >
                Suggested next activities
              </h2>
              <p className="text-sm text-muted-foreground">
                For “{selectedGoal.title}”
              </p>
            </div>
          </div>
          <ol className="grid gap-4">
            {recommendations.map((recommendation) => {
              const { candidate } = recommendation;
              const href = `/learn/courses/${encodeURIComponent(candidate.curriculumId)}/lessons/${encodeURIComponent(candidate.nodeId)}?version=${candidate.curriculumVersion}`;
              return (
                <li key={candidate.id}>
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <CardTitle>{candidate.title}</CardTitle>
                          <CardDescription className="mt-1">
                            Course version {candidate.curriculumVersion}
                          </CardDescription>
                        </div>
                        <Badge variant="outline">
                          {recommendation.reason === "required_prerequisite"
                            ? "Prerequisite"
                            : "Continue learning"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3">
                      <p className="max-w-2xl text-sm text-muted-foreground">
                        {explainLearningRecommendation(recommendation)}
                      </p>
                      <Button
                        render={
                          <a href={href}>
                            Open lesson
                            <ArrowRight aria-hidden="true" />
                          </a>
                        }
                      />
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </LearnerLearningShell>
  );
}
