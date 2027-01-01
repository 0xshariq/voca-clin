import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Badge } from "@/components/vocaclin/badge";
import { Button } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { Textarea } from "@/components/vocaclin/textarea";
import { assignmentResourcePicker } from "@/features/organizations/components/assignment-resource-options";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import { resourceSelectionKey } from "@/server/actions/organizations/assignment-input";
import { createAssignmentAction } from "@/server/actions/organizations/create-assignment";
import {
  cancelOrganizationAssignmentAction,
  publishOrganizationAssignmentAction,
  updateDraftAssignmentAction,
  updatePublishedAssignmentAction,
} from "@/server/actions/organizations/manage-assignment";
import { loadInstitutionMembership } from "@/server/application/institution-context";
import {
  ASSIGNMENT_TIME_ZONE_LABEL,
  classifyAssignmentTimeliness,
  formatKolkataDate,
  membershipHasPermission,
  type OrganizationAssignment,
} from "@/server/modules/organizations";

export const metadata: Metadata = {
  title: "Assignments | VocaClin Institution",
  description:
    "Create, publish and manage institutional assignments for cohorts.",
};
export const instant = false;

const errorMessages: Record<string, string> = {
  invalid: "Check the title, resource selection, cohorts and dates.",
  "invalid-dates": "Enter valid calendar dates.",
  resource:
    "That resource version is not available for institutional assignment.",
  save: "The assignment could not be saved. Verify the resource and cohort selection.",
  conflict: "Someone else changed this assignment. Reload and try again.",
  forbidden: "Your role cannot manage this assignment.",
  not_found: "The assignment no longer exists.",
  unavailable_resource: "The assigned resource version is no longer available.",
};

function CohortChecks({
  cohorts,
  selected,
  prefix,
}: {
  cohorts: readonly { id: string; name: string; status: string }[];
  selected: readonly string[];
  prefix: string;
}) {
  const active = cohorts.filter((cohort) => cohort.status === "active");
  if (!active.length) {
    return (
      <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
        Create an active cohort before assigning work.
      </p>
    );
  }
  return (
    <fieldset className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <legend className="px-1 text-sm font-medium text-foreground">
        Target cohorts
      </legend>
      {active.map((cohort) => (
        <label
          key={cohort.id}
          className="flex items-center gap-2 text-sm text-foreground"
        >
          <input
            type="checkbox"
            name="cohortIds"
            value={cohort.id}
            defaultChecked={selected.includes(cohort.id)}
            id={`${prefix}-${cohort.id}`}
          />
          {cohort.name}
        </label>
      ))}
    </fieldset>
  );
}

function ResourceField({
  resources,
  defaultValue,
}: {
  resources: readonly {
    key: string;
    label: string;
  }[];
  defaultValue?: string;
}) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium text-foreground">
      Resource
      <select
        className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
        defaultValue={defaultValue ?? resources[0]?.key ?? ""}
        name="resourceKey"
        required
      >
        {resources.length ? (
          resources.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))
        ) : (
          <option value="">No published platform resources available</option>
        )}
      </select>
      <span className="text-xs font-normal text-muted-foreground">
        The exact resource version is pinned when the assignment is created.
      </span>
    </label>
  );
}

export default async function AssignmentsPage({
  searchParams,
}: PageProps<"/institution/assignments">) {
  await connection();
  const params = await searchParams;
  const { membership, organization, organizationId, runtime } =
    await loadInstitutionMembership({
      organizationId: params.organizationId,
      path: "/institution/assignments",
    });
  if (!membershipHasPermission(membership, organizationId, "assignments:read"))
    redirect("/institution?error=forbidden");
  const canManage = membershipHasPermission(
    membership,
    organizationId,
    "assignments:manage",
  );
  const [assignments, cohorts, resources] = await Promise.all([
    runtime.assignments.listForTenant({ organizationId }),
    runtime.cohorts.listForTenant({ organizationId }),
    canManage
      ? runtime.resources.listAssignableResources({ organizationId })
      : Promise.resolve([]),
  ]);
  const resourceOptions = resources.map((option) => ({
    key: resourceSelectionKey({
      ...option,
      ownerId: option.owner === "organization" ? organizationId : null,
    }),
    label: `${option.title} · ${option.module === "curriculum" ? "Course" : "Examination"} · ${option.detail ?? option.versionId}`,
  }));
  const resourceTitles = new Map(
    resourceOptions.map((option) => [option.key, option.label]),
  );
  const cohortNames = new Map(
    cohorts.map((cohort) => [cohort.id, cohort.name]),
  );
  const now = new Date();
  const navigation = buildInstitutionNavigation({
    organizationId,
    membership,
    activeLabel: "Assignments",
  });
  const errorMessage =
    typeof params.error === "string" ? errorMessages[params.error] : undefined;
  const describeAssignment = (assignment: OrganizationAssignment) => {
    const key = resourceSelectionKey(assignment.resource);
    return (
      resourceTitles.get(key) ??
      `${assignment.resource.module === "curriculum" ? "Course" : "Examination"} · ${assignment.resource.resourceId} · version ${assignment.resource.versionId}`
    );
  };
  const resourcePickerFor = (assignment: OrganizationAssignment) =>
    assignmentResourcePicker({
      options: resourceOptions,
      savedKey: resourceSelectionKey(assignment.resource),
      savedLabel: describeAssignment(assignment),
    });
  const statusTone = (assignment: OrganizationAssignment) => {
    const timeliness = classifyAssignmentTimeliness(assignment, now);
    if (assignment.status === "cancelled")
      return { label: "Cancelled", tone: "critical" as const };
    if (assignment.status === "draft")
      return { label: "Draft", tone: "neutral" as const };
    if (timeliness === "scheduled")
      return { label: "Scheduled", tone: "info" as const };
    if (timeliness === "past_due")
      return { label: "Past due", tone: "warning" as const };
    return { label: "Published", tone: "success" as const };
  };
  return (
    <InstitutionShell activeLabel="Assignments" navigation={navigation}>
      <main
        className="site-container flex flex-col gap-8 py-8 md:py-10"
        id="main-content"
        tabIndex={-1}
      >
        <Link
          className="text-sm font-medium text-primary hover:underline"
          href="/institution"
        >
          All organizations
        </Link>
        <PageHeading
          eyebrow={organization.name}
          title="Assignments"
          description="Assign published courses and examinations to cohorts. Learners receive institutional enrolments when an assignment is published."
        />
        {params.created === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Draft assignment saved. Publish it to enrol eligible learners.
          </output>
        ) : null}
        {params.published === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Assignment published and eligible learners provisioned.
          </output>
        ) : null}
        {params.updated === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Assignment updated and targeting reconciled.
          </output>
        ) : null}
        {params.cancelled === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Assignment cancelled. Access is revoked and history is preserved.
          </output>
        ) : null}
        {errorMessage ? (
          <output className="rounded-lg border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground">
            {errorMessage}
          </output>
        ) : null}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(20rem,0.9fr)]">
          <section aria-label="Organization assignments" className="grid gap-4">
            {assignments.length ? (
              assignments.map((assignment) => {
                const badge = statusTone(assignment);
                const resourcePicker = resourcePickerFor(assignment);
                const dueDate = formatKolkataDate(assignment.dueAt);
                const availableDate = formatKolkataDate(
                  assignment.availableFrom,
                );
                const targeting = [
                  ...assignment.cohortIds.map(
                    (id) => cohortNames.get(id) ?? `Cohort ${id}`,
                  ),
                  ...assignment.learnerUserIds.map((id) => `Learner ${id}`),
                ];
                return (
                  <article
                    key={assignment.id}
                    className="rounded-2xl border border-border bg-card p-5 md:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-heading text-lg font-semibold text-foreground">
                          {assignment.title || "Untitled assignment"}
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {describeAssignment(assignment)}
                        </p>
                      </div>
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                    </div>
                    {assignment.description ? (
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                        {assignment.description}
                      </p>
                    ) : null}
                    <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <dt className="text-muted-foreground">
                          Available from
                        </dt>
                        <dd className="text-foreground">
                          {availableDate
                            ? `${availableDate} (${ASSIGNMENT_TIME_ZONE_LABEL})`
                            : "Immediately"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Due</dt>
                        <dd className="text-foreground">
                          {dueDate
                            ? `${dueDate} end of day (${ASSIGNMENT_TIME_ZONE_LABEL})`
                            : "No deadline"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Attempt limit</dt>
                        <dd className="text-foreground">
                          {assignment.resource.module === "examinations" &&
                          assignment.attemptLimit
                            ? `${assignment.attemptLimit} per learner`
                            : "Not set"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Targets</dt>
                        <dd className="text-foreground">
                          {targeting.length ? targeting.join(", ") : "None"}
                        </dd>
                      </div>
                    </dl>
                    {canManage ? (
                      <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4">
                        <div className="flex flex-wrap items-center gap-3">
                          {assignment.status === "draft" ? (
                            <form action={publishOrganizationAssignmentAction}>
                              <input
                                type="hidden"
                                name="organizationId"
                                value={organizationId}
                              />
                              <input
                                type="hidden"
                                name="assignmentId"
                                value={assignment.id}
                              />
                              <Button type="submit">Publish assignment</Button>
                            </form>
                          ) : null}
                          {assignment.status !== "cancelled" ? (
                            <form action={cancelOrganizationAssignmentAction}>
                              <input
                                type="hidden"
                                name="organizationId"
                                value={organizationId}
                              />
                              <input
                                type="hidden"
                                name="assignmentId"
                                value={assignment.id}
                              />
                              <Button type="submit" variant="destructive">
                                Cancel assignment
                              </Button>
                            </form>
                          ) : null}
                        </div>
                        {assignment.status === "draft" ? (
                          <details className="rounded-lg border border-border p-3">
                            <summary className="cursor-pointer text-sm font-medium text-primary">
                              Edit draft
                            </summary>
                            <form
                              action={updateDraftAssignmentAction}
                              className="mt-3 grid gap-3"
                            >
                              <input
                                type="hidden"
                                name="organizationId"
                                value={organizationId}
                              />
                              <input
                                type="hidden"
                                name="assignmentId"
                                value={assignment.id}
                              />
                              <input
                                type="hidden"
                                name="expectedRevision"
                                value={assignment.revision}
                              />
                              <input
                                type="hidden"
                                name="ownerId"
                                value={organizationId}
                              />
                              <label
                                className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                htmlFor={`draft-title-${assignment.id}`}
                              >
                                Title
                                <Input
                                  id={`draft-title-${assignment.id}`}
                                  name="title"
                                  defaultValue={assignment.title}
                                  maxLength={160}
                                  required
                                />
                              </label>
                              <label
                                className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                htmlFor={`draft-description-${assignment.id}`}
                              >
                                Description
                                <Textarea
                                  id={`draft-description-${assignment.id}`}
                                  name="description"
                                  defaultValue={assignment.description}
                                  maxLength={2000}
                                  rows={2}
                                />
                              </label>
                              <ResourceField
                                resources={resourcePicker.options}
                                defaultValue={resourcePicker.selected}
                              />
                              <div className="grid gap-3 sm:grid-cols-3">
                                <label
                                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                  htmlFor={`draft-available-${assignment.id}`}
                                >
                                  Available from ({ASSIGNMENT_TIME_ZONE_LABEL})
                                  <Input
                                    id={`draft-available-${assignment.id}`}
                                    type="date"
                                    name="availableFromDate"
                                    defaultValue={availableDate}
                                  />
                                </label>
                                <label
                                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                  htmlFor={`draft-due-${assignment.id}`}
                                >
                                  Due ({ASSIGNMENT_TIME_ZONE_LABEL})
                                  <Input
                                    id={`draft-due-${assignment.id}`}
                                    type="date"
                                    name="dueAtDate"
                                    defaultValue={dueDate}
                                  />
                                </label>
                                <label
                                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                  htmlFor={`draft-attempt-${assignment.id}`}
                                >
                                  Attempt limit (examinations)
                                  <Input
                                    id={`draft-attempt-${assignment.id}`}
                                    type="number"
                                    min={1}
                                    max={50}
                                    name="attemptLimit"
                                    defaultValue={assignment.attemptLimit ?? ""}
                                  />
                                </label>
                              </div>
                              <CohortChecks
                                cohorts={cohorts}
                                selected={assignment.cohortIds}
                                prefix={`draft-${assignment.id}`}
                              />
                              <Button
                                className="self-start"
                                type="submit"
                                variant="outline"
                              >
                                Save draft changes
                              </Button>
                            </form>
                          </details>
                        ) : null}
                        {assignment.status === "published" ? (
                          <details className="rounded-lg border border-border p-3">
                            <summary className="cursor-pointer text-sm font-medium text-primary">
                              Edit published assignment
                            </summary>
                            <form
                              action={updatePublishedAssignmentAction}
                              className="mt-3 grid gap-3"
                            >
                              <input
                                type="hidden"
                                name="organizationId"
                                value={organizationId}
                              />
                              <input
                                type="hidden"
                                name="assignmentId"
                                value={assignment.id}
                              />
                              <input
                                type="hidden"
                                name="expectedRevision"
                                value={assignment.revision}
                              />
                              <input
                                type="hidden"
                                name="resourceModule"
                                value={assignment.resource.module}
                              />
                              <p className="text-xs text-muted-foreground">
                                Resource, version and owning organization are
                                immutable after publication.
                              </p>
                              <label
                                className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                htmlFor={`published-title-${assignment.id}`}
                              >
                                Title
                                <Input
                                  id={`published-title-${assignment.id}`}
                                  name="title"
                                  defaultValue={assignment.title}
                                  maxLength={160}
                                  required
                                />
                              </label>
                              <label
                                className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                htmlFor={`published-description-${assignment.id}`}
                              >
                                Description
                                <Textarea
                                  id={`published-description-${assignment.id}`}
                                  name="description"
                                  defaultValue={assignment.description}
                                  maxLength={2000}
                                  rows={2}
                                />
                              </label>
                              <div className="grid gap-3 sm:grid-cols-3">
                                <label
                                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                  htmlFor={`published-available-${assignment.id}`}
                                >
                                  Available from ({ASSIGNMENT_TIME_ZONE_LABEL})
                                  <Input
                                    id={`published-available-${assignment.id}`}
                                    type="date"
                                    name="availableFromDate"
                                    defaultValue={availableDate}
                                  />
                                </label>
                                <label
                                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                  htmlFor={`published-due-${assignment.id}`}
                                >
                                  Due ({ASSIGNMENT_TIME_ZONE_LABEL})
                                  <Input
                                    id={`published-due-${assignment.id}`}
                                    type="date"
                                    name="dueAtDate"
                                    defaultValue={dueDate}
                                  />
                                </label>
                                <label
                                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                                  htmlFor={`published-attempt-${assignment.id}`}
                                >
                                  Attempt limit (examinations)
                                  <Input
                                    id={`published-attempt-${assignment.id}`}
                                    type="number"
                                    min={1}
                                    max={50}
                                    name="attemptLimit"
                                    defaultValue={assignment.attemptLimit ?? ""}
                                    disabled={
                                      assignment.resource.module !==
                                      "examinations"
                                    }
                                  />
                                </label>
                              </div>
                              <CohortChecks
                                cohorts={cohorts}
                                selected={assignment.cohortIds}
                                prefix={`published-${assignment.id}`}
                              />
                              <Button
                                className="self-start"
                                type="submit"
                                variant="outline"
                              >
                                Save published changes
                              </Button>
                            </form>
                          </details>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
                <h2 className="font-heading text-lg text-foreground">
                  No assignments yet
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Create a draft assignment for this organization, then publish
                  it to enrol learners.
                </p>
              </div>
            )}
          </section>
          {canManage ? (
            <section
              aria-labelledby="new-assignment-title"
              className="rounded-2xl border border-border bg-card p-5 md:p-6"
            >
              <h2
                id="new-assignment-title"
                className="font-heading text-xl text-foreground"
              >
                New assignment
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Drafts do not enrol learners until published. The exact resource
                version is pinned.
              </p>
              <form
                action={createAssignmentAction}
                className="mt-4 flex flex-col gap-4"
              >
                <input
                  type="hidden"
                  name="organizationId"
                  value={organizationId}
                />
                <label
                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                  htmlFor="new-assignment-title"
                >
                  Title
                  <Input
                    id="new-assignment-title"
                    name="title"
                    required
                    maxLength={160}
                  />
                </label>
                <label
                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                  htmlFor="new-assignment-description"
                >
                  Description (optional)
                  <Textarea
                    id="new-assignment-description"
                    name="description"
                    maxLength={2000}
                    rows={2}
                  />
                </label>
                <ResourceField resources={resourceOptions} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <label
                    className="flex flex-col gap-2 text-sm font-medium text-foreground"
                    htmlFor="new-assignment-available"
                  >
                    Available from ({ASSIGNMENT_TIME_ZONE_LABEL})
                    <Input
                      id="new-assignment-available"
                      type="date"
                      name="availableFromDate"
                    />
                  </label>
                  <label
                    className="flex flex-col gap-2 text-sm font-medium text-foreground"
                    htmlFor="new-assignment-due"
                  >
                    Due ({ASSIGNMENT_TIME_ZONE_LABEL})
                    <Input
                      id="new-assignment-due"
                      type="date"
                      name="dueAtDate"
                    />
                  </label>
                  <label
                    className="flex flex-col gap-2 text-sm font-medium text-foreground"
                    htmlFor="new-assignment-attempt"
                  >
                    Attempt limit (examinations)
                    <Input
                      id="new-assignment-attempt"
                      type="number"
                      min={1}
                      max={50}
                      name="attemptLimit"
                    />
                  </label>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Date-only deadlines are inclusive through the end of that
                  calendar day in {ASSIGNMENT_TIME_ZONE_LABEL}. Attempt limits
                  apply to examination assignments only.
                </p>
                <CohortChecks cohorts={cohorts} selected={[]} prefix="new" />
                <Button
                  className="w-full"
                  type="submit"
                  disabled={
                    !resourceOptions.length ||
                    !cohorts.some((cohort) => cohort.status === "active")
                  }
                >
                  Save draft assignment
                </Button>
              </form>
            </section>
          ) : null}
        </div>
      </main>
    </InstitutionShell>
  );
}
