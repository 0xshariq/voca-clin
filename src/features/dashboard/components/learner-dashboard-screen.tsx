import {
  Award,
  BookOpen,
  CircleCheck,
  ClipboardList,
  Headphones,
  Mic,
  PenLine,
  Video,
} from "lucide-react";
import { Badge } from "@/components/vocaclin/badge";
import { buttonVariants } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import {
  ASSIGNMENT_TIME_ZONE_LABEL,
  formatKolkataDate,
} from "@/server/modules/organizations/domain/assignment/deadline-zone";
import type { ActivityType } from "@/shared/contracts/learning/activity-content";

type DashboardGoal = Readonly<{ id: string; title: string }>;

type DashboardEnrolment = Readonly<{
  id: string;
  curriculumId: string;
  curriculumVersion: number;
  curriculumName: string;
}>;

type DashboardRecentActivity = Readonly<{
  attemptId: string;
  activityId: string;
  activityVersion: number;
  publishedVersionId: string;
  activityType: ActivityType;
  completedAt: Date;
  title: string;
}>;

type DashboardSummary = Readonly<{
  totalCompletedActivities: number;
  readingParticipationCount: number;
  days: readonly Readonly<{ date: string; count: number }>[];
  recent: readonly DashboardRecentActivity[];
}>;

type DashboardCredentials = Readonly<{
  activeRecordCount: number;
  readyToRecordCount: number;
}>;

type DashboardInstitutionalAssignment = Readonly<{
  enrolmentId: string;
  curriculumId: string;
  curriculumVersion: number;
  curriculumTitle: string | null;
  organizationName: string;
  assignmentTitle: string;
  dueAt: Date | null;
  pastDue: boolean;
}>;

const activityIcons: Readonly<Record<ActivityType, typeof BookOpen>> = {
  reading: BookOpen,
  listening: Headphones,
  video: Video,
  single_choice: CircleCheck,
  multiple_choice: CircleCheck,
  true_false: CircleCheck,
  fill_in_the_blank: PenLine,
  matching: CircleCheck,
  ordering: CircleCheck,
  short_answer: PenLine,
  extended_response: PenLine,
  speaking_practice: Mic,
};

const exploreLinks = [
  {
    href: "/learn/courses",
    label: "Explore courses",
    description: "Browse the published catalogue.",
    icon: BookOpen,
  },
  {
    href: "/learn/practice",
    label: "Explore practice",
    description: "Find healthcare communication scenarios.",
    icon: ClipboardList,
  },
  {
    href: "/learn/assessments",
    label: "Check assessment status",
    description: "Review instructions and submissions.",
    icon: CircleCheck,
  },
  {
    href: "/learn/results",
    label: "View my results",
    description: "Your released results and assessment history.",
    icon: Award,
  },
] as const;

const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  timeZone: "UTC",
});
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function weekdayLabel(dateKey: string): string {
  return weekdayFormatter.format(new Date(`${dateKey}T00:00:00.000Z`));
}

export function LearnerDashboardScreen({
  firstName,
  goals,
  summary,
  credentials,
  activeEnrolments,
  institutionalAssignments = [],
  hasPersonalLearningAccess,
}: Readonly<{
  firstName: string | null;
  goals: readonly DashboardGoal[];
  summary: DashboardSummary;
  credentials: DashboardCredentials;
  activeEnrolments: readonly DashboardEnrolment[];
  institutionalAssignments?: readonly DashboardInstitutionalAssignment[];
  hasPersonalLearningAccess: boolean;
}>) {
  const continueEnrolment = activeEnrolments[0] ?? null;
  const recordedThisWeek = summary.days.reduce(
    (total, day) => total + day.count,
    0,
  );

  return (
    <LearnerLearningShell activePath="/learn">
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {firstName ? `Welcome, ${firstName}` : "Welcome back"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Your learning goals and recorded activity.
        </p>
      </header>

      <section className="rounded-2xl bg-ink px-6 py-7 text-inverse-foreground sm:px-8 sm:py-8">
        <p className="inline-flex items-center gap-2 rounded-full bg-inverse-surface-raised px-3 py-1 text-xs font-semibold text-inverse-muted-strong">
          <BookOpen aria-hidden="true" className="size-3.5" />
          {continueEnrolment ? "Continue learning" : "Start learning"}
        </p>
        <h2 className="mt-4 max-w-2xl font-heading text-2xl font-bold tracking-tight sm:text-3xl">
          {continueEnrolment
            ? continueEnrolment.curriculumName
            : "Explore the course catalogue"}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-inverse-muted">
          {continueEnrolment
            ? `You are enrolled in version ${continueEnrolment.curriculumVersion}. Continue the course or review its lessons.`
            : hasPersonalLearningAccess
              ? "Browse published courses and enrol in one that supports your goals."
              : "Personal learning access is required to enrol in published courses."}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {continueEnrolment ? (
            <a
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-amber px-4 text-sm font-semibold text-ink hover:bg-amber-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
              href={`/learn/courses/${encodeURIComponent(continueEnrolment.curriculumId)}?version=${continueEnrolment.curriculumVersion}`}
            >
              Continue course
            </a>
          ) : (
            <a
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-amber px-4 text-sm font-semibold text-ink hover:bg-amber-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
              href="/learn/courses"
            >
              Browse courses
            </a>
          )}
          {activeEnrolments.length > 1 ? (
            <a
              className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-inverse-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
              href="/learn/courses"
            >
              View all enrolments
            </a>
          ) : null}
        </div>
      </section>

      {institutionalAssignments.length > 0 ? (
        <Card className="mt-5">
          <CardHeader>
            <CardTitle className="font-heading">
              Institution assignments
            </CardTitle>
            <CardDescription>
              Assigned by your organization. Institutional progress is reported
              to the organization and stays separate from your personal
              learning.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {institutionalAssignments.map((assignment) => (
                <li
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  key={assignment.enrolmentId}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {assignment.curriculumTitle ?? "Assigned course"}
                      </span>
                      <Badge tone="info">{assignment.organizationName}</Badge>
                      {assignment.pastDue ? (
                        <Badge tone="warning">Past due</Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {assignment.assignmentTitle}
                      {assignment.dueAt
                        ? ` · Due ${formatKolkataDate(assignment.dueAt)} end of day (${ASSIGNMENT_TIME_ZONE_LABEL})`
                        : ""}
                    </p>
                  </div>
                  <a
                    className={buttonVariants({
                      size: "sm",
                      variant: "outline",
                    })}
                    href={`/learn/courses/${encodeURIComponent(assignment.curriculumId)}?version=${assignment.curriculumVersion}`}
                  >
                    Open course
                  </a>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid content-start gap-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <CardTitle className="font-heading">
                  Your learning goals
                </CardTitle>
                <a
                  className="shrink-0 text-sm font-semibold text-brand-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  href="/learn/goals"
                >
                  Manage goals
                </a>
              </div>
            </CardHeader>
            <CardContent>
              {goals.length === 0 ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  No learning goals yet.{" "}
                  <a
                    className="font-semibold text-brand-teal underline-offset-4 hover:underline"
                    href="/learn/goals"
                  >
                    Create a goal
                  </a>{" "}
                  to focus your learning.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {goals.map((goal) => (
                    <li
                      className="py-3 text-sm font-semibold text-foreground first:pt-0 last:pb-0"
                      key={goal.id}
                    >
                      {goal.title}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Last 7 days</CardTitle>
              <CardDescription>
                {recordedThisWeek}{" "}
                {recordedThisWeek === 1
                  ? "recorded activity"
                  : "recorded activities"}{" "}
                · counts by day
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="grid grid-cols-7 gap-2 sm:gap-3">
                {summary.days.map((day) => (
                  <li
                    className="grid justify-items-center gap-2"
                    key={day.date}
                  >
                    <span className="sr-only">
                      {`${weekdayLabel(day.date)} ${day.date}: ${day.count} completed`}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-sm font-semibold text-foreground"
                    >
                      {day.count}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`block h-12 w-full rounded-xl ${
                        day.count > 0 ? "bg-brand-teal" : "bg-soft-teal"
                      }`}
                    />
                    <span
                      aria-hidden="true"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      {weekdayLabel(day.date)}
                    </span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading">
                Explore what&apos;s next
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2">
                {exploreLinks.map(
                  ({ href, label, description, icon: Icon }) => (
                    <a
                      className="flex flex-col gap-2 rounded-xl border border-border p-4 transition-colors hover:border-brand-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      href={href}
                      key={href}
                    >
                      <span className="grid size-10 place-items-center rounded-lg bg-soft-teal text-brand-teal">
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <span className="text-sm font-semibold text-foreground">
                        {label}
                      </span>
                      <span className="text-sm leading-relaxed text-muted-foreground">
                        {description}
                      </span>
                    </a>
                  ),
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Recorded learning</CardTitle>
              <CardDescription>
                All-time activity in your account.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <dl className="divide-y divide-border">
                <div className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-sm text-muted-foreground">
                    Activities completed
                  </dt>
                  <dd className="font-heading text-xl font-bold text-foreground">
                    {summary.totalCompletedActivities}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-sm text-muted-foreground">
                    Reading participation records
                  </dt>
                  <dd className="font-heading text-xl font-bold text-foreground">
                    {summary.readingParticipationCount}
                  </dd>
                </div>
              </dl>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Counts describe activity, not language ability.
              </p>
              <a
                className={buttonVariants({ variant: "outline" })}
                href="/learn/progress"
              >
                View progress
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="font-heading">Credentials</CardTitle>
                <Badge tone="info">
                  <Award aria-hidden="true" className="size-3.5" />
                  Completion records
                </Badge>
              </div>
              <CardDescription>
                VocaClin course-completion records.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <dl className="divide-y divide-border">
                <div className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-sm text-muted-foreground">
                    Active records
                  </dt>
                  <dd className="font-heading text-xl font-bold text-foreground">
                    {credentials.activeRecordCount}
                  </dd>
                </div>
                {credentials.readyToRecordCount > 0 ? (
                  <div className="flex items-center justify-between gap-4 py-2">
                    <dt className="text-sm text-muted-foreground">
                      Ready to record
                    </dt>
                    <dd className="font-heading text-xl font-bold text-foreground">
                      {credentials.readyToRecordCount}
                    </dd>
                  </div>
                ) : null}
              </dl>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Records confirm course completion only, not language
                proficiency.
              </p>
              <a
                className={buttonVariants({ variant: "outline" })}
                href="/learn/credentials"
              >
                View credentials
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Recent activity</CardTitle>
            </CardHeader>
            <CardContent>
              {summary.recent.length === 0 ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  No completed activities yet. Completed practice and lesson
                  activities will appear here.
                </p>
              ) : (
                <ul className="grid gap-4">
                  {summary.recent.map((item) => {
                    const Icon =
                      activityIcons[item.activityType] ?? CircleCheck;
                    return (
                      <li className="flex gap-3" key={item.attemptId}>
                        <Icon
                          aria-hidden="true"
                          className="mt-0.5 size-4 shrink-0 text-brand-teal"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">
                            {item.title}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {dateFormatter.format(item.completedAt)}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </LearnerLearningShell>
  );
}
