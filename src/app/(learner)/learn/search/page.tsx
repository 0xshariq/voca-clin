import { redirect } from "next/navigation";
import { SearchResults } from "@/features/discovery/search-results";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import { getCurrentLearner } from "@/server/application/auth/current-learner";

export const instant = false;

export default async function LearnerSearch({
  searchParams,
}: PageProps<"/learn/search">) {
  if (!(await getCurrentLearner())) redirect("/sign-in");
  return (
    <LearnerLearningShell activePath="/learn/search">
      <SearchResults path="/learn/search" searchParams={searchParams} />
    </LearnerLearningShell>
  );
}
