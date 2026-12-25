import { cn } from "cn";
import type * as React from "react";
import {
  Button as ButtonPrimitive,
  buttonVariants as primitiveButtonVariants,
} from "@/components/ui/button";

type ButtonProps = React.ComponentProps<typeof ButtonPrimitive> & {
  tone?: "brand" | "dark" | "highlight";
};
type ButtonVariantProps = Parameters<typeof primitiveButtonVariants>[0];

function buttonVariants({
  className,
  size = "default",
  ...variants
}: ButtonVariantProps = {}) {
  const sizeClass = size?.startsWith("icon")
    ? "size-11 sm:size-9"
    : "min-h-11 sm:min-h-9";

  return cn(
    primitiveButtonVariants({ ...variants, size }),
    "rounded-lg px-4 font-semibold focus-visible:ring-2 focus-visible:ring-brand-teal/40",
    sizeClass,
    className,
  );
}

function Button({
  className,
  size = "default",
  tone = "brand",
  variant = "default",
  ...props
}: ButtonProps) {
  const toneClass =
    tone === "dark"
      ? "bg-ink text-inverse-foreground hover:bg-inverse-surface-raised"
      : tone === "highlight"
        ? "bg-amber text-ink hover:bg-amber-hover"
        : variant === "default"
          ? "hover:bg-brand-teal-hover"
          : undefined;

  return (
    <ButtonPrimitive
      className={cn(buttonVariants({ size, variant, className }), toneClass)}
      size={size}
      variant={variant}
      {...props}
    />
  );
}

export { Button, buttonVariants };
