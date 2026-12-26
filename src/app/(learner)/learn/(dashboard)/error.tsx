"use client";

import { Button } from "@/components/vocaclin/button";
import { Card, CardContent } from "@/components/vocaclin/card";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";

export default function LearnerDashboardError({
  reset,
}: {
  reset: () => void;
}) {
  return (
    <LearnerLearningShell activePath="/learn">
      <Card>
        <CardContent className="grid gap-4">
          <p role="alert" className="text-sm text-foreground">
            Unable to load your dashboard. Check your connection and sign-in.
          </p>
          <div>
            <Button onClick={reset}>Retry</Button>
          </div>
        </CardContent>
      </Card>
    </LearnerLearningShell>
  );
}
