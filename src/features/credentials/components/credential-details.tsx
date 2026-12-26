import { Award, LockKeyhole } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import type { CredentialHistoryEvent } from "@/server/modules/credentials/domain/credential-history";
import { credentialStatusLabels } from "@/server/modules/credentials/domain/credential-status";
import { credentialWording } from "@/server/modules/credentials/domain/credential-wording";
import {
  type CredentialListEntry,
  CredentialStatusBadge,
} from "./credential-list";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function describeEvent(event: CredentialHistoryEvent): Readonly<{
  title: string;
  detail: string | null;
}> {
  if (event.type === "issued") {
    return {
      title: "Record issued",
      detail:
        "Issued automatically after every required course activity was completed.",
    };
  }
  if (event.type === "status_changed") {
    return {
      title: `Status changed to ${event.toStatus ? credentialStatusLabels[event.toStatus] : "unknown"}`,
      detail: event.reason,
    };
  }
  return {
    title: "Display title corrected",
    detail: event.reason,
  };
}

export function CredentialDetails({
  credential,
  history,
}: Readonly<{
  credential: CredentialListEntry;
  history: readonly CredentialHistoryEvent[];
}>) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-12 place-items-center rounded-2xl bg-soft-teal text-brand-teal">
                <Award aria-hidden="true" className="size-5" />
              </span>
              <CredentialStatusBadge status={credential.status} />
            </div>
            <CardTitle className="font-heading text-xl tracking-tight sm:text-2xl">
              {credentialWording.courseCompletionTitle}
            </CardTitle>
            <CardDescription>{credential.displayTitle}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <dl className="divide-y divide-border text-sm">
              <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-6">
                <dt className="text-muted-foreground">Issuing authority</dt>
                <dd className="font-semibold text-foreground">VocaClin</dd>
              </div>
              <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-6">
                <dt className="text-muted-foreground">Record</dt>
                <dd className="font-semibold text-foreground">
                  {credential.displayTitle} · Version{" "}
                  {credential.curriculumVersion}
                </dd>
              </div>
              <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-6">
                <dt className="text-muted-foreground">Evidence covered</dt>
                <dd className="font-semibold text-foreground">
                  {credentialWording.courseCompletionEvidence}
                </dd>
              </div>
              <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-6">
                <dt className="text-muted-foreground">Recorded</dt>
                <dd className="font-semibold text-foreground">
                  {dateFormatter.format(credential.issuedAt)}
                </dd>
              </div>
            </dl>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {credentialWording.courseCompletionDetailNote}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-heading">Status history</CardTitle>
            <CardDescription>
              Read-only history of this completion record.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {history.length === 0 ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                No status events are recorded for this credential.
              </p>
            ) : (
              <ol className="grid gap-4">
                {history.map((event) => {
                  const described = describeEvent(event);
                  return (
                    <li className="flex gap-3" key={event.id}>
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-teal"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          {described.title}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {dateFormatter.format(event.at)}
                        </p>
                        {described.detail ? (
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                            {described.detail}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            <a
              className="text-sm font-semibold text-brand-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/learn/credentials/claims"
            >
              See self-reported credentials →
            </a>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
        <LockKeyhole
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-brand-teal"
        />
        <p>{credentialWording.displayOnlyDisclosure}</p>
      </div>
    </div>
  );
}
