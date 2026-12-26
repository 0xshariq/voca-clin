import { LockKeyhole } from "lucide-react";
import { Badge } from "@/components/vocaclin/badge";
import { buttonVariants } from "@/components/vocaclin/button";
import { Card, CardContent } from "@/components/vocaclin/card";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import { removeCredentialClaimAction } from "@/server/actions/credentials/record-credential-claim";
import {
  credentialClaimIssuerTypeLabels,
  type ExternalCredentialClaim,
} from "@/server/modules/credentials/domain/credential-claim/credential-claim";
import { credentialWording } from "@/server/modules/credentials/domain/credential-wording";
import { CredentialClaimForm } from "./credential-claim-form";
import { PendingSubmitButton } from "./pending-submit-button";

export function CredentialClaimsScreen({
  claims,
  editingClaim,
  notice,
  error,
}: Readonly<{
  claims: readonly ExternalCredentialClaim[];
  editingClaim: ExternalCredentialClaim | null;
  notice?: string;
  error?: string;
}>) {
  return (
    <LearnerLearningShell activePath="/learn/credentials">
      <a
        className="inline-flex items-center gap-1 text-sm font-semibold text-brand-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href="/learn/credentials"
      >
        ← Back to Credentials
      </a>
      <h1 className="mt-4 mb-6 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
        Institution and external credential claims
      </h1>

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
          <CardContent className="grid gap-3">
            <h2 className="font-heading text-xl font-bold tracking-tight text-foreground">
              {editingClaim
                ? "Edit a self-reported credential"
                : "Add a self-reported credential"}
            </h2>
            <div>
              <Badge tone="warning">Unverified — not submitted</Badge>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {credentialWording.claimDraftNotice}
            </p>
            <CredentialClaimForm
              claim={editingClaim}
              key={editingClaim?.id ?? "new"}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4">
            <h2 className="font-heading text-xl font-bold tracking-tight text-foreground">
              Issuer and verification
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {credentialWording.issuerAuthorityNote}
            </p>
            <dl className="divide-y divide-border text-sm">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-muted-foreground">Supporting documents</dt>
                <dd className="font-semibold text-foreground">
                  {credentialWording.supportingDocumentsNotCollected}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-muted-foreground">Verification</dt>
                <dd className="font-semibold text-foreground">
                  {credentialWording.verificationUnavailable}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <section className="mt-6 grid gap-3">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          Your self-reported credentials
        </h2>
        {claims.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border bg-card px-5 py-4 text-sm text-muted-foreground">
            No self-reported credentials yet. Anything you add here stays
            unverified and display-only.
          </p>
        ) : (
          <ul className="grid gap-3">
            {claims.map((claim) => (
              <li
                className="grid gap-3 rounded-2xl border border-border bg-card p-5"
                key={claim.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {claim.credentialTitle}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {claim.issuerName} ·{" "}
                      {credentialClaimIssuerTypeLabels[claim.issuerType]}
                    </p>
                  </div>
                  <Badge tone="warning">
                    {credentialWording.claimUnverifiedBadge}
                  </Badge>
                </div>
                {claim.issueDate || claim.reference ? (
                  <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                    {claim.issueDate ? (
                      <div>
                        <dt className="sr-only">Issue date</dt>
                        <dd>Issue date: {claim.issueDate}</dd>
                      </div>
                    ) : null}
                    {claim.reference ? (
                      <div>
                        <dt className="sr-only">Reference</dt>
                        <dd>Reference: {claim.reference}</dd>
                      </div>
                    ) : null}
                  </dl>
                ) : null}
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                    href={`/learn/credentials/claims?edit=${encodeURIComponent(claim.id)}`}
                  >
                    Edit
                  </a>
                  <form action={removeCredentialClaimAction}>
                    <input name="intent" type="hidden" value="remove" />
                    <input name="claimId" type="hidden" value={claim.id} />
                    <input
                      name="expectedRevision"
                      type="hidden"
                      value={claim.revision}
                    />
                    <PendingSubmitButton
                      pendingLabel="Removing…"
                      size="sm"
                      variant="outline"
                    >
                      Remove
                    </PendingSubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
        <LockKeyhole
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-brand-teal"
        />
        <p>
          {credentialWording.claimUnverifiedBadge}. Claims are stored exactly as
          you enter them; nothing is issued, submitted or verified.
        </p>
      </div>
    </LearnerLearningShell>
  );
}
