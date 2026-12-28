export const accessReviewQuarters = ["Q1", "Q2", "Q3", "Q4"] as const;
export type AccessReviewQuarter = (typeof accessReviewQuarters)[number];
export const accessReviewStatuses = ["open", "completed"] as const;
export type AccessReviewStatus = (typeof accessReviewStatuses)[number];
export const correctiveActionStatuses = [
  "recorded",
  "in-progress",
  "completed",
] as const;
export type CorrectiveActionStatus = (typeof correctiveActionStatuses)[number];

export type AccessReviewCorrectiveAction = Readonly<{
  id: string;
  description: string;
  status: CorrectiveActionStatus;
  recordedAt: Date;
  recordedByUserId: string;
}>;

export type StaffAccessReview = Readonly<{
  id: string;
  title: string;
  periodQuarter: AccessReviewQuarter;
  periodYear: number;
  status: AccessReviewStatus;
  openedByUserId: string;
  openedAt: Date;
  dueAt: Date | null;
  completedAt: Date | null;
  reviewedStaffUserIds: readonly string[];
  findings: string | null;
  correctiveActions: readonly AccessReviewCorrectiveAction[];
  revision: number;
}>;

export class AccessReviewInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccessReviewInvariantError";
  }
}

export function createStaffAccessReview(
  input: Readonly<{
    id: string;
    title: string;
    periodQuarter: AccessReviewQuarter;
    periodYear: number;
    openedByUserId: string;
    openedAt: Date;
    dueAt: Date | null;
    reviewedStaffUserIds: readonly string[];
  }>,
): StaffAccessReview {
  if (!input.id.trim() || !input.openedByUserId.trim()) {
    throw new AccessReviewInvariantError(
      "An access review requires identifiers and an opener.",
    );
  }
  if (!input.title.trim() || input.title.length > 160) {
    throw new AccessReviewInvariantError(
      "An access review requires a bounded title.",
    );
  }
  if (!accessReviewQuarters.includes(input.periodQuarter)) {
    throw new AccessReviewInvariantError(
      "An access review requires an approved quarter.",
    );
  }
  if (
    !Number.isInteger(input.periodYear) ||
    input.periodYear < 2026 ||
    input.periodYear > 2100
  ) {
    throw new AccessReviewInvariantError(
      "An access review requires a valid review year.",
    );
  }
  if (Number.isNaN(input.openedAt.getTime())) {
    throw new AccessReviewInvariantError(
      "An access review requires a valid opening time.",
    );
  }
  if (
    input.dueAt !== null &&
    (Number.isNaN(input.dueAt.getTime()) ||
      input.dueAt.getTime() <= input.openedAt.getTime())
  ) {
    throw new AccessReviewInvariantError(
      "An access review due date must follow its opening time.",
    );
  }
  return Object.freeze({
    id: input.id,
    title: input.title.trim(),
    periodQuarter: input.periodQuarter,
    periodYear: input.periodYear,
    status: "open" as const,
    openedByUserId: input.openedByUserId,
    openedAt: new Date(input.openedAt.getTime()),
    dueAt: input.dueAt === null ? null : new Date(input.dueAt.getTime()),
    completedAt: null,
    reviewedStaffUserIds: Object.freeze([
      ...new Set(input.reviewedStaffUserIds),
    ]),
    findings: null,
    correctiveActions: Object.freeze([]),
    revision: 1,
  });
}

export function recordAccessReviewFindings(
  review: StaffAccessReview,
  input: Readonly<{ findings: string; at: Date; recordedByUserId: string }>,
): StaffAccessReview {
  if (!input.findings.trim() || input.findings.length > 4000) {
    throw new AccessReviewInvariantError(
      "Access review findings must be documented and bounded.",
    );
  }
  if (Number.isNaN(input.at.getTime())) {
    throw new AccessReviewInvariantError("A valid review time is required.");
  }
  return Object.freeze({
    ...review,
    findings: input.findings.trim(),
    revision: review.revision + 1,
  });
}

export function addAccessReviewCorrectiveAction(
  review: StaffAccessReview,
  input: Readonly<{
    id: string;
    description: string;
    at: Date;
    recordedByUserId: string;
  }>,
): StaffAccessReview {
  if (!input.description.trim() || input.description.length > 1000) {
    throw new AccessReviewInvariantError(
      "A corrective action requires a bounded description.",
    );
  }
  if (review.correctiveActions.some((action) => action.id === input.id)) {
    throw new AccessReviewInvariantError(
      "The corrective action already exists on this review.",
    );
  }
  return Object.freeze({
    ...review,
    correctiveActions: Object.freeze([
      ...review.correctiveActions,
      Object.freeze({
        id: input.id,
        description: input.description.trim(),
        status: "recorded" as const,
        recordedAt: new Date(input.at.getTime()),
        recordedByUserId: input.recordedByUserId,
      }),
    ]),
    revision: review.revision + 1,
  });
}

export function completeStaffAccessReview(
  review: StaffAccessReview,
  input: Readonly<{ at: Date; completedByUserId: string }>,
): StaffAccessReview {
  if (review.status === "completed") {
    throw new AccessReviewInvariantError(
      "The access review is already complete.",
    );
  }
  if (!review.findings?.trim()) {
    throw new AccessReviewInvariantError(
      "An access review requires recorded findings before completion.",
    );
  }
  return Object.freeze({
    ...review,
    status: "completed" as const,
    completedAt: new Date(input.at.getTime()),
    revision: review.revision + 1,
  });
}

/**
 * Overdue reviews are surfaced as an outstanding governance item. They never
 * automatically revoke otherwise valid access; explicit restrictions,
 * revocations and grant expiry are what remove access at evaluation time.
 */
export function accessReviewIsOverdue(
  review: StaffAccessReview,
  now: Date,
): boolean {
  return (
    review.status === "open" &&
    review.dueAt !== null &&
    now.getTime() > review.dueAt.getTime()
  );
}
