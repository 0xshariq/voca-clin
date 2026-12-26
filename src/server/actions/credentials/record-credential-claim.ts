"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { ApplicationError } from "@/server/application/errors/application-error";
import { manageCredentialClaimSchema } from "@/shared/schemas/credentials/credential-claim";

const claimsPath = "/learn/credentials/claims";

export async function manageCredentialClaimAction(
  formData: FormData,
): Promise<never> {
  const parsed = manageCredentialClaimSchema.safeParse({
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
    redirect(`${claimsPath}?error=invalid`);
  }
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(claimsPath)}`);
  }
  const runtime = await getCredentialsRuntime();

  let outcome: string;
  try {
    if (parsed.data.intent === "remove") {
      await runtime.removeClaim({
        learnerUserId: learner.actor.userId,
        claimId: parsed.data.claimId,
        expectedRevision: Number(parsed.data.expectedRevision),
      });
      outcome = "removed=1";
    } else {
      const claimId = parsed.data.claimId || null;
      const expectedRevision = parsed.data.expectedRevision
        ? Number(parsed.data.expectedRevision)
        : null;
      if (claimId && expectedRevision === null) {
        redirect(`${claimsPath}?error=invalid`);
      }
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
    }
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
