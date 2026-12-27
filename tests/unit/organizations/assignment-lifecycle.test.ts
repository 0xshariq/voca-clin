import { describe, expect, it, vi } from "vitest";
import {
  cancelAssignmentCommand,
  cancelOrganizationAssignment,
  classifyAssignmentTimeliness,
  createDraftAssignmentCommand,
  createOrganizationAssignment,
  evaluateAssignmentAccess,
  publishAssignmentCommand,
  publishOrganizationAssignment,
  updateOrganizationAssignmentDraft,
  updatePublishedOrganizationAssignment,
} from "@/server/modules/organizations";
import {
  formatKolkataDateTime,
  kolkataDateOnlyEndInclusive,
  kolkataDateOnlyStart,
} from "@/server/modules/organizations/domain/assignment/deadline-zone";
import { createOrganizationMembership } from "@/server/modules/organizations/domain/membership/membership";

const at = new Date("2026-12-27T06:00:00.000Z");
const resource = {
  module: "curriculum" as const,
  resourceId: "course-1",
  owner: "platform" as const,
  ownerId: null,
  versionId: "2",
};
const examResource = {
  module: "examinations" as const,
  resourceId: "exam-1",
  owner: "platform" as const,
  ownerId: null,
  versionId: "version-1",
};

function draft(
  overrides: Partial<Parameters<typeof createOrganizationAssignment>[0]> = {},
) {
  return createOrganizationAssignment({
    id: "assignment-1",
    organizationId: "org-1",
    title: "Term assignment",
    resource,
    cohortIds: ["cohort-1"],
    createdByUserId: "owner-1",
    at,
    ...overrides,
  });
}

describe("assignment lifecycle", () => {
  it("starts as a draft that does not authorize participation", () => {
    const assignment = draft();
    expect(assignment.status).toBe("draft");
    expect(assignment.revision).toBe(0);
    expect(
      evaluateAssignmentAccess({
        assignment,
        learnerUserId: "learner-1",
        cohortIdsForLearner: ["cohort-1"],
        at,
      }),
    ).toEqual({ allowed: false, reason: "not_published" });
  });

  it("validates publication and keeps publication idempotent", () => {
    const noTitle = draft({ title: "  " });
    expect(() => publishOrganizationAssignment(noTitle, at)).toThrow();
    const assignment = draft();
    const published = publishOrganizationAssignment(assignment, at);
    expect(published.changed).toBe(true);
    expect(published.assignment.status).toBe("published");
    expect(published.assignment.publishedAt).toEqual(at);
    const repeat = publishOrganizationAssignment(published.assignment, at);
    expect(repeat.changed).toBe(false);
    expect(repeat.assignment.revision).toBe(published.assignment.revision);
  });

  it("rejects publishing after the deadline has passed", () => {
    const assignment = draft({
      dueAt: new Date("2026-12-20T18:29:59.999Z"),
    });
    expect(() => publishOrganizationAssignment(assignment, at)).toThrow(
      /deadline/i,
    );
  });

  it("keeps the resource immutable on published edits", () => {
    const published = publishOrganizationAssignment(draft(), at).assignment;
    const edited = updatePublishedOrganizationAssignment(published, {
      title: "Updated title",
      cohortIds: ["cohort-1", "cohort-2"],
      at: new Date(at.getTime() + 1000),
    });
    expect(edited.changed).toBe(true);
    expect(edited.assignment.resource).toEqual(published.resource);
    expect(edited.assignment.title).toBe("Updated title");
    expect(edited.assignment.cohortIds).toEqual(["cohort-1", "cohort-2"]);
    expect(edited.assignment.revision).toBe(published.revision + 1);
    const unchanged = updatePublishedOrganizationAssignment(edited.assignment, {
      title: "Updated title",
      cohortIds: ["cohort-1", "cohort-2"],
      at: new Date(at.getTime() + 2000),
    });
    expect(unchanged.changed).toBe(false);
  });

  it("restricts draft edits to draft assignments", () => {
    const published = publishOrganizationAssignment(draft(), at).assignment;
    expect(() =>
      updateOrganizationAssignmentDraft(published, {
        title: "x",
        description: "",
        resource,
        cohortIds: ["cohort-1"],
        learnerUserIds: [],
        availableFrom: null,
        dueAt: null,
        attemptLimit: null,
        at,
      }),
    ).toThrow();
  });

  it("allows attempt limits only for examination assignments", () => {
    expect(() => draft({ attemptLimit: 2 })).toThrow(/examination/i);
    const exam = draft({
      resource: examResource,
      attemptLimit: 2,
    });
    expect(exam.attemptLimit).toBe(2);
    expect(() => draft({ resource: examResource, attemptLimit: 0 })).toThrow();
  });

  it("cancels without deleting history and blocks republishing", () => {
    const published = publishOrganizationAssignment(draft(), at).assignment;
    const cancelled = cancelOrganizationAssignment(published, at);
    expect(cancelled.assignment.status).toBe("cancelled");
    expect(cancelled.assignment.publishedAt).toEqual(published.publishedAt);
    expect(cancelOrganizationAssignment(cancelled.assignment, at).changed).toBe(
      false,
    );
    expect(() =>
      publishOrganizationAssignment(cancelled.assignment, at),
    ).toThrow();
    expect(classifyAssignmentTimeliness(cancelled.assignment, at)).toBe(
      "cancelled",
    );
  });
});

describe("assignment access evaluation", () => {
  const published = publishOrganizationAssignment(
    draft({
      availableFrom: new Date("2026-12-28T00:00:00.000Z"),
      dueAt: new Date("2027-01-01T18:29:59.999Z"),
    }),
    at,
  ).assignment;

  it("requires published status, active targeting and the availability window", () => {
    expect(
      evaluateAssignmentAccess({
        assignment: published,
        learnerUserId: "learner-1",
        cohortIdsForLearner: ["cohort-1"],
        at,
      }),
    ).toEqual({ allowed: false, reason: "not_available_yet" });
    expect(
      evaluateAssignmentAccess({
        assignment: published,
        learnerUserId: "learner-2",
        cohortIdsForLearner: ["cohort-9"],
        at: new Date("2026-12-30T00:00:00.000Z"),
      }),
    ).toEqual({ allowed: false, reason: "not_targeted" });
    expect(
      evaluateAssignmentAccess({
        assignment: published,
        learnerUserId: "learner-1",
        cohortIdsForLearner: ["cohort-1"],
        at: new Date("2026-12-30T00:00:00.000Z"),
      }),
    ).toEqual({ allowed: true, reason: "allowed" });
  });

  it("blocks new starts after the deadline but allows started learners to continue", () => {
    const afterDue = new Date("2027-01-02T00:00:00.000Z");
    expect(
      evaluateAssignmentAccess({
        assignment: published,
        learnerUserId: "learner-1",
        cohortIdsForLearner: ["cohort-1"],
        at: afterDue,
      }),
    ).toEqual({ allowed: false, reason: "past_deadline" });
    expect(
      evaluateAssignmentAccess({
        assignment: published,
        learnerUserId: "learner-1",
        cohortIdsForLearner: ["cohort-1"],
        at: afterDue,
        startedBeforeDeadline: true,
      }),
    ).toEqual({ allowed: true, reason: "allowed" });
    expect(classifyAssignmentTimeliness(published, afterDue)).toBe("past_due");
  });
});

describe("Kolkata date-only deadlines", () => {
  it("treats a date-only deadline as inclusive through the end of the day in IST", () => {
    const start = kolkataDateOnlyStart("2027-01-15");
    const end = kolkataDateOnlyEndInclusive("2027-01-15");
    expect(start.toISOString()).toBe("2027-01-14T18:30:00.000Z");
    expect(end.toISOString()).toBe("2027-01-15T18:29:59.999Z");
    expect(formatKolkataDateTime(new Date(end.getTime() - 1))).toBe(
      "2027-01-15 23:59 IST (Asia/Kolkata)",
    );
  });
});

function fakeLifecycleDependencies(assignment: ReturnType<typeof draft>) {
  const store = { current: assignment };
  const audit = {
    record: vi.fn(
      async (_entry: {
        actorUserId: string;
        organizationId: string;
        action: string;
        resourceType: string;
        resourceId: string;
        outcome: "success" | "denied" | "failure";
        reason: string;
      }) => undefined,
    ),
  };
  const resources = {
    listAssignableResources: vi.fn(async () => []),
    resolveAssignableResource: vi.fn(async () => ({
      available: true,
      title: "Course",
    })),
  };
  const curricula = {
    ensureInstitutionalEnrolment: vi.fn(async () => "created" as const),
    listProvisionedLearners: vi.fn(async () => [] as string[]),
    revokeAssignmentAccess: vi.fn(async () => true),
  };
  const examinations = {
    ensureParticipation: vi.fn(async () => "existing" as const),
    listParticipatingLearners: vi.fn(async () => [] as string[]),
    revokeParticipation: vi.fn(async () => true),
  };
  const memberships = [
    createOrganizationMembership({
      id: "member-learner",
      organizationId: "org-1",
      userId: "learner-1",
      roles: ["learner"],
      joinedAt: at,
    }),
  ];
  const assignments = {
    create: vi.fn(async () => undefined),
    findByIdForTenant: vi.fn(async () => store.current),
    listForTenant: vi.fn(async () => [store.current]),
    updateForTenant: vi.fn(
      async (input: { assignment: typeof store.current }) => {
        store.current = input.assignment;
        return true;
      },
    ),
    cancelForTenant: vi.fn(async () => true),
  };
  return {
    store,
    deps: {
      assignments,
      participation: {
        assignments,
        memberships: {
          listForOrganization: vi.fn(async () => memberships),
          findActiveInOrganization: vi.fn(async () => memberships[0]),
        },
        cohortMemberships: {
          listUsersByCohort: vi.fn(async () => ({
            "cohort-1": ["learner-1", "learner-1", "non-member"],
          })),
          listCohortsForUser: vi.fn(async () => ["cohort-1"]),
        },
        curricula,
        examinations,
      },
      resources,
      audit,
      newId: () => "assignment-1",
      now: () => at,
    },
    audit,
    curricula,
    exams: examinations,
  };
}

describe("assignment commands", () => {
  const owner = createOrganizationMembership({
    id: "member-owner",
    organizationId: "org-1",
    userId: "owner-1",
    roles: ["owner"],
    joinedAt: at,
  });
  const teacher = createOrganizationMembership({
    id: "member-teacher",
    organizationId: "org-1",
    userId: "teacher-1",
    roles: ["teacher"],
    joinedAt: at,
  });

  it("creates a draft and denies roles without assignment management", async () => {
    const { deps, audit } = fakeLifecycleDependencies(draft());
    const created = await createDraftAssignmentCommand(
      {
        organizationId: "org-1",
        actorUserId: "owner-1",
        actor: owner,
        draft: {
          title: "Term assignment",
          description: "",
          resource,
          cohortIds: ["cohort-1"],
          availableFrom: null,
          dueAt: null,
          attemptLimit: null,
        },
      },
      deps,
    );
    expect(created.ok).toBe(true);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "organization.assignment.created" }),
    );
    const denied = await createDraftAssignmentCommand(
      {
        organizationId: "org-1",
        actorUserId: "teacher-1",
        actor: teacher,
        draft: {
          title: "Denied",
          description: "",
          resource,
          cohortIds: ["cohort-1"],
          availableFrom: null,
          dueAt: null,
          attemptLimit: null,
        },
      },
      deps,
    );
    expect(denied).toEqual({ ok: false, error: "forbidden" });
  });

  it("publishes idempotently, provisions deduplicated learners and audits once", async () => {
    const { deps, store, audit, curricula } = fakeLifecycleDependencies(
      draft(),
    );
    const published = await publishAssignmentCommand(
      {
        organizationId: "org-1",
        assignmentId: "assignment-1",
        actorUserId: "owner-1",
        actor: owner,
      },
      deps,
    );
    expect(published.ok).toBe(true);
    expect(store.current.status).toBe("published");
    // "non-member" is filtered out; duplicate cohort membership is deduplicated.
    expect(curricula.ensureInstitutionalEnrolment).toHaveBeenCalledTimes(1);
    expect(curricula.ensureInstitutionalEnrolment).toHaveBeenCalledWith(
      expect.objectContaining({
        learnerUserId: "learner-1",
        assignmentId: "assignment-1",
        organizationId: "org-1",
      }),
    );
    const publishes = audit.record.mock.calls.filter(
      (call) => call[0].action === "organization.assignment.published",
    );
    expect(publishes).toHaveLength(1);
    const retry = await publishAssignmentCommand(
      {
        organizationId: "org-1",
        assignmentId: "assignment-1",
        actorUserId: "owner-1",
        actor: owner,
      },
      deps,
    );
    expect(retry.ok).toBe(true);
    expect(
      audit.record.mock.calls.filter(
        (call) => call[0].action === "organization.assignment.published",
      ),
    ).toHaveLength(1);
  });

  it("cancels a published assignment, revokes examination participation and keeps the audit trail", async () => {
    const examDraft = publishOrganizationAssignment(
      draft({ resource: examResource }),
      at,
    ).assignment;
    const { deps, store, audit, exams } = fakeLifecycleDependencies(examDraft);
    exams.listParticipatingLearners.mockResolvedValue([
      "learner-1",
      "learner-2",
    ]);
    const result = await cancelAssignmentCommand(
      {
        organizationId: "org-1",
        assignmentId: "assignment-1",
        actorUserId: "owner-1",
        actor: owner,
      },
      deps,
    );
    expect(result.ok).toBe(true);
    expect(store.current.status).toBe("cancelled");
    expect(exams.revokeParticipation).toHaveBeenCalledTimes(2);
    expect(
      audit.record.mock.calls.some(
        (call) => call[0].action === "organization.assignment.cancelled",
      ),
    ).toBe(true);
  });
});
