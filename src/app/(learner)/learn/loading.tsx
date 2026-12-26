import { Skeleton } from "@/components/ui/skeleton";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";

export default function LearnerDashboardLoading() {
  return (
    <LearnerLearningShell activePath="/learn">
      <div aria-busy="true" className="grid gap-5">
        <span className="sr-only">Loading dashboard</span>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-56 w-full rounded-2xl" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid gap-5">
            <Skeleton className="h-44 w-full rounded-2xl" />
            <Skeleton className="h-56 w-full rounded-2xl" />
          </div>
          <div className="grid content-start gap-5">
            <Skeleton className="h-56 w-full rounded-2xl" />
            <Skeleton className="h-48 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </LearnerLearningShell>
  );
}
