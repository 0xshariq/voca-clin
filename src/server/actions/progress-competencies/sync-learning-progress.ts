"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getProgressCompetenciesRuntime } from "@/server/application/composition/progress-competencies";
import { ingestLearningEvidenceBatch } from "@/server/modules/progress-competencies";

export async function syncLearningProgressAction(): Promise<never> {
  const learner = await getCurrentLearner();
  if (!learner) {
    redirect("/sign-in?redirect_url=%2Flearn%2Fprogress");
  }
  const runtime = await getProgressCompetenciesRuntime();
  const result = await ingestLearningEvidenceBatch(
    { learnerUserId: learner.actor.userId, limit: 50 },
    runtime,
  );
  revalidatePath("/learn/progress");
  revalidatePath("/learn/goals");
  const query =
    result.status === "processed"
      ? `processed=${result.processed}&excluded=${result.excluded}&unresolved=${result.unresolved}&more=${result.hasMore ? 1 : 0}`
      : `sync=${result.status}`;
  redirect(`/learn/progress?${query}`);
}
