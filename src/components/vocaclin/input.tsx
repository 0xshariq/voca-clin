import { cn } from "cn";
import type * as React from "react";
import { Input as InputPrimitive } from "@/components/ui/input";

function Input({
  className,
  ...props
}: React.ComponentProps<typeof InputPrimitive>) {
  return (
    <InputPrimitive
      className={cn(
        "h-11 rounded-xl border-input bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-brand-teal/30 sm:h-9",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
