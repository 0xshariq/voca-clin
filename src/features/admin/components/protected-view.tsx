"use client";
import { useState } from "react";
import { Button } from "@/components/vocaclin/button";
import { viewProtectedRecord } from "@/server/actions/admin/governance-actions";

export function ProtectedView({
  grantId,
  emergency = false,
}: {
  grantId: string;
  emergency?: boolean;
}) {
  const [record, setRecord] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <Button
        disabled={busy}
        type="button"
        onClick={async () => {
          if (record) {
            setRecord(null);
            return;
          }
          setBusy(true);
          try {
            setRecord(
              (await viewProtectedRecord(grantId, emergency)) ??
                "Access unavailable.",
            );
          } catch {
            setRecord("Access unavailable.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {record ? "Close record" : "View authorized record"}
      </Button>
      {record && (
        <pre className="whitespace-pre-wrap break-words">{record}</pre>
      )}
    </div>
  );
}
