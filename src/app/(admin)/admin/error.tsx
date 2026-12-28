"use client";

import { Button } from "@/components/vocaclin/button";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-background px-6 py-10" role="alert">
      <div className="mx-auto max-w-xl rounded-xl border border-coral/40 bg-coral/10 p-6">
        <h1 className="font-heading text-2xl font-bold text-foreground">
          Platform Operations could not be loaded
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-foreground">
          The operation failed and no partial change is claimed. Try again; if
          the problem persists, report the reference below to an authorized
          Platform Owner or Auditor.
        </p>
        {error.digest ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Reference: {error.digest}
          </p>
        ) : null}
        <Button className="mt-4" onClick={reset} variant="outline">
          Try again
        </Button>
      </div>
    </div>
  );
}
