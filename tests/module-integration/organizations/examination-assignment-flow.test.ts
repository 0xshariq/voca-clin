import { describe, expect, it, vi } from "vitest";
import {
  type Access,
  type Attempt,
  ExamError,
  engine,
  type InstitutionAttemptCaps,
} from "@/server/modules/examinations";
import { fixture } from "../../fixtures/examination";
import { createDraftAssignmentCommand } from "./assignment-flow-fixtures";

describe("private institutional examination assignment", () => {
  it("provisions assignment participation without starting an attempt", async () => {
    const flow = await createDraftAssignmentCommand({
      title: "Private examination",
      kind: "examinations",
    });
    const before = flow.examParticipation();
    expect(before).toEqual([]);
    await flow.publish();
    expect(flow.examParticipation()).toEqual([
      "assignment-id:learner-1",
      "assignment-id:learner-2",
    ]);
    // Publication never creates an examination attempt record.
    expect(
      flow.auditRecords().some((entry) => entry.action.includes("attempt")),
    ).toBe(false);
  });

  function institutionalEngine(options: {
    caps: InstitutionAttemptCaps | null;
    attempts?: number;
    now?: number;
  }) {
    const { exam, version } = fixture();
    exam.owner = { kind: "institution", id: "org-1" };
    version.owner = { kind: "institution", id: "org-1" };
    const inserted: Attempt[] = [];
    let count = options.attempts ?? 0;
    const repo = {
      newPlatformId: () => crypto.randomUUID(),
      remember: vi.fn(async () => undefined),
      get: async () => exam,
      version: async () => version,
      write: vi.fn(async () => undefined),
      attempt: async () => null,
      replay: async () => null,
      active: vi.fn(async () => null),
      count: vi.fn(async () => count),
      insert: async (attempt: Attempt) => {
        inserted.push(attempt);
        count += 1;
      },
      replace: vi.fn(async () => undefined),
    };
    const policy: Access = {
      loss: async () => null,
      author: async () => false,
      eligible: async () => false,
      publish: async () => false,
      framework: async () => false,
      institutional: async () => options.caps,
    };
    return {
      service: engine(repo, "learner-1", policy, () => options.now ?? 1000),
      inserted,
      repo,
      version,
    };
  }

  const caps: InstitutionAttemptCaps = {
    organizationId: "org-1",
    assignmentId: "assignment-1",
    attemptLimit: 1,
    deadlineAt: 5000000,
  };

  it("uses the institutional context and records the assignment reference", async () => {
    const { service, inserted, version } = institutionalEngine({ caps });
    await service.begin("exam", "request-1");
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      context: "institution:org-1",
      assignmentId: "assignment-1",
      learner: "learner-1",
      version: version.version,
    });
  });

  it("applies the stricter of the assignment attempt limit and the examination limit", async () => {
    const first = institutionalEngine({ caps });
    await first.service.begin("exam", "request-1");
    await expect(first.service.begin("exam", "request-2")).rejects.toThrow(
      /No attempts remain/i,
    );
    // A failing limit check never inserts another attempt.
    expect(first.inserted).toHaveLength(1);
  });

  it("uses the earliest of the duration deadline and the assignment deadline", async () => {
    const durationFirst = institutionalEngine({ caps });
    await durationFirst.service.begin("exam", "request-1");
    // Fixture examination duration is 1 minute from now=1000.
    expect(durationFirst.inserted[0].deadline).toBe(61000);

    const assignmentFirst = institutionalEngine({
      caps: { ...caps, deadlineAt: 2000 },
    });
    await assignmentFirst.service.begin("exam", "request-1");
    expect(assignmentFirst.inserted[0].deadline).toBe(2000);
  });

  it("refuses to start when no assignment authorization applies", async () => {
    const { service, inserted } = institutionalEngine({ caps: null });
    await expect(service.begin("exam", "request-1")).rejects.toBeInstanceOf(
      ExamError,
    );
    expect(inserted).toHaveLength(0);
  });
});
