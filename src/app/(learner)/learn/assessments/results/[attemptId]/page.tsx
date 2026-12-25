import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { AssessmentResultScreen } from "@/features/evaluation/components/assessment-result-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { assessmentQueries } from "@/server/application/workflows/assessment-queries";
import { ExamError } from "@/server/modules/examinations";

export const metadata: Metadata = {
  title: "Assessment result | VocaClin",
  description: "Review the status of your submitted assessment and evaluation.",
};

export const instant = false;

export default async function AssessmentResultPage({
  params,
}: PageProps<"/learn/assessments/results/[attemptId]">) {
  await connection();
  const { attemptId } = await params;
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect(
      `/sign-in?redirect_url=${encodeURIComponent(`/learn/assessments/results/${attemptId}`)}`,
    );
  }

  try {
    const queries = await assessmentQueries(learner.actor.userId);
    const data = await queries.result(attemptId);
    return <AssessmentResultScreen data={data} />;
  } catch (error) {
    if (error instanceof ExamError) notFound();
    throw error;
  }
}
