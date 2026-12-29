import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import "server-only";

import type { ClientSession, Db, Document } from "mongodb";
import type { StaffAccessReview } from "../../../domain/staff-governance/access-review";
import type {
  PermissionGrant,
  PermissionRestriction,
  ScopedPermission,
} from "../../../domain/staff-governance/effective-permissions";
import type {
  StaffIndividualGrant,
  StaffIndividualRestriction,
} from "../../../domain/staff-governance/individual-grant";
import type { StaffInvitation } from "../../../domain/staff-governance/staff-invitation";
import {
  createStaffMember,
  type StaffMember,
} from "../../../domain/staff-governance/staff-member";
import type {
  StaffRole,
  StaffStatus,
} from "../../../domain/staff-governance/staff-role";
import type { StaffGovernanceRepository } from "../../../ports/staff-governance-repository";

export const staffMembersCollection = "vc_staff_members";
export const staffGrantsCollection = "vc_staff_permission_grants";
export const staffRestrictionsCollection = "vc_staff_permission_restrictions";
export const staffInvitationsCollection = noticeSources.staffInvitation;
export const staffAccessReviewsCollection = "vc_staff_access_reviews";

type StaffDocument = Document & {
  _id: string;
  userId: string;
  status: StaffStatus;
  roles: StaffRole[];
  createdAt: Date;
  updatedAt: Date;
};
type PermissionDocument = Document &
  ScopedPermission & {
    _id: string;
    expiresAt: Date | null;
    userId: string;
  };
type GrantDocument = Document & StaffIndividualGrant & { _id: string };
type RestrictionDocument = Document &
  StaffIndividualRestriction & { _id: string };
type InvitationDocument = Document & StaffInvitation & { _id: string };
type AccessReviewDocument = Document & StaffAccessReview & { _id: string };

export class StaffMongoRepository implements StaffGovernanceRepository {
  constructor(
    private readonly database: Db,
    private readonly session?: ClientSession,
  ) {}

  async findByUserId(userId: string): Promise<StaffMember | null> {
    const document = await this.database
      .collection<StaffDocument>(staffMembersCollection)
      .findOne({ userId }, { session: this.session });
    if (!document) return null;
    return toStaffMember(document);
  }

  async findStaffById(id: string): Promise<StaffMember | null> {
    const document = await this.database
      .collection<StaffDocument>(staffMembersCollection)
      .findOne({ _id: id }, { session: this.session });
    if (!document) return null;
    return toStaffMember(document);
  }

  async listStaff(): Promise<readonly StaffMember[]> {
    const documents = await this.database
      .collection<StaffDocument>(staffMembersCollection)
      .find({}, { session: this.session })
      .sort({ createdAt: 1 })
      .toArray();
    return documents.map(toStaffMember);
  }

  async insertStaffMember(member: StaffMember): Promise<void> {
    await this.database
      .collection<StaffDocument>(staffMembersCollection)
      .insertOne(
        { ...serializeStaffMember(member), _id: member.id },
        { session: this.session },
      );
  }

  async updateStaffMember(
    member: StaffMember,
    expectedUpdatedAt: Date,
  ): Promise<boolean> {
    const result = await this.database
      .collection<StaffDocument>(staffMembersCollection)
      .updateOne(
        { _id: member.id, updatedAt: expectedUpdatedAt },
        { $set: serializeStaffMember(member) },
        { session: this.session },
      );
    return result.matchedCount === 1;
  }

  async deleteStaffMember(id: string): Promise<void> {
    await this.database
      .collection<StaffDocument>(staffMembersCollection)
      .deleteOne({ _id: id }, { session: this.session });
  }

  async countActiveStaffWithRole(role: StaffRole): Promise<number> {
    return this.database
      .collection<StaffDocument>(staffMembersCollection)
      .countDocuments(
        { status: "active", roles: role },
        { session: this.session },
      );
  }

  async listGrants(userId: string): Promise<readonly PermissionGrant[]> {
    const documents = await this.database
      .collection<GrantDocument>(staffGrantsCollection)
      .find({ userId, revokedAt: null }, { session: this.session })
      .toArray();
    return documents.map((document) => ({
      code: document.code,
      scope: document.scope,
      capability: document.capability,
      expiresAt: document.expiresAt,
    }));
  }

  async listAllGrants(): Promise<readonly StaffIndividualGrant[]> {
    const documents = await this.database
      .collection<GrantDocument>(staffGrantsCollection)
      .find({}, { session: this.session })
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(toIndividualGrant);
  }

  async insertGrant(grant: StaffIndividualGrant): Promise<void> {
    await this.database
      .collection<GrantDocument>(staffGrantsCollection)
      .insertOne(
        {
          ...grant,
          _id: grant.id,
          userId: grant.userId,
          expiresAt: grant.expiresAt,
        },
        { session: this.session },
      );
  }

  async revokeGrant(
    grant: StaffIndividualGrant,
    expected: Readonly<{ revokedAt: null }>,
  ): Promise<boolean> {
    const result = await this.database
      .collection<GrantDocument>(staffGrantsCollection)
      .updateOne(
        { _id: grant.id, revokedAt: expected.revokedAt },
        {
          $set: {
            revokedAt: grant.revokedAt,
            revokedByUserId: grant.revokedByUserId,
            revokeReason: grant.revokeReason,
          },
        },
        { session: this.session },
      );
    return result.matchedCount === 1;
  }

  async listRestrictions(
    userId: string,
  ): Promise<readonly PermissionRestriction[]> {
    const documents = await this.database
      .collection<RestrictionDocument>(staffRestrictionsCollection)
      .find({ userId, liftedAt: null }, { session: this.session })
      .toArray();
    return documents.map(toPermission);
  }

  async listAllRestrictions(): Promise<readonly StaffIndividualRestriction[]> {
    const documents = await this.database
      .collection<RestrictionDocument>(staffRestrictionsCollection)
      .find({}, { session: this.session })
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(toIndividualRestriction);
  }

  async insertRestriction(
    restriction: StaffIndividualRestriction,
  ): Promise<void> {
    await this.database
      .collection<RestrictionDocument>(staffRestrictionsCollection)
      .insertOne(
        {
          ...restriction,
          _id: restriction.id,
          userId: restriction.userId,
        },
        { session: this.session },
      );
  }

  async liftRestriction(
    restriction: StaffIndividualRestriction,
    expected: Readonly<{ liftedAt: null }>,
  ): Promise<boolean> {
    const result = await this.database
      .collection<RestrictionDocument>(staffRestrictionsCollection)
      .updateOne(
        { _id: restriction.id, liftedAt: expected.liftedAt },
        {
          $set: {
            liftedAt: restriction.liftedAt,
            liftedByUserId: restriction.liftedByUserId,
          },
        },
        { session: this.session },
      );
    return result.matchedCount === 1;
  }

  async insertInvitation(invitation: StaffInvitation): Promise<void> {
    await this.database
      .collection<InvitationDocument>(staffInvitationsCollection)
      .insertOne(
        {
          ...invitation,
          _id: invitation.id,
          ...(invitation.intendedUserId
            ? { notice: pendingNotice(invitation.revision) }
            : {}),
        },
        { session: this.session },
      );
  }

  async findInvitationById(id: string): Promise<StaffInvitation | null> {
    const document = await this.database
      .collection<InvitationDocument>(staffInvitationsCollection)
      .findOne({ _id: id }, { session: this.session });
    return document ? toInvitation(document) : null;
  }

  async findInvitationByTokenHash(
    tokenHash: string,
  ): Promise<StaffInvitation | null> {
    const document = await this.database
      .collection<InvitationDocument>(staffInvitationsCollection)
      .findOne({ tokenHash }, { session: this.session });
    return document ? toInvitation(document) : null;
  }

  async listInvitations(): Promise<readonly StaffInvitation[]> {
    const documents = await this.database
      .collection<InvitationDocument>(staffInvitationsCollection)
      .find({}, { session: this.session })
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(toInvitation);
  }

  async updateInvitation(
    invitation: StaffInvitation,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.database
      .collection<InvitationDocument>(staffInvitationsCollection)
      .updateOne(
        { _id: invitation.id, revision: expectedRevision },
        { $set: serializeInvitation(invitation) },
        { session: this.session },
      );
    return result.matchedCount === 1;
  }

  async insertAccessReview(review: StaffAccessReview): Promise<void> {
    await this.database
      .collection<AccessReviewDocument>(staffAccessReviewsCollection)
      .insertOne({ ...review, _id: review.id }, { session: this.session });
  }

  async findAccessReview(id: string): Promise<StaffAccessReview | null> {
    const document = await this.database
      .collection<AccessReviewDocument>(staffAccessReviewsCollection)
      .findOne({ _id: id }, { session: this.session });
    return document ? toAccessReview(document) : null;
  }

  async listAccessReviews(): Promise<readonly StaffAccessReview[]> {
    const documents = await this.database
      .collection<AccessReviewDocument>(staffAccessReviewsCollection)
      .find({}, { session: this.session })
      .sort({ openedAt: -1 })
      .toArray();
    return documents.map(toAccessReview);
  }

  async updateAccessReview(
    review: StaffAccessReview,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.database
      .collection<AccessReviewDocument>(staffAccessReviewsCollection)
      .updateOne(
        { _id: review.id, revision: expectedRevision },
        {
          $set: {
            status: review.status,
            completedAt: review.completedAt,
            findings: review.findings,
            correctiveActions: review.correctiveActions,
            revision: review.revision,
          },
        },
        { session: this.session },
      );
    return result.matchedCount === 1;
  }
}

function toPermission(document: PermissionDocument): PermissionGrant {
  return {
    code: document.code,
    scope: document.scope,
    capability: document.capability,
    expiresAt: document.expiresAt,
  };
}

function serializeStaffMember(member: StaffMember) {
  return {
    userId: member.userId,
    status: member.status,
    roles: [...member.roles],
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
  };
}

function toStaffMember(document: StaffDocument): StaffMember {
  return createStaffMember({
    id: document._id,
    userId: document.userId,
    status: document.status,
    roles: document.roles,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

function toIndividualGrant(document: GrantDocument): StaffIndividualGrant {
  return {
    id: document._id,
    userId: document.userId,
    code: document.code,
    scope: document.scope,
    capability: document.capability,
    reason: document.reason,
    grantedByUserId: document.grantedByUserId,
    createdAt: document.createdAt,
    expiresAt: document.expiresAt,
    revokedAt: document.revokedAt ?? null,
    revokedByUserId: document.revokedByUserId ?? null,
    revokeReason: document.revokeReason ?? null,
  };
}

function toIndividualRestriction(
  document: RestrictionDocument,
): StaffIndividualRestriction {
  return {
    id: document._id,
    userId: document.userId,
    code: document.code,
    scope: document.scope,
    capability: document.capability,
    reason: document.reason,
    restrictedByUserId: document.restrictedByUserId,
    createdAt: document.createdAt,
    expiresAt: document.expiresAt ?? null,
    liftedAt: document.liftedAt ?? null,
    liftedByUserId: document.liftedByUserId ?? null,
  };
}

function serializeInvitation(invitation: StaffInvitation) {
  return {
    intendedUserId: invitation.intendedUserId,
    intendedEmail: invitation.intendedEmail,
    roles: [...invitation.roles],
    status: invitation.status,
    reason: invitation.reason,
    invitedByUserId: invitation.invitedByUserId,
    createdAt: invitation.createdAt,
    expiresAt: invitation.expiresAt,
    acceptedAt: invitation.acceptedAt,
    acceptedByUserId: invitation.acceptedByUserId,
    acceptedByEmail: invitation.acceptedByEmail,
    revokedAt: invitation.revokedAt,
    revokedByUserId: invitation.revokedByUserId,
    revokedReason: invitation.revokedReason,
    revision: invitation.revision,
  };
}

function toInvitation(document: InvitationDocument): StaffInvitation {
  return {
    id: document._id,
    intendedUserId: document.intendedUserId,
    intendedEmail: document.intendedEmail,
    roles: document.roles,
    status: document.status,
    reason: document.reason,
    invitedByUserId: document.invitedByUserId,
    tokenHash: document.tokenHash,
    createdAt: document.createdAt,
    expiresAt: document.expiresAt,
    acceptedAt: document.acceptedAt ?? null,
    acceptedByUserId: document.acceptedByUserId ?? null,
    acceptedByEmail: document.acceptedByEmail ?? null,
    revokedAt: document.revokedAt ?? null,
    revokedByUserId: document.revokedByUserId ?? null,
    revokedReason: document.revokedReason ?? null,
    revision: document.revision,
  };
}

function toAccessReview(document: AccessReviewDocument): StaffAccessReview {
  return {
    id: document._id,
    title: document.title,
    periodQuarter: document.periodQuarter,
    periodYear: document.periodYear,
    status: document.status,
    openedByUserId: document.openedByUserId,
    openedAt: document.openedAt,
    dueAt: document.dueAt ?? null,
    completedAt: document.completedAt ?? null,
    reviewedStaffUserIds: document.reviewedStaffUserIds ?? [],
    findings: document.findings ?? null,
    correctiveActions: document.correctiveActions ?? [],
    revision: document.revision,
  };
}
