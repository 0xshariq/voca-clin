/**
 * Revokes authenticated sessions for a staff identity through the identity
 * provider where supported. Staff access is already denied by staff status;
 * session revocation is defence in depth.
 */
export interface StaffSessionRevoker {
  revokeAllForStaff(userId: string): Promise<"revoked" | "unavailable">;
}

export const unavailableStaffSessionRevoker: StaffSessionRevoker = {
  async revokeAllForStaff() {
    return "unavailable";
  },
};
