import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CredentialDetails } from "@/features/credentials/components/credential-details";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";

export const metadata: Metadata = {
  title: "Credential detail | VocaClin",
  description:
    "Read-only detail and status history for a VocaClin course-completion record.",
};

export const instant = false;

export default async function LearnerCredentialDetailPage({
  params,
}: PageProps<"/learn/credentials/[credentialId]">) {
  const { credentialId } = await params;
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect(
      `/sign-in?redirect_url=${encodeURIComponent(`/learn/credentials/${credentialId}`)}`,
    );
  }
  const runtime = await getCredentialsRuntime();
  const detail = await runtime.getLearnerCredentialHistory({
    learnerUserId: learner.actor.userId,
    credentialId,
  });
  if (!detail) notFound();

  return (
    <LearnerLearningShell activePath="/learn/credentials">
      <a
        className="inline-flex items-center gap-1 text-sm font-semibold text-brand-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href="/learn/credentials"
      >
        ← Back to Credentials
      </a>
      <h1 className="mt-4 mb-6 font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
        Credential detail and status history
      </h1>
      <CredentialDetails
        credential={{
          id: detail.credential.id,
          displayTitle: detail.credential.displayTitle,
          status: detail.credential.status,
          issuedAt: detail.credential.issuedAt,
          curriculumTitle: detail.credential.completionSource.curriculumTitle,
          curriculumVersion:
            detail.credential.completionSource.curriculumVersion,
        }}
        history={detail.history}
      />
    </LearnerLearningShell>
  );
}
