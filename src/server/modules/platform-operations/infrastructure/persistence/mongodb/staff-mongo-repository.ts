import "server-only";

import type { Db, Document } from "mongodb";
import type {
  PermissionGrant,
  PermissionRestriction,
  ScopedPermission,
} from "../../../domain/staff-governance/effective-permissions";
import {
  createStaffMember,
  type StaffMember,
} from "../../../domain/staff-governance/staff-member";
import type {
  StaffRole,
  StaffStatus,
} from "../../../domain/staff-governance/staff-role";
import type { StaffRepository } from "../../../ports/staff-repository";

export const staffMembersCollection = "vc_staff_members";
export const staffGrantsCollection = "vc_staff_permission_grants";
export const staffRestrictionsCollection = "vc_staff_permission_restrictions";

type StaffDocument = Document & {
  _id: string;
  userId: string;
  status: StaffStatus;
  roles: StaffRole[];
  createdAt: Date;
  updatedAt: Date;
};
type PermissionDocument = Document &
  ScopedPermission & { expiresAt: Date | null };

export class StaffMongoRepository implements StaffRepository {
  constructor(private readonly database: Db) {}

  async findByUserId(userId: string): Promise<StaffMember | null> {
    const document = await this.database
      .collection<StaffDocument>(staffMembersCollection)
      .findOne({ userId });
    if (!document) return null;

    return createStaffMember({
      id: document._id,
      userId: document.userId,
      status: document.status,
      roles: document.roles,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    });
  }

  async listGrants(userId: string): Promise<readonly PermissionGrant[]> {
    const documents = await this.database
      .collection<PermissionDocument>(staffGrantsCollection)
      .find({ userId })
      .toArray();
    return documents.map(toPermission);
  }

  async listRestrictions(
    userId: string,
  ): Promise<readonly PermissionRestriction[]> {
    const documents = await this.database
      .collection<PermissionDocument>(staffRestrictionsCollection)
      .find({ userId })
      .toArray();
    return documents.map(toPermission);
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
