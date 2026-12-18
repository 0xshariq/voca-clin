import { BookOpenCheck } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { LearningActivityVersion } from "@/server/modules/learning/ports/learning-activity-repository";
import { LearnerLearningShell } from "./learner-learning-shell";

export function PracticeCatalogScreen({
  activities,
  hasAccess,
  nextCursor,
}: Readonly<{
  activities: readonly LearningActivityVersion[];
  hasAccess: boolean;
  nextCursor: string | null;
}>) {
  return (
    <LearnerLearningShell activePath="/learn/practice">
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-brand-teal">
          Practice
        </p>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Practice activities
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Work through approved activities at your own pace. Feedback is
          provided only where the activity supports deterministic evaluation.
        </p>
      </div>
      {!hasAccess ? (
        <Card>
          <CardHeader>
            <CardTitle>Learning access is not active</CardTitle>
            <CardDescription>
              A personal learning entitlement is required to use practice
              activities.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : activities.length === 0 ? (
        <Card>
          <CardHeader>
            <div className="mb-2 grid size-12 place-items-center rounded-xl bg-soft-teal text-brand-teal">
              <BookOpenCheck aria-hidden="true" />
            </div>
            <CardTitle>No published practice activities yet</CardTitle>
            <CardDescription>
              Approved practice activities will appear here when available.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {activities.map((activity) => (
            <Card
              key={`${activity.activity.content.id}:${activity.publishedVersionId}`}
            >
              <CardHeader>
                <CardTitle>{activity.activity.content.title}</CardTitle>
                <CardDescription>
                  {activity.activity.content.description ??
                    `${activity.activity.content.skills.join(", ")} practice`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <a
                  className="font-medium text-brand-teal underline-offset-4 hover:underline"
                  href={`/learn/practice/${encodeURIComponent(activity.activity.content.id)}?versionId=${encodeURIComponent(activity.publishedVersionId)}`}
                >
                  Start activity
                </a>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {nextCursor ? (
        <a
          className="mt-6 inline-flex font-medium text-brand-teal underline-offset-4 hover:underline"
          href={`/learn/practice?after=${encodeURIComponent(nextCursor)}`}
        >
          More activities
        </a>
      ) : null}
    </LearnerLearningShell>
  );
}
