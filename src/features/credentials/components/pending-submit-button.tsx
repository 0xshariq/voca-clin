"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/vocaclin/button";

type PendingSubmitButtonProps = ComponentProps<typeof Button> &
  Readonly<{ pendingLabel: string }>;

export function PendingSubmitButton({
  children,
  disabled,
  pendingLabel,
  ...props
}: PendingSubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button
      {...props}
      aria-busy={pending}
      disabled={pending || disabled}
      type="submit"
    >
      {pending ? pendingLabel : children}
    </Button>
  );
}
