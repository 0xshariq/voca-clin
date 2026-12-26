import { Award, ChevronRight } from "lucide-react";
import { Badge } from "@/components/vocaclin/badge";
import {
  type CredentialStatus,
  credentialStatusLabels,
} from "@/server/modules/credentials/domain/credential-status";

export type CredentialListEntry = Readonly<{
  id: string;
  displayTitle: string;
  status: CredentialStatus;
  issuedAt: Date;
  curriculumTitle: string;
  curriculumVersion: number;
}>;

const statusTones: Readonly<
  Record<CredentialStatus, "success" | "warning" | "critical">
> = {
  active: "success",
  suspended: "warning",
  revoked: "critical",
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function CredentialStatusBadge({
  status,
}: Readonly<{ status: CredentialStatus }>) {
  return (
    <Badge tone={statusTones[status]}>{credentialStatusLabels[status]}</Badge>
  );
}

export function CredentialList({
  credentials,
}: Readonly<{ credentials: readonly CredentialListEntry[] }>) {
  return (
    <ul className="grid gap-3">
      {credentials.map((credential) => (
        <li
          className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
          key={credential.id}
        >
          <div className="flex min-w-0 gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-soft-teal text-brand-teal">
              <Award aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-foreground">
                {credential.displayTitle}
              </p>
              <p className="text-sm text-muted-foreground">
                Version {credential.curriculumVersion} · Course completion only
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <CredentialStatusBadge status={credential.status} />
                <span className="text-xs text-muted-foreground">
                  Recorded {dateFormatter.format(credential.issuedAt)}
                </span>
              </div>
            </div>
          </div>
          <a
            className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href={`/learn/credentials/${encodeURIComponent(credential.id)}`}
          >
            View status history
            <ChevronRight aria-hidden="true" className="size-4" />
          </a>
        </li>
      ))}
    </ul>
  );
}
