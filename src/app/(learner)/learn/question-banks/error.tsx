"use client";
import { Button } from "@/components/vocaclin/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid gap-4 p-8">
      <p role="alert">
        Unable to load your saved work. Check your connection and sign-in.
      </p>
      <Button onClick={reset}>Retry</Button>
    </main>
  );
}
