import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CredentialClaimsScreen } from "@/features/credentials/components/credential-claims-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";

export const metadata: Metadata = {
  title: "Credential claims | VocaClin",
  description: "Review self-reported institution and external credentials.",
};

export const instant = false;

const errorMessages: Readonly<Record<string, string>> = {
  conflict: "The self-reported credential changed. Reload and try again.",
  "not-found": "The self-reported credential was not found.",
  invalid:
    "Check the issuer, title, date and reference, then try again. Issue dates cannot be in the future.",
};

export default async function LearnerCredentialClaimsPage({
  searchParams,
}: PageProps<"/learn/credentials/claims">) {
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect("/sign-in?redirect_url=%2Flearn%2Fcredentials%2Fclaims");
  }
  const [query, runtime] = await Promise.all([
    searchParams,
    getCredentialsRuntime(),
  ]);
  const claims = await runtime.listClaims(learner.actor.userId);
  const editId = typeof query.edit === "string" ? query.edit : null;
  const editingClaim = editId
    ? (claims.find((claim) => claim.id === editId) ?? null)
    : null;

  const notice =
    query.created === "1"
      ? "Your self-reported credential was added."
      : query.updated === "1"
        ? "Your self-reported credential was updated."
        : query.removed === "1"
          ? "Your self-reported credential was removed."
          : undefined;
  const error =
    typeof query.error === "string"
      ? (errorMessages[query.error] ??
        "Unable to save the self-reported credential. Try again.")
      : undefined;

  return (
    <CredentialClaimsScreen
      claims={claims}
      editingClaim={editingClaim}
      error={error}
      notice={notice}
    />
  );
}
