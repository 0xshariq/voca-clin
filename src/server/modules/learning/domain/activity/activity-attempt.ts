import {
  type ActivityContent,
  type ActivityType,
  activityTypeSchema,
} from "./activity-content";
import {
  type ActivityResponse,
  activityResponseSchema,
} from "./activity-response";

export type ActivityAttemptStatus = "in_progress" | "completed";

export type ActivityAttempt = Readonly<{
  id: string;
  learnerUserId: string;
  activityId: string;
  activityVersion: number;
  publishedVersionId: string;
  activityType: ActivityType;
  learningEnrolmentId: string | null;
  organizationAssignmentId: string | null;
  idempotencyKey: string;
  status: ActivityAttemptStatus;
  response: ActivityResponse | null;
  revision: number;
  startedAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
}>;

export class ActivityAttemptInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActivityAttemptInvariantError";
  }
}

export class ActivityAttemptConflictError extends Error {
  constructor(message = "The activity attempt has changed. Reload and retry.") {
    super(message);
    this.name = "ActivityAttemptConflictError";
  }
}

export function createActivityAttempt(
  input: Readonly<{
    id: string;
    learnerUserId: string;
    activity: Pick<ActivityContent, "id" | "version" | "type">;
    publishedVersionId: string;
    learningEnrolmentId?: string | null;
    organizationAssignmentId?: string | null;
    idempotencyKey: string;
    at: Date;
  }>,
): ActivityAttempt {
  const id = requireIdentifier(input.id, "Attempt ID");
  const learnerUserId = requireIdentifier(input.learnerUserId, "Learner ID");
  const idempotencyKey = requireIdentifier(
    input.idempotencyKey,
    "Idempotency key",
  );
  const activityType = activityTypeSchema.parse(input.activity.type);
  if (
    !Number.isSafeInteger(input.activity.version) ||
    input.activity.version < 1
  ) {
    throw new ActivityAttemptInvariantError(
      "Activity version must be a positive integer.",
    );
  }
  assertValidDate(input.at);

  return Object.freeze({
    id,
    learnerUserId,
    activityId: requireIdentifier(input.activity.id, "Activity ID"),
    activityVersion: input.activity.version,
    publishedVersionId: requireIdentifier(
      input.publishedVersionId,
      "Published content version ID",
    ),
    activityType,
    learningEnrolmentId: normalizeOptionalIdentifier(
      input.learningEnrolmentId,
      "Learning enrolment ID",
    ),
    organizationAssignmentId: normalizeOptionalIdentifier(
      input.organizationAssignmentId,
      "Organization assignment ID",
    ),
    idempotencyKey,
    status: "in_progress",
    response: null,
    revision: 0,
    startedAt: input.at,
    updatedAt: input.at,
    completedAt: null,
  });
}

export function saveActivityResponse(
  attempt: ActivityAttempt,
  input: Readonly<{
    response: unknown;
    expectedRevision: number;
    at: Date;
  }>,
): ActivityAttempt {
  assertInProgress(attempt);
  assertExpectedRevision(attempt, input.expectedRevision);
  assertValidDate(input.at);

  const response = activityResponseSchema.parse(input.response);
  if (response.type !== attempt.activityType) {
    throw new ActivityAttemptInvariantError(
      "Response type must match the activity type.",
    );
  }

  return Object.freeze({
    ...attempt,
    response,
    revision: attempt.revision + 1,
    updatedAt: input.at,
  });
}

export function completeActivityAttempt(
  attempt: ActivityAttempt,
  input: Readonly<{
    expectedRevision: number;
    at: Date;
    activity: ActivityContent;
  }>,
): ActivityAttempt {
  if (attempt.status === "completed") return attempt;
  assertExpectedRevision(attempt, input.expectedRevision);
  assertValidDate(input.at);

  if (
    input.activity.id !== attempt.activityId ||
    input.activity.version !== attempt.activityVersion ||
    input.activity.type !== attempt.activityType
  ) {
    throw new ActivityAttemptInvariantError(
      "The activity must match the version captured by the attempt.",
    );
  }

  if (!isActivityResponseComplete(input.activity, attempt.response)) {
    throw new ActivityAttemptInvariantError(
      "The activity response is incomplete.",
    );
  }

  return Object.freeze({
    ...attempt,
    status: "completed",
    revision: attempt.revision + 1,
    updatedAt: input.at,
    completedAt: input.at,
  });
}

export function isActivityResponseComplete(
  activity: ActivityContent,
  response: ActivityResponse | null,
): boolean {
  switch (activity.type) {
    case "reading":
    case "listening":
    case "video":
    case "speaking_practice":
      return response === null;
    case "single_choice":
      return (
        response?.type === "single_choice" &&
        isActivityResponseValidForActivity(activity, response)
      );
    case "multiple_choice":
      return (
        response?.type === "multiple_choice" &&
        response.selectedOptionIds.length > 0 &&
        responseMatchesActivity(activity, response)
      );
    case "true_false":
      return (
        response?.type === "true_false" &&
        isActivityResponseValidForActivity(activity, response)
      );
    case "fill_in_the_blank":
      return (
        response?.type === "fill_in_the_blank" &&
        responseMatchesActivity(activity, response) &&
        response.answers.length ===
          activity.payload.prompt.filter((segment) => segment.type === "blank")
            .length &&
        response.answers.every(
          ({ response: answer }) => answer.trim().length > 0,
        )
      );
    case "matching":
      return (
        response?.type === "matching" &&
        responseMatchesActivity(activity, response) &&
        response.pairs.length === activity.payload.leftItems.length
      );
    case "ordering":
      return (
        response?.type === "ordering" &&
        responseMatchesActivity(activity, response) &&
        response.orderedItemIds.length === activity.payload.items.length
      );
    case "short_answer":
      return (
        response?.type === "short_answer" &&
        isActivityResponseValidForActivity(activity, response) &&
        response.text.trim().length > 0 &&
        response.text.trim().length >=
          (activity.payload.responseConstraints?.minLength ?? 0)
      );
    case "extended_response":
      return (
        response?.type === "extended_response" &&
        isActivityResponseValidForActivity(activity, response) &&
        response.text.trim().length > 0 &&
        response.text.trim().length >=
          (activity.payload.responseConstraints?.minLength ?? 0)
      );
  }
}

export function isActivityResponseValidForActivity(
  activity: ActivityContent,
  response: ActivityResponse,
): boolean {
  if (!responseMatchesActivity(activity, response)) return false;
  if (activity.type === "short_answer" && response.type === "short_answer") {
    return (
      response.text.length <=
      (activity.payload.responseConstraints?.maxLength ?? 50_000)
    );
  }
  if (
    activity.type === "extended_response" &&
    response.type === "extended_response"
  ) {
    return (
      response.text.length <=
      (activity.payload.responseConstraints?.maxLength ?? 50_000)
    );
  }
  return true;
}

function responseMatchesActivity(
  activity: ActivityContent,
  response: ActivityResponse,
): boolean {
  switch (response.type) {
    case "single_choice":
    case "multiple_choice": {
      if (
        activity.type !== "single_choice" &&
        activity.type !== "multiple_choice"
      ) {
        return false;
      }
      const optionIds = new Set(activity.payload.options.map(({ id }) => id));
      return response.type === "single_choice"
        ? optionIds.has(response.selectedOptionId)
        : response.selectedOptionIds.every((id) => optionIds.has(id));
    }
    case "true_false":
      return activity.type === "true_false";
    case "fill_in_the_blank": {
      if (activity.type !== "fill_in_the_blank") return false;
      const blankIds = new Set(
        activity.payload.prompt
          .filter((segment) => segment.type === "blank")
          .map((segment) => segment.id),
      );
      return response.answers.every(({ blankId }) => blankIds.has(blankId));
    }
    case "matching": {
      if (activity.type !== "matching") return false;
      const leftIds = new Set(activity.payload.leftItems.map(({ id }) => id));
      const rightIds = new Set(activity.payload.rightItems.map(({ id }) => id));
      return response.pairs.every(
        ({ leftId, rightId }) => leftIds.has(leftId) && rightIds.has(rightId),
      );
    }
    case "ordering": {
      if (activity.type !== "ordering") return false;
      const itemIds = new Set(activity.payload.items.map(({ id }) => id));
      return response.orderedItemIds.every((id) => itemIds.has(id));
    }
    case "short_answer":
      return activity.type === "short_answer";
    case "extended_response":
      return activity.type === "extended_response";
  }
}

function assertInProgress(attempt: ActivityAttempt): void {
  if (attempt.status !== "in_progress") {
    throw new ActivityAttemptConflictError(
      "A completed activity attempt cannot be changed.",
    );
  }
}

function assertExpectedRevision(
  attempt: ActivityAttempt,
  expectedRevision: number,
): void {
  if (expectedRevision !== attempt.revision) {
    throw new ActivityAttemptConflictError();
  }
}

function requireIdentifier(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized || normalized.length > 128) {
    throw new ActivityAttemptInvariantError(`${label} must be valid.`);
  }
  return normalized;
}

function normalizeOptionalIdentifier(
  value: string | null | undefined,
  label: string,
): string | null {
  return value == null ? null : requireIdentifier(value, label);
}

function assertValidDate(date: Date): void {
  if (Number.isNaN(date.getTime())) {
    throw new ActivityAttemptInvariantError("Attempt timestamp must be valid.");
  }
}
