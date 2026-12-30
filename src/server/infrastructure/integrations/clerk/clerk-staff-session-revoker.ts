import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import type { StaffSessionRevoker } from "@/server/modules/platform-operations/ports/staff-session-revoker";

/**
 * Clerk owns the session. Revoking every Clerk session for the identity is the
 * provider-supported way to invalidate staff access immediately; the individual
 * may authenticate again for a permitted non-staff experience.
 */
export class ClerkStaffSessionRevoker implements StaffSessionRevoker {
  constructor(
    private readonly resolveSubjectId: (
      userId: string,
    ) => Promise<string | null>,
  ) {}

  async revokeAllForStaff(userId: string): Promise<"revoked" | "unavailable"> {
    try {
      const subjectId = await this.resolveSubjectId(userId);
      if (!subjectId) return "unavailable";
      const client = await clerkClient();
      const sessions = await client.sessions.getSessionList({
        userId: subjectId,
        status: "active",
        limit: 100,
      });
      for (const session of sessions.data) {
        await client.sessions.revokeSession(session.id);
      }
      return sessions.totalCount > sessions.data.length
        ? "unavailable"
        : "revoked";
    } catch {
      return "unavailable";
    }
  }
}
