import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CredentialsOverviewScreen } from "@/features/credentials/components/credentials-overview-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";

export const metadata: Metadata = {
  title: "Credentials | VocaClin",
  description:
    "VocaClin course-completion records and self-reported external credentials.",
};

export const instant = false;

const errorMessages: Readonly<Record<string, string>> = {
  conflict: "The completion record changed. Reload and try again.",
  "not-found": "No completed course was found for that record.",
  invalid: "The completion request was invalid.",
};

export default async function LearnerCredentialsPage({
  searchParams,
}: PageProps<"/learn/credentials">) {
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect("/sign-in?redirect_url=%2Flearn%2Fcredentials");
  }
  const [query, runtime] = await Promise.all([
    searchParams,
    getCredentialsRuntime(),
  ]);
  const [credentials, eligibilities] = await Promise.all([
    runtime.listLearnerCredentials(learner.actor.userId),
    runtime.listEligibilities(learner.actor.userId),
  ]);

  const notice =
    query.recorded === "1"
      ? "Your course-completion record was created."
      : undefined;
  const error =
    typeof query.error === "string"
      ? (errorMessages[query.error] ??
        "Unable to record the completion. Try again.")
      : undefined;

  return (
    <CredentialsOverviewScreen
      credentials={credentials.map((credential) => ({
        id: credential.id,
        displayTitle: credential.displayTitle,
        status: credential.status,
        issuedAt: credential.issuedAt,
        curriculumTitle: credential.completionSource.curriculumTitle,
        curriculumVersion: credential.completionSource.curriculumVersion,
      }))}
      error={error}
      notice={notice}
      readyToRecord={eligibilities
        .filter((eligibility) => eligibility.reason === "eligible")
        .map((eligibility) => ({
          enrolmentId: eligibility.enrolmentId,
          curriculumTitle: eligibility.curriculumTitle,
          curriculumVersion: eligibility.curriculumVersion,
          completedAt: eligibility.completedAt,
        }))}
    />
  );
}
