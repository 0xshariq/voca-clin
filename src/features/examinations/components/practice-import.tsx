"use client";
import { Button } from "@/components/ui/button";
import { useCommand } from "./controls";

export function PracticeImport() {
  const { send, busy, message } = useCommand("/admin/examinations/commands");
  return (
    <div className="grid gap-3">
      <p>
        Stage one practice set for academic review. Each set creates a private
        authoring bank and an unpublished examination.
      </p>
      <div className="flex flex-wrap gap-2">
        {[
          "Everyday language",
          "Workplace English",
          "Healthcare conversations",
          "Healthcare workplace communication",
        ].map((title, index) => (
          <Button
            key={title}
            disabled={busy}
            variant="outline"
            onClick={() =>
              send(
                { op: "practice", index },
                (id) => `/admin/examinations/${id}`,
              )
            }
          >
            {title}
          </Button>
        ))}
      </div>
      {message}
    </div>
  );
}
