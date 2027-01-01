import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/vocaclin/button";
import { Card, CardContent } from "@/components/vocaclin/card";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import { submitSupportAction } from "@/server/actions/support";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { supportContext } from "@/server/application/composition/support";
import {
  appealWindowMs,
  enforcementOperationLabels,
  trustSafetyCategoryLabels,
  trustSafetyReportCategories,
} from "@/server/modules/trust-safety";

type Props = {
  searchParams: Promise<{ organizationId?: string; result?: string }>;
};
export function supportPage(
  scope: "learner" | "institution" | "account",
  mode: "overview" | "reports" | "new" | "appeals",
) {
  return function SupportPage(props: Props) {
    return (
      <Suspense
        fallback={<p className="site-container py-10">Loading support…</p>}
      >
        <SupportContent {...props} />
      </Suspense>
    );
  };
  async function SupportContent({ searchParams }: Props) {
    await connection();
    const params = await searchParams;
    const restricted = scope === "account";
    const org = scope === "institution" ? params.organizationId : "";
    if (scope === "institution" && (!org || typeof org !== "string"))
      redirect("/institution");
    const actor = await supportContext(org ?? "", restricted);
    const base = actor.organizationId
      ? "/institution/support"
      : "/learn/support";
    const query = actor.organizationId
      ? "?organizationId=" + encodeURIComponent(actor.organizationId)
      : "";
    if (actor.suspended && mode !== "appeals")
      redirect(base + "/appeals" + query);
    const repository = (await getPlatformOperationsRuntime())
      .trustSafetyRepository;
    const now = new Date();
    const reports =
      mode === "reports"
        ? await repository.reportsFor(
            actor.userId,
            actor.organizationId,
            actor.canAppeal,
          )
        : [];
    const decisions =
      mode === "appeals" && actor.canAppeal
        ? await repository.decisionsFor(
            actor.organizationId ?? actor.userId,
            !!actor.organizationId,
            now,
          )
        : [];
    const title = {
      overview: "Support and safety",
      reports: "Report history",
      new: "Submit a report",
      appeals: "Appeals",
    }[mode];
    const body = (
      <main
        id="main-content"
        className="site-container max-w-3xl space-y-6 py-10"
      >
        <h1 className="text-3xl font-semibold">{title}</h1>
        {!restricted && !actor.suspended && (
          <nav
            aria-label="Support"
            className="flex flex-wrap gap-4 text-primary"
          >
            <Link href={base + query}>Overview</Link>
            <Link href={base + "/reports" + query}>Reports</Link>
            <Link href={base + "/reports/new" + query}>Submit a report</Link>
            {actor.canAppeal && (
              <Link href={base + "/appeals" + query}>Appeals</Link>
            )}
          </nav>
        )}
        {params.result === "saved" && (
          <output>Your submission was received.</output>
        )}
        {params.result === "error" && (
          <p role="alert">
            Submission failed. Check the details and any existing appeal before
            retrying.
          </p>
        )}
        {mode === "overview" && (
          <p>
            Report an incident you experienced or check the status of a report.{" "}
            {actor.canAppeal &&
              "You can appeal a decision within 14 days of its availability."}
          </p>
        )}
        {mode === "new" && (
          <form className="grid gap-4" action={submitSupportAction}>
            <input type="hidden" name="organizationId" value={org} />
            <label>
              Category
              <select
                name="category"
                className="block w-full rounded border bg-background p-3"
                required
              >
                {trustSafetyReportCategories.map((category) => (
                  <option key={category} value={category}>
                    {trustSafetyCategoryLabels[category]}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor="subjectReference">
              Incident or resource reference
              <Input
                id="subjectReference"
                name="subjectReference"
                required
                maxLength={300}
              />
            </label>
            <label htmlFor="summary">
              What happened?
              <Textarea id="summary" name="summary" required maxLength={4000} />
            </label>
            <Button type="submit">Submit report</Button>
          </form>
        )}
        {mode === "reports" && !reports.length && <p>No reports yet.</p>}
        {reports.map((report) => (
          <Card key={report.id}>
            <CardContent className="space-y-2 pt-6">
              <h2 className="font-semibold">
                {trustSafetyCategoryLabels[report.category]}
              </h2>
              <p>
                {report.createdAt.toISOString().slice(0, 10)} · {report.status}
              </p>
              <p className="whitespace-pre-wrap break-words">
                {report.summary}
              </p>
            </CardContent>
          </Card>
        ))}
        {mode === "appeals" && !actor.canAppeal && (
          <p>Only an institution owner or administrator may appeal.</p>
        )}
        {mode === "appeals" && actor.canAppeal && !decisions.length && (
          <p>No decisions are available.</p>
        )}
        {decisions.map(({ decision, appeal }) => {
          const deadline = new Date(
            decision.availableToAffectedPartyAt.getTime() + appealWindowMs,
          );
          return (
            <Card key={decision.id}>
              <CardContent className="space-y-3 pt-6">
                <h2 className="font-semibold">
                  {enforcementOperationLabels[decision.operation]}
                </h2>
                <p>{decision.rationale}</p>
                {decision.remedy && <p>{decision.remedy}</p>}
                <p>Appeal deadline {deadline.toUTCString()}</p>
                {appeal ? (
                  <>
                    <p>
                      Appeal {appeal.status} {appeal.outcome}
                    </p>
                    <p>{appeal.outcomeExplanation}</p>
                  </>
                ) : deadline < now ? (
                  <p>The appeal window has closed.</p>
                ) : (
                  <form action={submitSupportAction} className="grid gap-3">
                    <input type="hidden" name="action" value="appeal" />
                    <input
                      type="hidden"
                      name="decisionId"
                      value={decision.id}
                    />
                    <input type="hidden" name="organizationId" value={org} />
                    <input
                      type="hidden"
                      name="restricted"
                      value={String(restricted)}
                    />
                    <label htmlFor={decision.id + "-reason"}>
                      Reason for appeal
                      <Textarea
                        id={decision.id + "-reason"}
                        name="reason"
                        required
                        maxLength={4000}
                      />
                    </label>
                    <Button type="submit">File appeal</Button>
                  </form>
                )}
              </CardContent>
            </Card>
          );
        })}
      </main>
    );
    if (restricted || actor.suspended) return body;
    if (actor.organizationId && actor.membership)
      return (
        <InstitutionShell
          activeLabel="Support"
          navigation={buildInstitutionNavigation({
            organizationId: actor.organizationId,
            membership: actor.membership,
            activeLabel: "Support",
          })}
        >
          {body}
        </InstitutionShell>
      );
    return (
      <LearnerLearningShell activePath={base}>{body}</LearnerLearningShell>
    );
  }
}
