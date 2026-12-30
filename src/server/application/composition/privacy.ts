import "server-only";
import { auth } from "@clerk/nextjs/server";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { authenticationSecurityPolicy } from "@/server/modules/identity-access/domain/authentication-security-policy";
import { getIdentityAccessRuntime } from "./identity-access";

export const privacyKinds = [
  "Access",
  "Correction",
  "Export",
  "Consent withdrawal",
  "Account closure",
  "Erasure",
  "Grievance",
] as const;
export type PrivacyRequest = {
  _id: string;
  userId: string;
  kind: (typeof privacyKinds)[number];
  details: string;
  createdAt: Date;
  status:
    | "submitted"
    | "triaged"
    | "reviewed"
    | "ready"
    | "delivered"
    | "declined";
  consentGrantId?: string;
  erasureCategory?: import("./profile-retention").RetentionCategory;
  erasedBy?: string;
  verifiedAt?: Date;
  verifiedBy?: string;
  assignedTo?: string;
  approvalId?: string | null;
  response?: string;
  readyUntil?: Date;
  revision: number;
  notice?: ReturnType<
    typeof import("@/server/infrastructure/persistence/mongodb/notice-delivery").pendingNotice
  >;
};
export async function privacyRequests() {
  return (await getDatabase()).collection<PrivacyRequest>(
    "vc_privacy_requests",
  );
}
export async function freshPrivacyActor() {
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  const session = await auth();
  const age = session.sessionClaims?.fva?.[0];
  if (
    !actor ||
    !actor.sessionId ||
    session.sessionId !== actor.sessionId ||
    typeof age !== "number" ||
    age < 0 ||
    age * 60000 >=
      authenticationSecurityPolicy.sensitiveReauthenticationWindowMs
  )
    return null;
  return actor;
}
