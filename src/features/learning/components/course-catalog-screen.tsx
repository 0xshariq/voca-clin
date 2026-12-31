import { ArrowRight, BookOpen, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/vocaclin/badge";
import { Button } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { PageHeading } from "@/components/vocaclin/page-heading";
import type { Curriculum } from "@/server/modules/curriculum/domain/curriculum/curriculum";
import { LearnerLearningShell } from "./learner-learning-shell";

export function CourseCatalogScreen({
  curricula,
  hasAccess,
}: Readonly<{
  curricula: readonly Curriculum[];
  hasAccess: boolean;
}>) {
  return (
    <LearnerLearningShell activePath="/learn/courses">
      <PageHeading
        eyebrow="Learner workspace"
        title="Your courses"
        description="Continue an enrolled course or explore published learning resources available to your account."
      />

      {!hasAccess ? (
        <Card className="border-brand-teal/20 bg-soft-teal/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LockKeyhole
                aria-hidden="true"
                className="size-5 text-brand-teal"
              />
              Learning access is not active
            </CardTitle>
            <CardDescription>
              A personal learning entitlement is required to view and join
              courses. If you think this is unexpected, contact support.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : curricula.length === 0 ? (
        <Card>
          <CardHeader>
            <div className="mb-2 grid size-12 place-items-center rounded-xl bg-soft-teal text-brand-teal">
              <BookOpen aria-hidden="true" />
            </div>
            <CardTitle>No published courses yet</CardTitle>
            <CardDescription>
              There are no approved learning resources available right now.
              Check back later.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {curricula.map((curriculum) => (
            <Card key={`${curriculum.id}:${curriculum.version}`}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <CardTitle>{curriculum.name}</CardTitle>
                  <Badge variant="outline">Published</Badge>
                </div>
                <CardDescription>
                  {curriculum.nodes.length}{" "}
                  {curriculum.nodes.length === 1 ? "lesson" : "lessons"} ·
                  Version {curriculum.version}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  nativeButton={false}
                  render={
                    <a
                      href={`/learn/courses/${encodeURIComponent(curriculum.id)}?version=${curriculum.version}`}
                    >
                      View course
                      <ArrowRight aria-hidden="true" />
                    </a>
                  }
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </LearnerLearningShell>
  );
}
