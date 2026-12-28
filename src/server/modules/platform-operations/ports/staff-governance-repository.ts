import type { StaffAccessReview } from "../domain/staff-governance/access-review";
import type {
  StaffIndividualGrant,
  StaffIndividualRestriction,
} from "../domain/staff-governance/individual-grant";
import type { StaffInvitation } from "../domain/staff-governance/staff-invitation";
import type { StaffMember } from "../domain/staff-governance/staff-member";
import type { StaffRole } from "../domain/staff-governance/staff-role";
import type { StaffRepository } from "./staff-repository";

export interface StaffGovernanceRepository extends StaffRepository {
  listStaff(): Promise<readonly StaffMember[]>;
  findStaffById(id: string): Promise<StaffMember | null>;
  insertStaffMember(member: StaffMember): Promise<void>;
  updateStaffMember(
    member: StaffMember,
    expectedUpdatedAt: Date,
  ): Promise<boolean>;
  deleteStaffMember(id: string): Promise<void>;
  countActiveStaffWithRole(role: StaffRole): Promise<number>;

  listAllGrants(): Promise<readonly StaffIndividualGrant[]>;
  listAllRestrictions(): Promise<readonly StaffIndividualRestriction[]>;
  insertGrant(grant: StaffIndividualGrant): Promise<void>;
  revokeGrant(
    grant: StaffIndividualGrant,
    expected: Readonly<{ revokedAt: null }>,
  ): Promise<boolean>;
  insertRestriction(restriction: StaffIndividualRestriction): Promise<void>;
  liftRestriction(
    restriction: StaffIndividualRestriction,
    expected: Readonly<{ liftedAt: null }>,
  ): Promise<boolean>;

  insertInvitation(invitation: StaffInvitation): Promise<void>;
  findInvitationById(id: string): Promise<StaffInvitation | null>;
  findInvitationByTokenHash(tokenHash: string): Promise<StaffInvitation | null>;
  listInvitations(): Promise<readonly StaffInvitation[]>;
  updateInvitation(
    invitation: StaffInvitation,
    expectedRevision: number,
  ): Promise<boolean>;

  insertAccessReview(review: StaffAccessReview): Promise<void>;
  findAccessReview(id: string): Promise<StaffAccessReview | null>;
  listAccessReviews(): Promise<readonly StaffAccessReview[]>;
  updateAccessReview(
    review: StaffAccessReview,
    expectedRevision: number,
  ): Promise<boolean>;
}
