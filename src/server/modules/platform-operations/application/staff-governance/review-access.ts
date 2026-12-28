import { randomUUID } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  AccessReviewInvariantError,
  type AccessReviewQuarter,
  addAccessReviewCorrectiveAction,
  completeStaffAccessReview,
  createStaffAccessReview,
  recordAccessReviewFindings,
  type StaffAccessReview,
} from "../../domain/staff-governance/access-review";
import type { StaffGovernanceDependencies } from "./manage-staff";
import { resolveStaffCapabilities } from "./staff-capabilities";

async function authorize(
  actorUserId: string,
  dependencies: StaffGovernanceDependencies,
) {
  const resolved = await resolveStaffCapabilities(actorUserId, {
    staff: dependencies.repository,
    catalog: dependencies.catalog,
    at: dependencies.now?.(),
  });
  if (!resolved.capabilityCodes.includes("access_review.manage")) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "The actor is not authorized to manage staff access reviews.",
    );
  }
  return resolved;
}

function mapError(error: unknown): never {
  if (error instanceof AccessReviewInvariantError) {
    throw new ApplicationError(applicationErrorCodes.validation, error.message);
  }
  throw error;
}

export async function openStaffAccessReview(
  input: Readonly<{
    title: string;
    periodQuarter: AccessReviewQuarter;
    periodYear: number;
    dueAt: Date | null;
    actorUserId: string;
  }>,
  dependencies: StaffGovernanceDependencies,
): Promise<StaffAccessReview> {
  await authorize(input.actorUserId, dependencies);
  const staff = await dependencies.repository.listStaff();
  let review: StaffAccessReview;
  try {
    review = createStaffAccessReview({
      id: randomUUID(),
      title: input.title,
      periodQuarter: input.periodQuarter,
      periodYear: input.periodYear,
      openedByUserId: input.actorUserId,
      openedAt: dependencies.now?.() ?? new Date(),
      dueAt: input.dueAt,
      reviewedStaffUserIds: staff.map((member) => member.userId),
    });
  } catch (error) {
    mapError(error);
  }
  await dependencies.repository.insertAccessReview(review);
  return review;
}

async function loadReview(
  reviewId: string,
  dependencies: StaffGovernanceDependencies,
) {
  const review = await dependencies.repository.findAccessReview(reviewId);
  if (!review) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The access review was not found.",
    );
  }
  return review;
}

async function saveReview(
  review: StaffAccessReview,
  expectedRevision: number,
  dependencies: StaffGovernanceDependencies,
) {
  const saved = await dependencies.repository.updateAccessReview(
    review,
    expectedRevision,
  );
  if (!saved) {
    throw new ApplicationError(
      applicationErrorCodes.conflict,
      "The access review changed while it was updated.",
    );
  }
  return review;
}

export async function recordStaffAccessReviewFindings(
  input: Readonly<{
    reviewId: string;
    findings: string;
    actorUserId: string;
  }>,
  dependencies: StaffGovernanceDependencies,
): Promise<StaffAccessReview> {
  await authorize(input.actorUserId, dependencies);
  const review = await loadReview(input.reviewId, dependencies);
  let updated: StaffAccessReview;
  try {
    updated = recordAccessReviewFindings(review, {
      findings: input.findings,
      at: dependencies.now?.() ?? new Date(),
      recordedByUserId: input.actorUserId,
    });
  } catch (error) {
    mapError(error);
  }
  return saveReview(updated, review.revision, dependencies);
}

export async function addStaffAccessReviewCorrectiveAction(
  input: Readonly<{
    reviewId: string;
    description: string;
    actorUserId: string;
  }>,
  dependencies: StaffGovernanceDependencies,
): Promise<StaffAccessReview> {
  await authorize(input.actorUserId, dependencies);
  const review = await loadReview(input.reviewId, dependencies);
  let updated: StaffAccessReview;
  try {
    updated = addAccessReviewCorrectiveAction(review, {
      id: randomUUID(),
      description: input.description,
      at: dependencies.now?.() ?? new Date(),
      recordedByUserId: input.actorUserId,
    });
  } catch (error) {
    mapError(error);
  }
  return saveReview(updated, review.revision, dependencies);
}

export async function completeStaffAccessReviewById(
  input: Readonly<{ reviewId: string; actorUserId: string }>,
  dependencies: StaffGovernanceDependencies,
): Promise<StaffAccessReview> {
  await authorize(input.actorUserId, dependencies);
  const review = await loadReview(input.reviewId, dependencies);
  let updated: StaffAccessReview;
  try {
    updated = completeStaffAccessReview(review, {
      at: dependencies.now?.() ?? new Date(),
      completedByUserId: input.actorUserId,
    });
  } catch (error) {
    mapError(error);
  }
  return saveReview(updated, review.revision, dependencies);
}
