import { ArrowRight, Link2, Target } from "lucide-react";
import { Badge } from "@/components/vocaclin/badge";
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
import { Textarea } from "@/components/vocaclin/textarea";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import {
  associateGoalLearningRecordAction,
  changeLearningGoalStatusAction,
  createLearningGoalAction,
  removeGoalLearningRecordAction,
  updateLearningGoalAction,
} from "@/server/actions/learner-profile-goals/manage-learning-goals";
import type {
  GoalLearningAssociation,
  LearningGoal,
} from "@/server/modules/learner-profile-goals";
import type { ProgressEvidence } from "@/server/modules/progress-competencies";
import {
  formatEvidenceLabel,
  formatHistoricalEvidenceLabel,
} from "../evidence-label";

type EnrolmentOption = Readonly<{
  id: string;
  curriculumName: string;
  curriculumVersion: number;
}>;

const errors: Record<string, string> = {
  invalid: "Check the form fields and try again.",
  conflict: "This goal changed in another request. Reload and try again.",
  forbidden: "This learning record cannot be linked to the goal.",
  "not-found": "The selected goal or learning record is no longer available.",
};

export function LearningGoalsScreen({
  goals,
  associationsByGoal,
  enrolments,
  evidence,
  error,
  notice,
}: Readonly<{
  goals: readonly LearningGoal[];
  associationsByGoal: ReadonlyMap<string, readonly GoalLearningAssociation[]>;
  enrolments: readonly EnrolmentOption[];
  evidence: readonly ProgressEvidence[];
  error?: string;
  notice?: string;
}>) {
  const activeEvidence = evidence;
  return (
    <LearnerLearningShell activePath="/learn/goals">
      <PageHeading
        eyebrow="Learner workspace"
        title="Learning goals"
        description="Set personal learning intentions and link the courses or recorded learning evidence you choose. Goals do not determine proficiency."
      />

      {error && (
        <p
          className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {errors[error] ?? "The request could not be completed."}
        </p>
      )}
      {notice && (
        <output className="mb-4 rounded-lg border border-brand-teal/30 bg-soft-teal p-3 text-sm text-ink">
          {notice}
        </output>
      )}

      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target aria-hidden="true" className="size-5 text-brand-teal" />
            Create a personal goal
          </CardTitle>
          <CardDescription>
            Use any learner-authored goal. No academic catalog selection is
            required.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            action={createLearningGoalAction}
            className="grid gap-4 sm:grid-cols-2"
          >
            <label
              className="grid gap-2 text-sm font-medium sm:col-span-2"
              htmlFor="goal-title"
            >
              Goal
              <Input id="goal-title" maxLength={160} name="title" required />
            </label>
            <label
              className="grid gap-2 text-sm font-medium sm:col-span-2"
              htmlFor="goal-description"
            >
              Description (optional)
              <Textarea
                id="goal-description"
                maxLength={2_000}
                name="description"
                rows={3}
              />
            </label>
            <label
              className="grid gap-2 text-sm font-medium"
              htmlFor="goal-target-date"
            >
              Target date (optional)
              <Input id="goal-target-date" name="targetDate" type="date" />
            </label>
            <div className="flex items-end">
              <Button type="submit">Create goal</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {goals.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No goals yet</CardTitle>
            <CardDescription>
              Create a goal above when you are ready. Goals are private to your
              account.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-5">
          {goals.map((goal) => {
            const associations = associationsByGoal.get(goal.id) ?? [];
            return (
              <Card key={goal.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle>{goal.title}</CardTitle>
                      {goal.description && (
                        <CardDescription className="mt-2">
                          {goal.description}
                        </CardDescription>
                      )}
                    </div>
                    <Badge
                      variant={goal.status === "active" ? "default" : "outline"}
                    >
                      {goal.status}
                    </Badge>
                  </div>
                  {goal.targetDate && (
                    <CardDescription>
                      Target date: {goal.targetDate.toISOString().slice(0, 10)}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="grid gap-6">
                  {goal.status !== "archived" &&
                    goal.status !== "completed" && (
                      <details>
                        <summary className="cursor-pointer text-sm font-semibold text-brand-teal">
                          Edit goal
                        </summary>
                        <form
                          action={updateLearningGoalAction}
                          className="mt-4 grid gap-3 sm:grid-cols-2"
                        >
                          <input name="goalId" type="hidden" value={goal.id} />
                          <input
                            name="expectedRevision"
                            type="hidden"
                            value={goal.revision}
                          />
                          <label
                            className="grid gap-2 text-sm font-medium sm:col-span-2"
                            htmlFor={`goal-title-${goal.id}`}
                          >
                            Goal
                            <Input
                              id={`goal-title-${goal.id}`}
                              defaultValue={goal.title}
                              maxLength={160}
                              name="title"
                              required
                            />
                          </label>
                          <label
                            className="grid gap-2 text-sm font-medium sm:col-span-2"
                            htmlFor={`goal-description-${goal.id}`}
                          >
                            Description
                            <Textarea
                              id={`goal-description-${goal.id}`}
                              defaultValue={goal.description ?? ""}
                              maxLength={2_000}
                              name="description"
                              rows={3}
                            />
                          </label>
                          <label
                            className="grid gap-2 text-sm font-medium"
                            htmlFor={`goal-target-date-${goal.id}`}
                          >
                            Target date
                            <Input
                              id={`goal-target-date-${goal.id}`}
                              defaultValue={
                                goal.targetDate?.toISOString().slice(0, 10) ??
                                ""
                              }
                              name="targetDate"
                              type="date"
                            />
                          </label>
                          <div className="flex items-end">
                            <Button type="submit" variant="outline">
                              Save changes
                            </Button>
                          </div>
                        </form>
                      </details>
                    )}

                  <section aria-labelledby={`linked-records-${goal.id}`}>
                    <h2
                      className="mb-3 flex items-center gap-2 text-sm font-semibold"
                      id={`linked-records-${goal.id}`}
                    >
                      <Link2
                        aria-hidden="true"
                        className="size-4 text-brand-teal"
                      />
                      Linked learning
                    </h2>
                    {associations.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No learning records are linked to this goal.
                      </p>
                    ) : (
                      <ul className="grid gap-2">
                        {associations.map((association) => {
                          const label = associationLabel(
                            association,
                            enrolments,
                            evidence,
                          );
                          return (
                            <li
                              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                              key={association.id}
                            >
                              <span className="wrap-anywhere text-sm">
                                {label}
                              </span>
                              <div className="flex items-center gap-2">
                                {association.revokedAt ? (
                                  <Badge variant="outline">Unlinked</Badge>
                                ) : (
                                  <Badge variant="secondary">Linked</Badge>
                                )}
                                {!association.revokedAt &&
                                  goal.status === "active" && (
                                    <form
                                      action={removeGoalLearningRecordAction}
                                    >
                                      <input
                                        name="goalId"
                                        type="hidden"
                                        value={goal.id}
                                      />
                                      <input
                                        name="associationId"
                                        type="hidden"
                                        value={association.id}
                                      />
                                      <Button
                                        size="sm"
                                        type="submit"
                                        variant="ghost"
                                      >
                                        Unlink
                                      </Button>
                                    </form>
                                  )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  {goal.status === "active" && (
                    <div className="grid gap-3 rounded-lg bg-muted/40 p-4 md:grid-cols-2">
                      <AssociationForm
                        goalId={goal.id}
                        label="Link a course"
                        options={enrolments.map((enrolment) => ({
                          id: enrolment.id,
                          label: `${enrolment.curriculumName} · Version ${enrolment.curriculumVersion}`,
                        }))}
                        recordType="enrolment"
                      />
                      <AssociationForm
                        goalId={goal.id}
                        label="Link learning evidence"
                        options={activeEvidence.map((item) => ({
                          id: item.id,
                          label: formatEvidenceLabel(item),
                        }))}
                        recordType="progress_evidence"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                    {goal.status === "active" ? (
                      <StatusForm action="pause" goal={goal} label="Pause" />
                    ) : goal.status === "paused" ? (
                      <StatusForm action="resume" goal={goal} label="Resume" />
                    ) : null}
                    {goal.status !== "archived" &&
                      goal.status !== "completed" && (
                        <StatusForm
                          action="archive"
                          goal={goal}
                          label="Archive"
                        />
                      )}
                    <Button
                      nativeButton={false}
                      render={
                        <a
                          href={`/learn/learning-path?goalId=${encodeURIComponent(goal.id)}`}
                        >
                          View learning path
                          <ArrowRight aria-hidden="true" />
                        </a>
                      }
                      variant="outline"
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </LearnerLearningShell>
  );
}

function AssociationForm({
  goalId,
  label,
  options,
  recordType,
}: Readonly<{
  goalId: string;
  label: string;
  options: readonly Readonly<{ id: string; label: string }>[];
  recordType: "enrolment" | "progress_evidence";
}>) {
  return (
    <form action={associateGoalLearningRecordAction} className="grid gap-2">
      <input name="goalId" type="hidden" value={goalId} />
      <input name="recordType" type="hidden" value={recordType} />
      <label className="grid gap-2 text-sm font-medium">
        {label}
        <select
          className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3"
          defaultValue=""
          name="recordId"
          required
        >
          <option disabled value="">
            Choose a record
          </option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <Button disabled={options.length === 0} type="submit" variant="outline">
        Link record
      </Button>
      {options.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No eligible records are available.
        </p>
      )}
    </form>
  );
}

function StatusForm({
  action,
  goal,
  label,
}: Readonly<{
  action: "pause" | "resume" | "archive";
  goal: LearningGoal;
  label: string;
}>) {
  return (
    <form action={changeLearningGoalStatusAction}>
      <input name="goalId" type="hidden" value={goal.id} />
      <input name="expectedRevision" type="hidden" value={goal.revision} />
      <input name="action" type="hidden" value={action} />
      <Button
        type="submit"
        variant={action === "archive" ? "ghost" : "outline"}
      >
        {label}
      </Button>
    </form>
  );
}

function associationLabel(
  association: GoalLearningAssociation,
  enrolments: readonly EnrolmentOption[],
  evidence: readonly ProgressEvidence[],
): string {
  if (association.resourceType === "enrolment") {
    const enrolment = enrolments.find(
      ({ id }) => id === association.resourceId,
    );
    return enrolment
      ? `${enrolment.curriculumName} · Version ${enrolment.curriculumVersion}`
      : "Course enrolment (historical)";
  }
  const item = evidence.find(({ id }) => id === association.resourceId);
  return item
    ? formatEvidenceLabel(item)
    : formatHistoricalEvidenceLabel(association.resourceId);
}
