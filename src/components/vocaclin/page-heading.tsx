import { cn } from "cn";
import type { ReactNode } from "react";

type PageHeadingProps = Readonly<{
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}>;

export function PageHeading({
  title,
  eyebrow,
  description,
  action,
  className,
}: PageHeadingProps) {
  return (
    <header
      className={cn(
        "mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="grid min-w-0 gap-2">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-teal">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-balance font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-pretty leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
