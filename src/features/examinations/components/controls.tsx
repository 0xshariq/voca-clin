"use client";
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { assessmentAction } from "@/server/actions/examinations/assessment";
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
export function useCommand() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(command: unknown, url: (id: string) => string) {
    setBusy(true);
    setError("");
    try {
      const result = await assessmentAction(command);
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
    busy,
    message: error ? (
      <p role="alert" className="text-destructive">
        {error}
      </p>
    ) : null,
  };
}
