import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
  return (
    <main className="p-8" aria-busy="true">
      Loading…
      <Skeleton className="mt-4 h-48 w-full" />
    </main>
  );
}
