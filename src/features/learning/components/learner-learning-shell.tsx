import {
  Award,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  House,
  LifeBuoy,
  LockKeyhole,
  Menu,
  Milestone,
  Settings2,
  Target,
} from "lucide-react";
import type { ReactNode } from "react";
import { AppBrand } from "@/components/shell/app-brand";
import { ExperienceTools } from "@/components/shell/experience-tools";
import { Card, CardContent } from "@/components/vocaclin/card";

const links = [
  { href: "/learn", label: "Dashboard", icon: House },
  { href: "/learn/search", label: "Explore learning", icon: BookOpen },
  { href: "/learn/courses", label: "Courses", icon: BookOpen },
  { href: "/learn/practice", label: "Practice", icon: ClipboardList },
  { href: "/learn/assessments", label: "Assessments", icon: ClipboardList },
  { href: "/learn/question-banks", label: "Question banks", icon: BookOpen },
  { href: "/learn/goals", label: "Goals", icon: Target },
  { href: "/learn/learning-path", label: "Learning path", icon: Milestone },
  {
    href: "/learn/progress",
    label: "Progress",
    icon: ChartNoAxesColumnIncreasing,
  },
  { href: "/learn/credentials", label: "Credentials", icon: Award },
  { href: "/learn/support", label: "Support", icon: LifeBuoy },
  { href: "/learn/settings", label: "Profile & Settings", icon: Settings2 },
] as const;

function isActiveNavigation(activePath: string, href: string): boolean {
  if (href === "/learn") return activePath === "/learn";
  return activePath === href || activePath.startsWith(`${href}/`);
}

export function LearnerLearningShell({
  activePath,
  children,
}: Readonly<{ activePath: string; children: ReactNode }>) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
        href="#main-content"
      >
        Skip to content
      </a>
      <header className="flex min-h-16 items-center justify-between border-b border-border bg-card px-5 lg:hidden">
        <AppBrand />
        <ExperienceTools />
        <details className="relative">
          <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full bg-soft-teal text-brand-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <Menu aria-hidden="true" />
            <span className="sr-only">Open learner navigation</span>
          </summary>
          <nav
            aria-label="Learner navigation"
            className="absolute right-0 top-12 z-10 flex min-w-56 flex-col gap-1 rounded-xl border border-border bg-card p-2 shadow-lg"
          >
            {links.map(({ href, label }) => {
              const active = isActiveNavigation(activePath, href);
              return (
                <a
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${
                    active
                      ? "bg-soft-teal text-brand-teal"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                  href={href}
                  key={href}
                >
                  {label}
                </a>
              );
            })}
          </nav>
        </details>
      </header>

      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="sticky top-0 hidden h-screen overflow-auto w-64 shrink-0 flex-col border-r border-border bg-card px-5 py-5 lg:flex">
          <AppBrand />
          <ExperienceTools />
          <nav
            aria-label="Learner navigation"
            className="mt-10 flex flex-col gap-2"
          >
            {links.map(({ href, label, icon: Icon }) => {
              const active = isActiveNavigation(activePath, href);
              return (
                <a
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${
                    active
                      ? "bg-soft-teal text-brand-teal"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                  href={href}
                  key={href}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {label}
                </a>
              );
            })}
          </nav>
          <Card className="mt-auto border-0 bg-soft-teal text-ink shadow-none">
            <CardContent className="flex gap-3 pt-4 text-sm">
              <LockKeyhole
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-brand-teal"
              />
              <p>
                Learning access is private to your account. AI processing and
                media playback are not enabled.
              </p>
            </CardContent>
          </Card>
        </aside>
        <main
          className="min-w-0 flex-1 px-4 py-7 sm:px-7 lg:px-12 lg:py-9"
          id="main-content"
        >
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
