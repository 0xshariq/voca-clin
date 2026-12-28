import type { ReactNode } from "react";
import { Badge } from "@/components/vocaclin/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";

export function AdminSection({
  title,
  description,
  action,
  children,
  className,
}: Readonly<{
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}>) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="grid gap-1">
          <CardTitle className="font-heading text-lg text-foreground">
            {title}
          </CardTitle>
          {description ? (
            <CardDescription className="text-sm leading-relaxed">
              {description}
            </CardDescription>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </CardHeader>
      <CardContent className="text-sm leading-relaxed text-foreground">
        {children}
      </CardContent>
    </Card>
  );
}

export function AdminStat({
  label,
  value,
  hint,
}: Readonly<{ label: string; value: string | number; hint?: string }>) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-heading text-2xl font-bold text-foreground">
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function AdminEmpty({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <p className="rounded-xl border border-dashed border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function AdminNotice({
  tone = "info",
  children,
}: Readonly<{
  tone?: "info" | "success" | "warning" | "critical";
  children: ReactNode;
}>) {
  const classes =
    tone === "success"
      ? "border-success/40 bg-success/10 text-foreground"
      : tone === "warning"
        ? "border-amber/50 bg-amber/15 text-foreground"
        : tone === "critical"
          ? "border-coral/40 bg-coral/10 text-foreground"
          : "border-border bg-soft-teal text-foreground";
  return (
    <div
      className={`mb-6 rounded-xl border px-4 py-3 text-sm ${classes}`}
      role={tone === "critical" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}

export function AdminBadge({
  children,
  tone = "neutral",
}: Readonly<{
  children: ReactNode;
  tone?: "neutral" | "info" | "success" | "warning" | "critical";
}>) {
  return <Badge tone={tone}>{children}</Badge>;
}

export function AdminKeyValues({
  entries,
}: Readonly<{ entries: readonly (readonly [string, ReactNode])[] }>) {
  return (
    <dl className="grid gap-3">
      {entries.map(([label, value]) => (
        <div
          className="flex flex-col gap-1 border-b border-border pb-3 last:border-b-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
          key={label}
        >
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="text-sm font-medium text-foreground sm:text-right">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function formatDateTime(
  value: Date | string | null | undefined,
): string {
  if (!value) return "Not recorded";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return `${new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date)} UTC`;
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "Not recorded";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

export function labelize(value: string): string {
  return value
    .split(/[_-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function statusTone(
  status: string,
): "neutral" | "info" | "success" | "warning" | "critical" {
  if (
    [
      "active",
      "approved",
      "executed",
      "resolved",
      "completed",
      "met",
      "done",
      "succeeded",
      "upheld",
    ].includes(status)
  ) {
    return "success";
  }
  if (
    [
      "suspended",
      "warning",
      "pending",
      "submitted",
      "open",
      "received",
      "in_review",
      "investigating",
      "monitoring",
      "mitigating",
      "corrective-action-recorded",
      "readiness-review",
      "rolled-back",
    ].includes(status)
  ) {
    return "warning";
  }
  if (
    [
      "revoked",
      "rejected",
      "expired",
      "failed",
      "critical",
      "dismissed",
      "overturned",
      "withdrawn",
    ].includes(status)
  ) {
    return "critical";
  }
  if (
    [
      "info",
      "decision-recorded",
      "appeal-open",
      "triaged",
      "in_progress",
      "ready",
      "released",
    ].includes(status)
  ) {
    return "info";
  }
  return "neutral";
}
