import { ArrowLeft, LockKeyhole } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";

type ResultView = {
  attempt: {
    id: string;
    examId: string;
    title: string;
    version: string;
    status: "active" | "submitted" | "expired" | "frozen";
    started: number;
    submitted: number | null;
    itemCount: number;
  };
  result: {
    status: "pending" | "released";
    method: "automatic-objective";
    rubricVersion: string;
    revision: number;
    correctItems: number | null;
    evaluatedItems: number | null;
    pendingItems: number;
    createdAt: Date;
    releasedAt: Date | null;
    corrected: boolean;
  } | null;
  corrections: Array<{
    revision: number;
    correctItems: number;
    evaluatedItems: number;
    releasedAt: Date | null;
  }>;
};

export function AssessmentResultScreen({ data }: { data: ResultView }) {
  const { attempt, result } = data;
  const attemptStatus =
    attempt.status === "submitted"
      ? "Submitted"
      : attempt.status === "expired"
        ? "Deadline submitted"
        : "In progress";

  return (
    <LearnerLearningShell activePath="/learn/assessments">
      <div className="grid min-w-0 gap-6 wrap-anywhere">
        <a
          className="inline-flex w-fit items-center gap-2 font-semibold text-brand-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          href="/learn/assessments"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to assessments
        </a>
        <PageHeading
          title={attempt.title}
          description={`Assessment result · ${result?.status === "released" ? "released evaluation" : result?.status === "pending" ? "evaluation pending" : "no evaluated result"}`}
          className="mb-0"
        />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.8fr)]">
          <Card>
            <CardHeader>
              <CardTitle>Attempt record</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5">
              <Badge variant="secondary" className="w-fit">
                {attemptStatus}
              </Badge>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Detail
                  label="Started"
                  value={new Date(attempt.started).toUTCString()}
                />
                <Detail
                  label="Submitted"
                  value={
                    attempt.submitted
                      ? new Date(attempt.submitted).toUTCString()
                      : "Not submitted"
                  }
                />
                <Detail label="Questions" value={String(attempt.itemCount)} />
                <Detail
                  label="Evaluation method"
                  value={result ? "Deterministic objective" : "Not available"}
                />
                {result && (
                  <Detail
                    label="Rubric version"
                    value="Pinned objective keys"
                  />
                )}
              </dl>
              {result?.status === "released" ? (
                <Alert>
                  <LockKeyhole aria-hidden="true" />
                  <AlertTitle>
                    {result.corrected
                      ? "Corrected result released"
                      : "Result released"}
                  </AlertTitle>
                  <AlertDescription>
                    {result.correctItems} of {result.evaluatedItems} objective
                    responses were correct. This is an item count, not a
                    proficiency or placement level.
                  </AlertDescription>
                </Alert>
              ) : result?.status === "pending" ? (
                <Alert>
                  <LockKeyhole aria-hidden="true" />
                  <AlertTitle>Evaluation pending</AlertTitle>
                  <AlertDescription>
                    Some responses need a permitted evaluation method. No score
                    or feedback is released while evaluation is incomplete.
                  </AlertDescription>
                </Alert>
              ) : attempt.status === "active" ? (
                <Alert>
                  <AlertTitle>Attempt not submitted</AlertTitle>
                  <AlertDescription>
                    Submit the assessment before an evaluation can be created.
                  </AlertDescription>
                </Alert>
              ) : (
                <p className="leading-relaxed text-muted-foreground">
                  Submission is recorded. No evaluated result or feedback is
                  available for this attempt.
                </p>
              )}
              <p className="text-sm leading-relaxed text-muted-foreground">
                Evaluation uses the exact question and examination versions
                attached to this attempt. Correct answers and private marking
                data are not shown here.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Correction history</CardTitle>
            </CardHeader>
            <CardContent>
              {result?.corrected ? (
                <div className="grid gap-3 rounded-xl bg-muted p-4">
                  <p className="font-semibold">Earlier result preserved</p>
                  <ul className="grid gap-2 text-sm leading-relaxed text-muted-foreground">
                    {data.corrections.map((correction) => (
                      <li key={correction.revision}>
                        Revision {correction.revision}:{" "}
                        {correction.correctItems} of {correction.evaluatedItems}{" "}
                        objective responses correct
                        {correction.releasedAt
                          ? ` · released ${new Date(correction.releasedAt).toUTCString()}`
                          : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="grid gap-2 rounded-xl bg-muted p-4">
                  <p className="font-semibold">No corrections to show</p>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    No correction has been recorded for this result. If a
                    correction is authorized in a future workflow, the earlier
                    finalized version will be preserved.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </LearnerLearningShell>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 border-b border-border pb-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-semibold text-foreground">{value}</dd>
    </div>
  );
}
