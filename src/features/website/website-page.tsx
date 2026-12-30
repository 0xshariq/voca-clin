import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { PageHeading } from "@/components/vocaclin/page-heading";

export function WebsitePage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeading title={title} description={description} />
      <div className="grid gap-5">{children}</div>
    </div>
  );
}
export function InfoCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-base leading-relaxed text-muted-foreground">
        {children}
      </CardContent>
    </Card>
  );
}
export function WebsiteLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={buttonVariants({
        variant: "outline",
        className: "w-fit text-brand-teal hover:text-brand-teal-hover",
      })}
    >
      {children}
    </Link>
  );
}
