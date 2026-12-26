"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { ApplicationError } from "@/server/application/errors/application-error";
import {
  removeCredentialClaimSchema,
  saveCredentialClaimSchema,
} from "@/shared/schemas/credentials/credential-claim";

const claimsPath = "/learn/credentials/claims";

export type CredentialClaimField =
  | "issuerType"
  | "issuerName"
  | "credentialTitle"
  | "issueDate"
  | "reference";

export type CredentialClaimFormState = Readonly<{
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Readonly<Partial<Record<CredentialClaimField, string>>>;
}>;

const fieldErrorMessages: Readonly<Record<CredentialClaimField, string>> = {
  issuerType: "Select a valid issuer type.",
  issuerName: "Enter an issuer name of up to 120 characters.",
  credentialTitle: "Enter a credential title of up to 160 characters.",
  issueDate: "Enter a valid issue date as YYYY-MM-DD.",
  reference: "Enter a reference of up to 200 characters.",
};

export async function saveCredentialClaimAction(
  _previousState: CredentialClaimFormState,
  formData: FormData,
): Promise<CredentialClaimFormState> {
  const parsed = saveCredentialClaimSchema.safeParse({
    intent: formData.get("intent") ?? "save",
    claimId: formData.get("claimId") ?? "",
    expectedRevision: formData.get("expectedRevision") ?? "",
    issuerType: formData.get("issuerType"),
    issuerName: formData.get("issuerName"),
    credentialTitle: formData.get("credentialTitle"),
    issueDate: formData.get("issueDate") ?? "",
    reference: formData.get("reference") ?? "",
  });
  if (!parsed.success) {
    const fieldErrors: Partial<Record<CredentialClaimField, string>> = {};
    for (const field of Object.keys(
      fieldErrorMessages,
    ) as CredentialClaimField[]) {
      if (parsed.error.issues.some((issue) => issue.path[0] === field)) {
        fieldErrors[field] = fieldErrorMessages[field];
      }
    }
    return {
      status: "error",
      message:
        Object.keys(fieldErrors).length > 0
          ? "Check the highlighted fields, then try again."
          : "Check the issuer, title, date and reference, then try again.",
      ...(Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
    };
  }

  const learner = await getCurrentLearner();
  if (!learner) {
    const returnTo = parsed.data.claimId
      ? `${claimsPath}?edit=${encodeURIComponent(parsed.data.claimId)}`
      : claimsPath;
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  }

  const claimId = parsed.data.claimId || null;
  const expectedRevision = parsed.data.expectedRevision
    ? Number(parsed.data.expectedRevision)
    : null;
  if (claimId && expectedRevision === null) {
    return {
      status: "error",
      message: "Reload the claims page, then try again.",
    };
  }

  const runtime = await getCredentialsRuntime();
  let outcome: string;
  try {
    const saved = await runtime.recordClaim({
      learnerUserId: learner.actor.userId,
      claimId,
      expectedRevision,
      issuerType: parsed.data.issuerType,
      issuerName: parsed.data.issuerName,
      credentialTitle: parsed.data.credentialTitle,
      issueDate: parsed.data.issueDate || null,
      reference: parsed.data.reference || null,
    });
    outcome = saved.created ? "created=1" : "updated=1";
  } catch (caught) {
    if (!(caught instanceof ApplicationError)) throw caught;
    if (caught.code === "CONFLICT") {
      revalidatePath(claimsPath);
      redirect(`${claimsPath}?error=conflict${editQuery(claimId)}`);
    }
    if (caught.code === "NOT_FOUND") {
      revalidatePath(claimsPath);
      redirect(`${claimsPath}?error=not-found`);
    }
    return {
      status: "error",
      message:
        caught.code === "VALIDATION_ERROR"
          ? caught.message
          : "Unable to save the self-reported credential. Try again.",
    };
  }
  revalidatePath(claimsPath);
  redirect(`${claimsPath}?${outcome}`);
}

export async function removeCredentialClaimAction(
  formData: FormData,
): Promise<never> {
  const parsed = removeCredentialClaimSchema.safeParse({
    intent: formData.get("intent") ?? "remove",
    claimId: formData.get("claimId"),
    expectedRevision: formData.get("expectedRevision"),
  });
  if (!parsed.success) {
    redirect(`${claimsPath}?error=invalid`);
  }
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(claimsPath)}`);
  }
  const runtime = await getCredentialsRuntime();

  let outcome: string;
  try {
    await runtime.removeClaim({
      learnerUserId: learner.actor.userId,
      claimId: parsed.data.claimId,
      expectedRevision: Number(parsed.data.expectedRevision),
    });
    outcome = "removed=1";
  } catch (caught) {
    if (!(caught instanceof ApplicationError)) throw caught;
    outcome =
      caught.code === "CONFLICT"
        ? "error=conflict"
        : caught.code === "NOT_FOUND"
          ? "error=not-found"
          : caught.code === "VALIDATION_ERROR"
            ? "error=invalid"
            : "error=save";
  }
  revalidatePath(claimsPath);
  redirect(`${claimsPath}?${outcome}`);
}

function editQuery(claimId: string | null): string {
  return claimId ? `&edit=${encodeURIComponent(claimId)}` : "";
}
