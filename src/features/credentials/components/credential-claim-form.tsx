"use client";

import { useState } from "react";
import { Button, buttonVariants } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import { manageCredentialClaimAction } from "@/server/actions/credentials/record-credential-claim";
import {
  type CredentialClaimIssuerType,
  credentialClaimIssuerAuthorities,
  credentialClaimIssuerTypeLabels,
  credentialClaimIssuerTypes,
} from "@/server/modules/credentials/domain/credential-claim/credential-claim";

export type EditableCredentialClaim = Readonly<{
  id: string;
  issuerType: CredentialClaimIssuerType;
  issuerName: string;
  credentialTitle: string;
  issueDate: string | null;
  reference: string | null;
  revision: number;
}>;

const fieldClassName = "grid gap-2 text-sm font-medium text-foreground";
const selectClassName =
  "min-h-11 rounded-xl border border-input bg-background px-3 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function CredentialClaimForm({
  claim,
}: Readonly<{ claim: EditableCredentialClaim | null }>) {
  const [issuerType, setIssuerType] = useState<CredentialClaimIssuerType>(
    claim?.issuerType ?? "institution",
  );
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={manageCredentialClaimAction} className="grid gap-4">
      <input name="intent" type="hidden" value="save" />
      {claim ? (
        <>
          <input name="claimId" type="hidden" value={claim.id} />
          <input name="expectedRevision" type="hidden" value={claim.revision} />
        </>
      ) : null}

      <div className={fieldClassName}>
        <label htmlFor="claim-issuer-type">Issuer type</label>
        <select
          className={selectClassName}
          id="claim-issuer-type"
          name="issuerType"
          onChange={(event) =>
            setIssuerType(event.target.value as CredentialClaimIssuerType)
          }
          required
          value={issuerType}
        >
          {credentialClaimIssuerTypes.map((type) => (
            <option key={type} value={type}>
              {credentialClaimIssuerTypeLabels[type]}
            </option>
          ))}
        </select>
      </div>
      <p className="-mt-2 text-sm leading-relaxed text-muted-foreground">
        {credentialClaimIssuerAuthorities[issuerType]}
      </p>

      <div className={fieldClassName}>
        <label htmlFor="claim-issuer-name">Issuer name</label>
        <Input
          defaultValue={claim?.issuerName ?? ""}
          id="claim-issuer-name"
          maxLength={120}
          name="issuerName"
          placeholder="Institution or issuer"
          required
        />
      </div>

      <div className={fieldClassName}>
        <label htmlFor="claim-credential-title">Credential title</label>
        <Input
          defaultValue={claim?.credentialTitle ?? ""}
          id="claim-credential-title"
          maxLength={160}
          name="credentialTitle"
          placeholder="Example credential title"
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={fieldClassName}>
          <label htmlFor="claim-issue-date">Issue date (optional)</label>
          <Input
            defaultValue={claim?.issueDate ?? ""}
            id="claim-issue-date"
            max={today}
            name="issueDate"
            type="date"
          />
        </div>
        <div className={fieldClassName}>
          <label htmlFor="claim-reference">Reference (optional)</label>
          <Input
            defaultValue={claim?.reference ?? ""}
            id="claim-reference"
            maxLength={200}
            name="reference"
            placeholder="Certificate or registration number"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button type="submit">
          {claim ? "Save changes" : "Add self-reported credential"}
        </Button>
        {claim ? (
          <a
            className={buttonVariants({ variant: "outline" })}
            href="/learn/credentials/claims"
          >
            Cancel edit
          </a>
        ) : (
          <Button type="reset" variant="outline">
            Clear form
          </Button>
        )}
      </div>
    </form>
  );
}
