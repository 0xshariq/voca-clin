import {
  BookOpen,
  ChevronRight,
  CircleUserRound,
  ClipboardList,
  House,
  LockKeyhole,
  Menu,
  Settings2,
  Target,
} from "lucide-react";
import { LegalLinks } from "@/components/public/legal-links";
import { AppBrand } from "@/components/shell/app-brand";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Button } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { Input } from "@/components/vocaclin/input";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { updateLearnerProfileAction } from "@/server/actions/learner-profile-goals/update-profile";
import type { LearnerProfile } from "@/server/modules/learner-profile-goals";
import {
  stages,
  startingLevels,
} from "@/shared/schemas/learner-profile-goals/profile-update";

type ProfileSettingsScreenProps = Readonly<{
  profile: LearnerProfile;
  email: string | null;
  saved: boolean;
  invalid: boolean;
}>;

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase() ?? "")
    .join("") || "VC";

export function ProfileSettingsScreen({
  profile,
  email,
  saved,
  invalid,
}: ProfileSettingsScreenProps) {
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
        <details className="relative">
          <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full bg-soft-teal text-brand-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <Menu aria-hidden="true" />
            <span className="sr-only">Open learner navigation</span>
          </summary>
          <nav
            aria-label="Learner navigation"
            className="absolute right-0 top-12 z-10 flex min-w-56 flex-col gap-1 rounded-xl border border-border bg-card p-2 shadow-lg"
          >
            <a
              className="rounded-lg bg-soft-teal px-3 py-2 font-medium text-brand-teal"
              href="#profile"
            >
              Profile &amp; Settings
            </a>
            <a
              className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted"
              href="/learn/courses"
            >
              Courses
            </a>
            <a
              className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted"
              href="/learn/practice"
            >
              Practice
            </a>
            <span
              className="px-3 py-2 text-muted-foreground"
              aria-disabled="true"
            >
              Learning goals are not available yet
            </span>
          </nav>
        </details>
      </header>

      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-card px-5 py-5 lg:flex">
          <AppBrand />
          <nav
            aria-label="Learner navigation"
            className="mt-10 flex flex-col gap-2"
          >
            <a
              aria-current="page"
              className="flex min-h-10 items-center gap-3 rounded-lg bg-soft-teal px-3 text-sm font-semibold text-brand-teal"
              href="#profile"
            >
              <Settings2 aria-hidden="true" />
              Profile &amp; Settings
            </a>
            <a
              className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted"
              href="/learn/courses"
            >
              <BookOpen aria-hidden="true" />
              Courses
            </a>
            <a
              className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted"
              href="/learn/practice"
            >
              <ClipboardList aria-hidden="true" />
              Practice
            </a>
            <span
              aria-disabled="true"
              className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground"
            >
              <Target aria-hidden="true" />
              Learning goals
              <span className="sr-only">Not available yet</span>
            </span>
          </nav>

          <Card className="mt-auto border-0 bg-soft-teal text-ink shadow-none">
            <CardContent className="flex gap-3 pt-4 text-sm">
              <LockKeyhole
                className="mt-0.5 size-4 shrink-0 text-brand-teal"
                aria-hidden="true"
              />
              <p>
                Your profile is private. No optional sharing or AI processing is
                enabled.
              </p>
            </CardContent>
          </Card>
        </aside>

        <main
          id="main-content"
          className="min-w-0 flex-1 px-4 py-7 sm:px-7 lg:px-12 lg:py-9"
        >
          <div className="mx-auto max-w-4xl">
            <div className="mb-7 flex items-center gap-2 text-sm text-muted-foreground">
              <a className="hover:text-brand-teal" href="/">
                VocaClin
              </a>
              <ChevronRight className="size-4" aria-hidden="true" />
              <span>Learner</span>
              <ChevronRight className="size-4" aria-hidden="true" />
              <span className="font-semibold text-foreground">
                Profile &amp; Settings
              </span>
            </div>

            <PageHeading
              className="mb-7"
              eyebrow="Learner account"
              title="Profile & Settings"
              action={
                <div className="flex items-center gap-3">
                  <span
                    className="grid size-11 place-items-center rounded-full bg-soft-teal text-sm font-bold text-brand-teal"
                    aria-hidden="true"
                  >
                    {initialsFor(profile.displayName)}
                  </span>
                  <div className="max-w-44">
                    <p className="truncate text-sm font-semibold">
                      {profile.displayName || "Your profile"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Private learner account
                    </p>
                  </div>
                </div>
              }
            />

            <nav
              aria-label="Profile settings sections"
              className="mb-6 flex flex-wrap gap-6 border-b border-border"
            >
              <a
                className="border-b-2 border-brand-teal px-1 pb-3 text-sm font-semibold text-brand-teal"
                href="#profile"
                aria-current="page"
              >
                Profile
              </a>
              <a
                className="px-1 pb-3 text-sm font-medium text-muted-foreground hover:text-brand-teal"
                href="#preferences"
              >
                Preferences
              </a>
              <a
                className="px-1 pb-3 text-sm font-medium text-muted-foreground hover:text-brand-teal"
                href="#privacy"
              >
                Privacy
              </a>
            </nav>

            {saved ? (
              <output className="mb-5 block rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm text-ink">
                Your profile changes have been saved.
              </output>
            ) : null}
            {invalid ? (
              <p
                className="mb-5 rounded-lg border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-ink"
                role="alert"
              >
                Enter a name of 1 to 100 characters, then try again.
              </p>
            ) : null}

            <section
              id="profile"
              aria-labelledby="profile-heading"
              className="scroll-mt-8"
            >
              <Card className="rounded-2xl border border-border shadow-none">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-soft-teal text-brand-teal">
                      <CircleUserRound aria-hidden="true" />
                    </span>
                    <div>
                      <CardTitle
                        id="profile-heading"
                        className="font-heading text-xl font-bold"
                      >
                        Personal profile
                      </CardTitle>
                      <CardDescription>
                        Choose optional learning preferences and a time zone for
                        deadlines.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <form
                    action={updateLearnerProfileAction}
                    className="flex flex-col gap-6"
                  >
                    <FieldGroup className="grid gap-5 md:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="displayName">Full name</FieldLabel>
                        <Input
                          id="displayName"
                          name="displayName"
                          autoComplete="name"
                          defaultValue={profile.displayName}
                          maxLength={100}
                          required
                        />
                      </Field>
                      <Field data-disabled>
                        <FieldLabel htmlFor="email">Email</FieldLabel>
                        <Input
                          id="email"
                          type="email"
                          value={email ?? ""}
                          placeholder={email ? undefined : "No email linked"}
                          disabled
                          readOnly
                        />
                        <FieldDescription>
                          Managed by your sign-in provider.
                        </FieldDescription>
                      </Field>
                      {(
                        [
                          ["profession", "Profession"],
                          ["specialty", "Specialty"],
                          ["destination", "Destination interest"],
                          ["timeZone", "Time zone (blank uses your browser)"],
                        ] as const
                      ).map(([name, label]) => (
                        <Field key={name}>
                          <FieldLabel htmlFor={name}>{label}</FieldLabel>
                          <Input
                            id={name}
                            name={name}
                            maxLength={100}
                            defaultValue={profile.personalization?.[name]}
                            placeholder={
                              name === "timeZone" ? "Asia/Kolkata" : "Optional"
                            }
                          />
                        </Field>
                      ))}
                      {(
                        [
                          ["stage", "Education or professional stage", stages],
                          [
                            "startingLevel",
                            "Self-reported starting level",
                            startingLevels,
                          ],
                        ] as const
                      ).map(([name, label, options]) => (
                        <Field key={name}>
                          <FieldLabel htmlFor={name}>{label}</FieldLabel>
                          <select
                            className="h-10 rounded-md border bg-background px-3"
                            id={name}
                            name={name}
                            defaultValue={profile.personalization?.[name] ?? ""}
                          >
                            <option value="">Optional</option>
                            {options.map((option) => (
                              <option key={option}>{option}</option>
                            ))}
                          </select>
                        </Field>
                      ))}
                    </FieldGroup>
                    <div className="flex justify-end">
                      <Button type="submit" className="min-h-10 px-5">
                        Save changes
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </section>

            <section
              id="preferences"
              aria-labelledby="preferences-heading"
              className="mt-6 scroll-mt-8"
            >
              <Card className="rounded-2xl border border-border shadow-none">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-soft-teal text-brand-teal">
                      <BookOpen aria-hidden="true" />
                    </span>
                    <div>
                      <CardTitle
                        id="preferences-heading"
                        className="font-heading text-xl font-bold"
                      >
                        Preferences
                      </CardTitle>
                      <CardDescription>
                        These settings stay private to your account.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-sm font-semibold">
                        Interface language
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        The current interface is available in English.
                      </p>
                    </div>
                    <span className="inline-flex w-fit rounded-full bg-muted px-3 py-1 text-sm font-medium">
                      English
                    </span>
                  </div>
                  <div className="border-t border-border pt-4">
                    <h3 className="text-sm font-semibold">Notifications</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Reminders are not available until a delivery channel and
                      purpose are approved.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </section>

            <section
              id="privacy"
              aria-labelledby="privacy-heading"
              className="mt-6 scroll-mt-8"
            >
              <Card className="rounded-2xl border border-border shadow-none">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-soft-teal text-brand-teal">
                      <LockKeyhole aria-hidden="true" />
                    </span>
                    <div>
                      <CardTitle
                        id="privacy-heading"
                        className="font-heading text-xl font-bold"
                      >
                        Privacy
                      </CardTitle>
                      <CardDescription>
                        Your learning profile remains private by default.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <p className="text-sm leading-6 text-muted-foreground">
                    Optional sharing, AI feedback, and email reminders are not
                    active. No consent choices are shown until there is an
                    approved, available purpose to explain.
                  </p>
                  <a
                    className="font-semibold text-primary underline"
                    href="/learn/settings/access"
                  >
                    Pilot access and grant history
                  </a>
                  <a
                    className="font-semibold text-primary underline"
                    href="/learn/settings/privacy"
                  >
                    Personal data requests and account closure
                  </a>
                  <div className="flex items-start gap-3 rounded-xl bg-muted p-4">
                    <Target
                      className="mt-0.5 size-4 shrink-0 text-brand-teal"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="text-sm font-semibold">
                        Learning goals are not available yet
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Goal setup will open when the launch profession,
                        destination, proficiency, and exam catalogs are approved
                        and published.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </section>

            <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
              <span>VocaClin · Learner account</span>
              <LegalLinks />
              <a
                className="inline-flex items-center gap-1 hover:text-brand-teal"
                href="/"
              >
                <House className="size-3.5" aria-hidden="true" />
                Home
              </a>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
