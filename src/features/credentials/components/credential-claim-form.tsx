"use client";

import { useActionState, useState } from "react";
import { Button, buttonVariants } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import {
  type CredentialClaimFormState,
  saveCredentialClaimAction,
} from "@/server/actions/credentials/record-credential-claim";
import {
  type CredentialClaimIssuerType,
  credentialClaimIssuerAuthorities,
  credentialClaimIssuerTypeLabels,
  credentialClaimIssuerTypes,
  latestCredentialIssueDate,
} from "@/server/modules/credentials/domain/credential-claim/credential-claim";
import { PendingSubmitButton } from "./pending-submit-button";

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
const fieldErrorClassName = "text-sm font-medium text-destructive";

const initialState: CredentialClaimFormState = { status: "idle" };

export function CredentialClaimForm({
  claim,
}: Readonly<{ claim: EditableCredentialClaim | null }>) {
  const [issuerType, setIssuerType] = useState<CredentialClaimIssuerType>(
    claim?.issuerType ?? "institution",
  );
  const [issuerName, setIssuerName] = useState(claim?.issuerName ?? "");
  const [credentialTitle, setCredentialTitle] = useState(
    claim?.credentialTitle ?? "",
  );
  const [issueDate, setIssueDate] = useState(claim?.issueDate ?? "");
  const [reference, setReference] = useState(claim?.reference ?? "");
  const [state, formAction] = useActionState(
    saveCredentialClaimAction,
    initialState,
  );
  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;

  const clearForm = () => {
    setIssuerType("institution");
    setIssuerName("");
    setCredentialTitle("");
    setIssueDate("");
    setReference("");
  };

  return (
    <form
      action={formAction}
      className="grid gap-4"
      onReset={(event) => {
        event.preventDefault();
        clearForm();
      }}
    >
      <input name="intent" type="hidden" value="save" />
      {claim ? (
        <>
          <input name="claimId" type="hidden" value={claim.id} />
          <input name="expectedRevision" type="hidden" value={claim.revision} />
        </>
      ) : null}

      {state.status === "error" && state.message ? (
        <p
          className="rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm font-medium text-foreground"
          role="alert"
        >
          {state.message}
        </p>
      ) : null}

      <div className={fieldClassName}>
        <label htmlFor="claim-issuer-type">Issuer type</label>
        <select
          aria-describedby={
            fieldErrors?.issuerType ? "claim-issuer-type-error" : undefined
          }
          aria-invalid={fieldErrors?.issuerType ? true : undefined}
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
        {fieldErrors?.issuerType ? (
          <p className={fieldErrorClassName} id="claim-issuer-type-error">
            {fieldErrors.issuerType}
          </p>
        ) : null}
      </div>
      <p className="-mt-2 text-sm leading-relaxed text-muted-foreground">
        {credentialClaimIssuerAuthorities[issuerType]}
      </p>

      <div className={fieldClassName}>
        <label htmlFor="claim-issuer-name">Issuer name</label>
        <Input
          aria-describedby={
            fieldErrors?.issuerName ? "claim-issuer-name-error" : undefined
          }
          aria-invalid={fieldErrors?.issuerName ? true : undefined}
          id="claim-issuer-name"
          maxLength={120}
          name="issuerName"
          onChange={(event) => setIssuerName(event.target.value)}
          placeholder="Institution or issuer"
          required
          value={issuerName}
        />
        {fieldErrors?.issuerName ? (
          <p className={fieldErrorClassName} id="claim-issuer-name-error">
            {fieldErrors.issuerName}
          </p>
        ) : null}
      </div>

      <div className={fieldClassName}>
        <label htmlFor="claim-credential-title">Credential title</label>
        <Input
          aria-describedby={
            fieldErrors?.credentialTitle
              ? "claim-credential-title-error"
              : undefined
          }
          aria-invalid={fieldErrors?.credentialTitle ? true : undefined}
          id="claim-credential-title"
          maxLength={160}
          name="credentialTitle"
          onChange={(event) => setCredentialTitle(event.target.value)}
          placeholder="Example credential title"
          required
          value={credentialTitle}
        />
        {fieldErrors?.credentialTitle ? (
          <p className={fieldErrorClassName} id="claim-credential-title-error">
            {fieldErrors.credentialTitle}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={fieldClassName}>
          <label htmlFor="claim-issue-date">Issue date (optional)</label>
          <Input
            aria-describedby={
              fieldErrors?.issueDate ? "claim-issue-date-error" : undefined
            }
            aria-invalid={fieldErrors?.issueDate ? true : undefined}
            id="claim-issue-date"
            max={latestCredentialIssueDate(new Date())}
            min="1950-01-01"
            name="issueDate"
            onChange={(event) => setIssueDate(event.target.value)}
            type="date"
            value={issueDate}
          />
          {fieldErrors?.issueDate ? (
            <p className={fieldErrorClassName} id="claim-issue-date-error">
              {fieldErrors.issueDate}
            </p>
          ) : null}
        </div>
        <div className={fieldClassName}>
          <label htmlFor="claim-reference">Reference (optional)</label>
          <Input
            aria-describedby={
              fieldErrors?.reference ? "claim-reference-error" : undefined
            }
            aria-invalid={fieldErrors?.reference ? true : undefined}
            id="claim-reference"
            maxLength={200}
            name="reference"
            onChange={(event) => setReference(event.target.value)}
            placeholder="Certificate or registration number"
            value={reference}
          />
          {fieldErrors?.reference ? (
            <p className={fieldErrorClassName} id="claim-reference-error">
              {fieldErrors.reference}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <PendingSubmitButton
          pendingLabel={claim ? "Saving changes…" : "Adding credential…"}
        >
          {claim ? "Save changes" : "Add self-reported credential"}
        </PendingSubmitButton>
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
