export type LearningEnrolmentContext =
  | Readonly<{ kind: "personal" }>
  | Readonly<{
      kind: "institutional";
      organizationId: string;
      assignmentId: null;
    }>
  | Readonly<{
      kind: "institutional";
      organizationId: string;
      assignmentId: string;
    }>;

export type LearningEnrolmentStatus = "active" | "completed" | "withdrawn";

export type LearningEnrolment = Readonly<{
  id: string;
  learnerUserId: string;
  curriculumId: string;
  curriculumVersion: number;
  learningGoalId: string | null;
  context: LearningEnrolmentContext;
  status: LearningEnrolmentStatus;
  revision: number;
  enrolledAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
  withdrawnAt: Date | null;
  withdrawnByUserId: string | null;
}>;

export class LearningEnrolmentInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LearningEnrolmentInvariantError";
  }
}

export class LearningEnrolmentConflictError extends Error {
  constructor() {
    super("The active enrollment changed. Reload and retry.");
    this.name = "LearningEnrolmentConflictError";
  }
}

export function createLearningEnrolment(
  input: Readonly<{
    id: string;
    learnerUserId: string;
    curriculumId: string;
    curriculumVersion: number;
    learningGoalId?: string | null;
    context: LearningEnrolmentContext;
    at: Date;
  }>,
): LearningEnrolment {
  assertDate(input.at);
  if (
    !Number.isSafeInteger(input.curriculumVersion) ||
    input.curriculumVersion < 1
  ) {
    throw new LearningEnrolmentInvariantError(
      "Curriculum version must be a positive integer.",
    );
  }

  const context = normalizeContext(input.context);
  return Object.freeze({
    id: requireIdentifier(input.id, "Enrolment ID"),
    learnerUserId: requireIdentifier(input.learnerUserId, "Learner ID"),
    curriculumId: requireIdentifier(input.curriculumId, "Curriculum ID"),
    curriculumVersion: input.curriculumVersion,
    learningGoalId:
      input.learningGoalId == null
        ? null
        : requireIdentifier(input.learningGoalId, "Learning goal ID"),
    context,
    status: "active",
    revision: 0,
    enrolledAt: input.at,
    updatedAt: input.at,
    completedAt: null,
    withdrawnAt: null,
    withdrawnByUserId: null,
  });
}

export function withdrawLearningEnrolment(
  enrolment: LearningEnrolment,
  input: Readonly<{
    actorUserId: string;
    policy: "personal" | "optional_institutional";
    at: Date;
  }>,
): LearningEnrolment {
  assertActive(enrolment);
  assertDate(input.at);
  const actorUserId = requireIdentifier(input.actorUserId, "Actor ID");
  if (
    (enrolment.context.kind === "personal" && input.policy !== "personal") ||
    (enrolment.context.kind === "institutional" &&
      (enrolment.context.assignmentId !== null ||
        input.policy !== "optional_institutional"))
  ) {
    throw new LearningEnrolmentInvariantError(
      "Withdrawal is not permitted for this enrolment context.",
    );
  }
  if (actorUserId !== enrolment.learnerUserId) {
    throw new LearningEnrolmentInvariantError(
      "Only the enrolled learner may withdraw this enrolment.",
    );
  }

  return Object.freeze({
    ...enrolment,
    status: "withdrawn",
    revision: enrolment.revision + 1,
    updatedAt: input.at,
    withdrawnAt: input.at,
    withdrawnByUserId: actorUserId,
  });
}

export function completeLearningEnrolment(
  enrolment: LearningEnrolment,
  input: Readonly<{ at: Date }>,
): LearningEnrolment {
  assertActive(enrolment);
  assertDate(input.at);
  if (
    enrolment.context.kind === "institutional" &&
    enrolment.context.assignmentId === null
  ) {
    throw new LearningEnrolmentInvariantError(
      "An institutional enrolment without an assignment cannot complete.",
    );
  }
  if (input.at.getTime() < enrolment.enrolledAt.getTime()) {
    throw new LearningEnrolmentInvariantError(
      "Completion date cannot precede enrollment.",
    );
  }

  return Object.freeze({
    ...enrolment,
    status: "completed",
    revision: enrolment.revision + 1,
    updatedAt: input.at,
    completedAt: input.at,
  });
}

function normalizeContext(
  context: LearningEnrolmentContext,
): LearningEnrolmentContext {
  if (context.kind === "personal") return Object.freeze({ kind: "personal" });
  const organizationId = requireIdentifier(
    context.organizationId,
    "Organization ID",
  );
  const assignmentId =
    context.assignmentId === null
      ? null
      : requireIdentifier(context.assignmentId, "Assignment ID");
  return Object.freeze({ kind: "institutional", organizationId, assignmentId });
}

function assertActive(enrolment: LearningEnrolment): void {
  if (enrolment.status !== "active") {
    throw new LearningEnrolmentInvariantError(
      "Only active enrolments can change lifecycle status.",
    );
  }
}

function requireIdentifier(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized || normalized.length > 128) {
    throw new LearningEnrolmentInvariantError(`${label} must be valid.`);
  }
  return normalized;
}

function assertDate(date: Date): void {
  if (Number.isNaN(date.getTime())) {
    throw new LearningEnrolmentInvariantError("Enrolment date must be valid.");
  }
}
