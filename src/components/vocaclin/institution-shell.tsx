import { Menu } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppBrand } from "@/components/shell/app-brand";
import { ExperienceTools } from "@/components/shell/experience-tools";

type InstitutionNavigationItem = Readonly<{
  href: string;
  label: string;
  active?: boolean;
}>;

type InstitutionShellProps = Readonly<{
  children: ReactNode;
  navigation: readonly InstitutionNavigationItem[];
  activeLabel: string;
}>;

function NavigationLinks({
  activeLabel,
  navigation,
}: Pick<InstitutionShellProps, "activeLabel" | "navigation">) {
  return (
    <nav aria-label="Institution navigation" className="flex flex-col gap-2">
      {navigation.map((item) => (
        <Link
          aria-current={item.active ? "page" : undefined}
          className={
            item.active
              ? "institution-navigation-link-active flex min-h-11 items-center rounded-lg bg-soft-teal px-3 text-sm font-semibold text-ink"
              : "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-inverse-muted transition-colors hover:bg-inverse-surface-raised hover:text-inverse-foreground"
          }
          href={item.href}
          key={item.href}
        >
          {item.label}
        </Link>
      ))}
      <Link
        className="mt-2 flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-inverse-muted transition-colors hover:bg-inverse-surface-raised hover:text-inverse-foreground"
        href="/"
      >
        Personal home
      </Link>
      <span className="sr-only">Current page: {activeLabel}</span>
    </nav>
  );
}

export function InstitutionShell({
  activeLabel,
  children,
  navigation,
}: InstitutionShellProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between border-b border-border bg-card px-4 lg:hidden">
        <AppBrand />
        <ExperienceTools />
        <details className="relative">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <Menu aria-hidden="true" />
            <span>Menu</span>
          </summary>
          <div className="absolute right-0 top-14 z-10 min-w-60 rounded-xl border border-border bg-card p-3 shadow-lg">
            <NavigationLinks
              activeLabel={activeLabel}
              navigation={navigation}
            />
          </div>
        </details>
      </header>
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="institution-workspace-sidebar hidden w-64 shrink-0 flex-col bg-ink px-5 py-6 text-inverse-foreground lg:flex">
          <AppBrand tone="inverse" />
          <ExperienceTools />
          <p className="mb-8 mt-3 font-heading text-lg font-semibold">
            Institution
          </p>
          <NavigationLinks activeLabel={activeLabel} navigation={navigation} />
          <p className="mt-auto rounded-xl bg-inverse-surface-raised p-4 text-sm leading-relaxed text-inverse-foreground">
            Organization access is limited to your authorized membership.
          </p>
        </aside>
        <div className="min-w-0 flex-1">
          <div className="hidden min-h-16 items-center border-b border-border bg-card px-8 text-sm text-muted-foreground lg:flex">
            <Link className="hover:text-brand-teal" href="/institution">
              Institution
            </Link>
            <span aria-hidden="true" className="px-3">
              /
            </span>
            <span className="font-semibold text-foreground">{activeLabel}</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
