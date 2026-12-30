import { z } from "zod";
import type { ContentReference } from "../content-record/content-record";

export const academicDomains = [
  "general-english",
  "healthcare-english",
  "nursing",
  "medicine",
] as const;
export const reviewerDomains = [...academicDomains, "content-rights"] as const;
export type ReviewerDomain = (typeof reviewerDomains)[number];
export const qualificationStatuses = [
  "pending",
  "verified",
  "rejected",
  "suspended",
  "expired",
  "revoked",
] as const;
export type QualificationStatus = (typeof qualificationStatuses)[number];
const field = z.string().trim().min(1).max(1000);
const details = z
  .object({
    id: field,
    staffId: field,
    predecessor: z
      .object({
        id: field,
        revision: z.number().int().positive(),
        operation: z.enum(["renew", "expand"]),
      })
      .optional(),
    category: z.enum(["academic", "content-rights"]),
    domains: z.array(z.enum(reviewerDomains)).min(1).max(5),
    expertise: field,
    qualifications: field,
    registration: field.optional(),
    evidence: z.array(field).min(1).max(20),
    notes: field,
    expiresAt: z.date().nullable(),
  })
  .strict();
export type ReviewerQualification = Readonly<
  z.infer<typeof details> & {
    supersededBy?: string;
    status: QualificationStatus;
    verifiedBy: string | null;
    approvedBy: string | null;
    verifiedAt: Date | null;
    revision: number;
    history: readonly {
      status: QualificationStatus;
      approvedBy?: string;
      actorId: string;
      at: Date;
      notes: string;
    }[];
  }
>;
export function createReviewerQualification(
  input: z.infer<typeof details>,
  actorId: string,
  at: Date,
): ReviewerQualification {
  const data = details.parse(input);
  if (
    new Set(data.domains).size !== data.domains.length ||
    data.domains.some(
      (domain) =>
        (domain === "content-rights") !== (data.category === "content-rights"),
    ) ||
    (data.domains.some((d) => d === "nursing" || d === "medicine") &&
      !data.registration) ||
    (data.expiresAt && data.expiresAt <= at)
  )
    throw new Error("Invalid qualification scope or validity.");
  return {
    ...data,
    status: "pending",
    verifiedBy: null,
    approvedBy: null,
    verifiedAt: null,
    revision: 1,
    history: [{ status: "pending", actorId, at, notes: data.notes }],
  };
}

export function changeQualification(
  record: ReviewerQualification,
  input: {
    status: Exclude<QualificationStatus, "pending">;
    actorId: string;
    actorStaffId: string;
    notes: string;
    at: Date;
    approvedBy?: string;
    subjectUserId: string;
  },
): ReviewerQualification {
  const { status, actorId, actorStaffId, at } = input;
  const notes = field.max(2003).parse(input.notes);
  if (actorStaffId === record.staffId || actorId === input.subjectUserId)
    throw new Error("Self-verification is prohibited.");
  if (
    (status === "verified" || status === "revoked") &&
    (!input.approvedBy ||
      input.approvedBy === actorId ||
      input.approvedBy === input.subjectUserId)
  )
    throw new Error("Independent approval required.");
  const current = qualificationStatus(record, at);
  const allowed =
    current === "pending"
      ? ["verified", "rejected", "revoked"]
      : current === "verified"
        ? ["suspended", "revoked"]
        : current === "suspended"
          ? ["revoked", "verified"]
          : [];
  if (!allowed.includes(status))
    throw new Error("Invalid qualification transition.");
  return {
    ...record,
    status,
    revision: record.revision + 1,
    approvedBy:
      status === "verified" ? (input.approvedBy ?? null) : record.approvedBy,
    verifiedBy: status === "verified" ? actorId : record.verifiedBy,
    verifiedAt: status === "verified" ? at : record.verifiedAt,
    history: [
      ...record.history,
      { status, actorId, at, notes, approvedBy: input.approvedBy },
    ],
  };
}

export function qualificationStatus(
  record: ReviewerQualification,
  at: Date,
): QualificationStatus {
  return record.supersededBy
    ? "expired"
    : record.expiresAt &&
        at >= record.expiresAt &&
        ["pending", "verified", "suspended"].includes(record.status)
      ? "expired"
      : record.status;
}

export type QualificationSnapshot = Readonly<{
  qualificationId: string;
  staffId: string;
  category: ReviewerQualification["category"];
  domains: readonly ReviewerDomain[];
  verifiedBy: string;
  approvedBy: string;
  verifiedAt: Date;
  expiresAt: Date | null;
  revision: number;
}>;
export function verifiedSnapshot(
  record: ReviewerQualification,
  staffId: string,
  domain: ReviewerDomain,
  at: Date,
): QualificationSnapshot {
  if (
    record.staffId !== staffId ||
    qualificationStatus(record, at) !== "verified" ||
    !record.approvedBy ||
    !record.verifiedBy ||
    !record.verifiedAt ||
    record.verifiedAt > at ||
    !record.domains.includes(domain) ||
    (record.category === "content-rights") !== (domain === "content-rights")
  )
    throw new Error("Current reviewer qualification required.");
  return {
    qualificationId: record.id,
    staffId,
    category: record.category,
    domains: [...record.domains],
    verifiedBy: record.verifiedBy,
    approvedBy: record.approvedBy,
    verifiedAt: record.verifiedAt,
    expiresAt: record.expiresAt,
    revision: record.revision,
  };
}

export type ExternalReviewEvidence = Readonly<{
  id: string;
  version: ContentReference;
  reviewerIdentityReference: string;
  expertise: ReviewerDomain;
  companyVerificationReference: string;
  evidenceReference: string;
  validatedByUserId: string;
  validatedAt: Date;
  qualification?: QualificationSnapshot;
}>;

export function validateSuccessor(
  previous: ReviewerQualification,
  next: ReviewerQualification,
  at: Date,
) {
  const link = next.predecessor;
  if (
    !link ||
    link.id !== previous.id ||
    link.revision !== previous.revision ||
    previous.supersededBy ||
    previous.staffId !== next.staffId ||
    previous.category !== next.category ||
    !previous.domains.every((d) => next.domains.includes(d))
  )
    throw new Error("Invalid qualification predecessor");
  if (link.operation === "renew") {
    if (
      qualificationStatus(previous, at) !== "expired" ||
      !previous.verifiedAt ||
      previous.domains.length !== next.domains.length
    )
      throw new Error("Renewal requires an expired verified scope");
  } else if (
    qualificationStatus(previous, at) !== "verified" ||
    next.domains.length <= previous.domains.length
  )
    throw new Error("Expansion requires additional expertise");
}
