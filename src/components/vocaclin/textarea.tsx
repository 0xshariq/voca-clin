import { cn } from "cn";
import type * as React from "react";
import { Textarea as TextareaPrimitive } from "@/components/ui/textarea";

function Textarea({
  className,
  ...props
}: React.ComponentProps<typeof TextareaPrimitive>) {
  return (
    <TextareaPrimitive
      className={cn(
        "min-h-24 rounded-xl border-input bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-brand-teal/30",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
