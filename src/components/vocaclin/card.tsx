import { cn } from "cn";
import type * as React from "react";
import {
  CardAction as CardActionPrimitive,
  CardContent as CardContentPrimitive,
  CardDescription as CardDescriptionPrimitive,
  CardFooter as CardFooterPrimitive,
  CardHeader as CardHeaderPrimitive,
  Card as CardPrimitive,
  CardTitle as CardTitlePrimitive,
} from "@/components/ui/card";

function Card({
  className,
  ...props
}: React.ComponentProps<typeof CardPrimitive>) {
  return (
    <CardPrimitive
      className={cn(
        "rounded-2xl border border-border bg-card py-6 text-card-foreground shadow-none ring-0",
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({
  className,
  ...props
}: React.ComponentProps<typeof CardHeaderPrimitive>) {
  return <CardHeaderPrimitive className={cn("px-6", className)} {...props} />;
}

function CardTitle({
  className,
  ...props
}: React.ComponentProps<typeof CardTitlePrimitive>) {
  return (
    <CardTitlePrimitive
      className={cn("text-lg font-semibold", className)}
      {...props}
    />
  );
}

function CardDescription({
  className,
  ...props
}: React.ComponentProps<typeof CardDescriptionPrimitive>) {
  return (
    <CardDescriptionPrimitive
      className={cn("leading-relaxed", className)}
      {...props}
    />
  );
}

function CardAction({
  className,
  ...props
}: React.ComponentProps<typeof CardActionPrimitive>) {
  return <CardActionPrimitive className={className} {...props} />;
}

function CardContent({
  className,
  ...props
}: React.ComponentProps<typeof CardContentPrimitive>) {
  return <CardContentPrimitive className={cn("px-6", className)} {...props} />;
}

function CardFooter({
  className,
  ...props
}: React.ComponentProps<typeof CardFooterPrimitive>) {
  return (
    <CardFooterPrimitive className={cn("px-6 py-4", className)} {...props} />
  );
}

export {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
};
