import { cn } from "cn";
import type * as React from "react";
import { Badge as BadgePrimitive } from "@/components/ui/badge";

type BadgeProps = React.ComponentProps<typeof BadgePrimitive> & {
  tone?: "neutral" | "info" | "success" | "warning" | "critical";
};

const toneClasses = {
  neutral: "border-border bg-muted text-foreground",
  info: "border-transparent bg-soft-teal text-brand-teal",
  success: "border-transparent bg-success/10 text-success",
  warning: "border-transparent bg-amber/20 text-ink",
  critical: "border-transparent bg-coral/10 text-coral",
} as const;

function Badge({ className, tone, ...props }: BadgeProps) {
  return (
    <BadgePrimitive
      className={cn(
        "font-semibold",
        tone ? toneClasses[tone] : null,
        className,
      )}
      {...props}
    />
  );
}

export { Badge };
