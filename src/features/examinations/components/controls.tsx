"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function PickValue<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid gap-1 text-sm">
      <span>{label}</span>
      <Select
        value={value}
        onValueChange={(v) => {
          if (v) onChange(v as T);
        }}
      >
        <SelectTrigger aria-label={label} className="max-w-full">
          <SelectValue>{value.replaceAll("_", " ")}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((v) => (
            <SelectItem key={v} value={v}>
              {v.replaceAll("_", " ")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
export function Toggle({
  label,
  value,
  set,
}: {
  label: string;
  value: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <Label className="flex items-center gap-3 py-2 text-sm">
      <Checkbox checked={value} onCheckedChange={set} />
      {label}
    </Label>
  );
}
const subscribe = () => () => {};
export function useEditorReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * Shown instead of editor controls until React has hydrated the client
 * component, so server-rendered markup never presents inputs or buttons that
 * silently drop user and automation input.
 */
export function EditorPending({ label }: { label: string }) {
  return (
    <div className="grid gap-3 rounded-2xl border border-border bg-card p-5 md:p-6">
      <output className="text-sm font-medium text-foreground">{label}</output>
      <div aria-hidden="true" className="grid gap-2">
        <div className="h-9 w-full max-w-md rounded-lg bg-muted motion-safe:animate-pulse" />
        <div className="h-9 w-full max-w-sm rounded-lg bg-muted motion-safe:animate-pulse" />
      </div>
    </div>
  );
}
export function useCommand(endpoint = "/learn/assessments/commands") {
  const ready = useEditorReady();
  const key = useRef<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(command: unknown, url: (id: string) => string) {
    setBusy(true);
    setError("");
    try {
      key.current ??= crypto.randomUUID();
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key.current,
        },
        body: JSON.stringify(command),
      });
      const result = await response.json();
      if ("id" in result && result.id) {
        window.location.assign(url(result.id));
        return;
      }
      setError(
        ("error" in result && result.error) || "Unable to save changes.",
      );
    } catch {
      setError("Connection lost. Check your connection and retry.");
    }
    setBusy(false);
  }
  return {
    send,
    busy: !ready || busy,
    message: error ? (
      <p role="alert" className="text-destructive">
        {error}
      </p>
    ) : null,
  };
}
