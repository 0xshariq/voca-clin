import { Menu } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppBrand } from "@/components/shell/app-brand";
import { ExperienceTools } from "@/components/shell/experience-tools";
import {
  type AdminNavigationItem,
  isAdminNavigationActive,
  visibleAdminNavigation,
} from "./admin-navigation";
import { QueueRefresh } from "./queue-refresh";
import { SessionActivityWarning } from "./session-activity-warning";

type AdminShellProps = Readonly<{
  activeLabel: string;
  activePath: string;
  capabilities: readonly string[];
  sessionStartedAtIso?: string | null;
  children: ReactNode;
}>;

function NavigationLinks({
  activeLabel,
  activePath,
  items,
}: Readonly<{
  activeLabel: string;
  activePath: string;
  items: readonly AdminNavigationItem[];
}>) {
  return (
    <nav
      aria-label="Platform Operations navigation"
      className="flex flex-col gap-1"
    >
      {items.map((item) => {
        const active = isAdminNavigationActive(activePath, item);
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "flex min-h-11 items-center rounded-lg bg-soft-teal px-3 text-sm font-semibold text-ink"
                : "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-inverse-muted transition-colors hover:bg-inverse-surface-raised hover:text-inverse-foreground"
            }
            href={item.href}
            key={item.href}
          >
            {item.label}
          </Link>
        );
      })}
      <span className="sr-only">Current page: {activeLabel}</span>
    </nav>
  );
}

export function AdminShell({
  activeLabel,
  activePath,
  capabilities,
  sessionStartedAtIso,
  children,
}: AdminShellProps) {
  const items = visibleAdminNavigation(capabilities);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {["/admin/approvals", "/admin/settings", "/admin/enquiries"].includes(
        activePath,
      ) && (
        <QueueRefresh
          interval={activePath === "/admin/enquiries" ? 60000 : 30000}
        />
      )}
      <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between border-b border-border bg-card px-4 lg:hidden">
        <AppBrand />
        <ExperienceTools />
        <details className="relative">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <Menu aria-hidden="true" />
            <span>Menu</span>
          </summary>
          <div className="absolute right-0 top-14 z-10 min-w-64 rounded-xl border border-border bg-card p-3 shadow-lg">
            <NavigationLinks
              activeLabel={activeLabel}
              activePath={activePath}
              items={items}
            />
          </div>
        </details>
      </header>
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-64 shrink-0 flex-col bg-admin-slate px-5 py-6 text-inverse-foreground lg:flex">
          <AppBrand tone="inverse" />
          <ExperienceTools />
          <p className="mb-8 mt-3 font-heading text-lg font-semibold">
            Platform Operations
          </p>
          <NavigationLinks
            activeLabel={activeLabel}
            activePath={activePath}
            items={items}
          />
          <p className="mt-auto rounded-xl bg-inverse-surface-raised p-4 text-sm leading-relaxed text-inverse-foreground">
            Staff access requires verified multi-factor authentication. Every
            operation is authorized server-side against the approved capability
            matrix.
          </p>
        </aside>
        <div className="min-w-0 flex-1">
          <div className="hidden min-h-16 items-center border-b border-border bg-card px-8 text-sm text-muted-foreground lg:flex">
            <span>Platform Operations</span>
            <span aria-hidden="true" className="px-3">
              /
            </span>
            <span className="font-semibold text-foreground">{activeLabel}</span>
          </div>
          <main
            className="min-w-0 px-4 py-7 sm:px-7 lg:px-12 lg:py-9"
            id="main-content"
          >
            <div className="mx-auto max-w-5xl">
              {sessionStartedAtIso ? (
                <SessionActivityWarning startedAtIso={sessionStartedAtIso} />
              ) : null}
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
