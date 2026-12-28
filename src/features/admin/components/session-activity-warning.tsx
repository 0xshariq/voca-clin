"use client";

import { useEffect, useMemo, useState } from "react";
import { evaluateSession } from "@/server/modules/identity-access/domain/session-policy";

const meaningfulEvents = [
  "pointerdown",
  "keydown",
  "submit",
  "change",
  "click",
] as const;

/**
 * Informational only. The backend remains authoritative for session validity
 * and expiration. This component watches genuine user-initiated browser events
 * locally; it never sends heartbeats, polling or background requests.
 */
export function SessionActivityWarning({
  startedAtIso,
  nowIso,
}: Readonly<{ startedAtIso: string; nowIso?: string }>) {
  const startedAt = useMemo(() => new Date(startedAtIso), [startedAtIso]);
  const [lastActivityAt, setLastActivityAt] = useState<Date>(startedAt);
  const [now, setNow] = useState<Date>(() =>
    nowIso ? new Date(nowIso) : new Date(),
  );

  useEffect(() => {
    const mark = () => {
      const current = new Date();
      setLastActivityAt((previous) =>
        current.getTime() > previous.getTime() ? current : previous,
      );
    };
    for (const eventName of meaningfulEvents) {
      window.addEventListener(eventName, mark, { passive: true });
    }
    const interval = window.setInterval(() => setNow(new Date()), 15_000);
    return () => {
      for (const eventName of meaningfulEvents) {
        window.removeEventListener(eventName, mark);
      }
      window.clearInterval(interval);
    };
  }, []);

  const evaluation = evaluateSession({
    subject: "staff",
    startedAt:
      Number.isNaN(startedAt.getTime()) || startedAt.getTime() > now.getTime()
        ? now
        : startedAt,
    lastMeaningfulActivityAt:
      lastActivityAt.getTime() > now.getTime() ? now : lastActivityAt,
    now,
  });

  if (evaluation.status === "active") return null;
  const minutes = Math.max(
    0,
    Math.ceil((evaluation.expiresAt.getTime() - now.getTime()) / 60_000),
  );
  return (
    <output
      aria-live="polite"
      className="mb-6 flex items-start gap-3 rounded-xl border border-amber/50 bg-amber/15 px-4 py-3 text-sm text-ink"
    >
      <p>
        {evaluation.status === "expired"
          ? "Your staff session has expired. Sign in again to continue; any unsaved change will be lost."
          : `Your staff session expires in about ${minutes} minute${minutes === 1 ? "" : "s"}. Save your work and continue with a user-initiated action to reset the inactivity timer.`}
      </p>
    </output>
  );
}
