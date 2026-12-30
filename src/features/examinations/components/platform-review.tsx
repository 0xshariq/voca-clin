"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { inspectExamVersion } from "@/server/actions/admin/examination-review";
export function PlatformReview({
  id,
  version,
}: {
  id: string;
  version: string;
}) {
  const [result, setResult] =
    useState<Awaited<ReturnType<typeof inspectExamVersion>>>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  async function inspect() {
    setBusy(true);
    setError(false);
    try {
      const data = await inspectExamVersion(id, version);
      setResult(data);
      setError(!data);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-3">
      <Button
        type="button"
        className="justify-self-start"
        variant="outline"
        disabled={busy}
        onClick={() => (result ? setResult(null) : inspect())}
      >
        {result ? "Hide questions" : "Inspect assigned questions and keys"}
      </Button>
      {error && (
        <p role="alert">
          Review access unavailable. Check your assignment and qualifications.
        </p>
      )}
      {result && (
        <ol className="grid gap-3">
          {result.map((q) => (
            <li key={q.id} className="rounded-lg border p-3 break-words">
              <p className="font-semibold">{q.prompt}</p>
              <pre className="whitespace-pre-wrap text-sm">
                {JSON.stringify(q.fields, null, 2)}
              </pre>
              <p className="mt-2 font-semibold">Answer key</p>
              <pre className="whitespace-pre-wrap text-sm">
                {q.key ? JSON.stringify(q.key, null, 2) : "No key supplied"}
              </pre>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
