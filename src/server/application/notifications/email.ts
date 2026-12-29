import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import {
  sendEmail,
  type TransactionalEmail,
} from "@/server/infrastructure/integrations/email";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { AuthIdentityMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/auth-identity-mongo-repository";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import type { Notice } from "./notification-store";

export function emailEnabled() {
  return (
    process.env.EMAIL_PROVIDER === "zoho-cpaas" &&
    process.env.EMAIL_DELIVERY_ENABLED === "true"
  );
}

export async function deliverNoticeEmail(notice: Notice) {
  if (!emailEnabled() || notice.type === "emergency-access") return;
  const db = await getDatabase();
  const user = await new UserMongoRepository(db).findById(
    notice.recipientUserId,
  );
  if (user?.status !== "active") return;
  const identity = await new AuthIdentityMongoRepository(db).findByUserId(
    user.id,
  );
  if (identity?.provider !== "clerk") return;
  const account = await (await clerkClient()).users.getUser(identity.subjectId);
  const email = account.primaryEmailAddress;
  if (email?.verification?.status !== "verified") return;
  const category: TransactionalEmail["category"] =
    notice.type === "institution-invitation" ||
    notice.type === "staff-invitation"
      ? "invitation"
      : notice.type;
  const result = await sendEmail({
    recipient: email.emailAddress,
    category,
    deduplicationKey: JSON.stringify([
      notice.recipientUserId,
      notice.type,
      notice.sourceId,
      notice.deadline,
    ]),
  });
  if (result === "retry") throw new Error("Email rate limited.");
}
