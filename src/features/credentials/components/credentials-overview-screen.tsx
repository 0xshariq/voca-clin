import { Award, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/vocaclin/badge";
import { Card, CardContent } from "@/components/vocaclin/card";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import { issueCourseCompletionCredentialAction } from "@/server/actions/credentials/issue-course-completion";
import { credentialWording } from "@/server/modules/credentials/domain/credential-wording";
import { CredentialList, type CredentialListEntry } from "./credential-list";
import { PendingSubmitButton } from "./pending-submit-button";

type ReadyCompletion = Readonly<{
  enrolmentId: string;
  curriculumTitle: string;
  curriculumVersion: number;
  completedAt: Date;
}>;

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function CredentialsOverviewScreen({
  credentials,
  readyToRecord,
  notice,
  error,
}: Readonly<{
  credentials: readonly CredentialListEntry[];
  readyToRecord: readonly ReadyCompletion[];
  notice?: string;
  error?: string;
}>) {
  return (
    <LearnerLearningShell activePath="/learn/credentials">
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Credentials
        </h1>
        <p className="mt-1 text-muted-foreground">
          Availability of VocaClin course-completion credentials.
        </p>
      </header>

      {notice ? (
        <output className="mb-5 block rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm font-medium text-foreground">
          {notice}
        </output>
      ) : null}
      {error ? (
        <p
          className="mb-5 rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm font-medium text-foreground"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardContent className="grid gap-4">
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-14 place-items-center rounded-2xl bg-soft-teal text-brand-teal">
                <Award aria-hidden="true" className="size-6" />
              </span>
              <Badge tone="warning">Completion records only</Badge>
            </div>
            <div>
              <h2 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Course-completion credentials
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {credentialWording.courseCompletionSummary}
              </p>
            </div>

            {credentials.length > 0 ? (
              <div className="grid gap-3">
                <h3 className="font-heading text-base font-semibold text-foreground">
                  Your completion records
                </h3>
                <CredentialList credentials={credentials} />
              </div>
            ) : readyToRecord.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-4 text-sm leading-relaxed text-muted-foreground">
                No completion records yet. A record appears after you complete
                every required activity in an enrolled course.{" "}
                <a
                  className="font-semibold text-brand-teal underline-offset-4 hover:underline"
                  href="/learn/courses"
                >
                  View courses
                </a>
              </div>
            ) : null}

            {readyToRecord.length > 0 ? (
              <div className="grid gap-3">
                <h3 className="font-heading text-base font-semibold text-foreground">
                  Ready to record
                </h3>
                <ul className="grid gap-3">
                  {readyToRecord.map((item) => (
                    <li
                      className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
                      key={item.enrolmentId}
                    >
                      <div>
                        <p className="font-semibold text-foreground">
                          {item.curriculumTitle}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Version {item.curriculumVersion} · Completed{" "}
                          {dateFormatter.format(item.completedAt)}
                        </p>
                      </div>
                      <form action={issueCourseCompletionCredentialAction}>
                        <input
                          name="enrolmentId"
                          type="hidden"
                          value={item.enrolmentId}
                        />
                        <PendingSubmitButton pendingLabel="Recording…">
                          Record completion
                        </PendingSubmitButton>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <a
              className="text-sm font-semibold text-brand-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/learn/progress"
            >
              View recorded learning activity →
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4">
            <h2 className="font-heading text-xl font-bold tracking-tight text-foreground">
              Credentials from other issuers
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {credentialWording.externalClaimsNotice}
            </p>
            <a
              className="text-sm font-semibold text-brand-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/learn/credentials/claims"
            >
              Add or review self-reported credentials →
            </a>
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
        <LockKeyhole
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-brand-teal"
        />
        <p>{credentialWording.displayOnlyDisclosure}</p>
      </div>
    </LearnerLearningShell>
  );
}
