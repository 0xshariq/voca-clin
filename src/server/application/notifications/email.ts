import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import {
  sendEmail,
  type TransactionalEmail,
} from "@/server/infrastructure/integrations/email";
import { emailEnabled as isEnabled } from "@/server/infrastructure/integrations/email/zoho";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { AuthIdentityMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/auth-identity-mongo-repository";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import type { Notice } from "./notification-store";

export function emailEnabled() {
  return isEnabled(process.env);
}

export async function deliverNoticeEmail(
  notice: Notice,
  boundAddress?: string,
) {
  if (!emailEnabled()) return;
  if (notice.deadline && notice.deadline <= new Date()) return;
  const invitation =
    notice.type === "institution-invitation" ||
    notice.type === "staff-invitation";
  if (invitation && !boundAddress) return;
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
  const email = boundAddress
    ? account.emailAddresses.find(
        (item) =>
          item.emailAddress.toLowerCase() === boundAddress.trim().toLowerCase(),
      )
    : account.primaryEmailAddress;
  if (email?.verification?.status !== "verified") return;
  const category: TransactionalEmail["category"] =
    notice.type === "institution-invitation" ||
    notice.type === "staff-invitation"
      ? "invitation"
      : notice.type;
  const result = await sendEmail({
    source: notice.deliverySource,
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
  if (
    ["failed", "uncertain", "suppressed"].includes(result) &&
    [
      "emergency-access",
      "access-expiring",
      "case-assigned",
      "approval-decision",
      "privacy-update",
      "appeal-outcome",
    ].includes(notice.type)
  ) {
    const { createWorkItem } = await import(
      "@/server/modules/platform-operations"
    );
    const { createHash } = await import("node:crypto");
    const id = createHash("sha256")
      .update(
        JSON.stringify([
          notice.type,
          notice.sourceId,
          notice.recipientUserId,
          notice.deadline,
        ]),
      )
      .digest("hex");
    const work = createWorkItem({
      id,
      title: "Review mandatory notification delivery",
      queue: "support",
      priority: "P1",
      assignedRole: "platform_administrator",
      createdByUserId: "system:delivery",
      createdAt: new Date(),
      sourceEventKey: "delivery:" + id,
    });
    const { getPlatformOperationsRuntime } = await import(
      "../composition/platform-operations"
    );
    const runtime = await getPlatformOperationsRuntime();
    await runtime.withAuditTransaction(async (session, audit) => {
      const saved = await db
        .collection<{ _id: string }>("vc_operational_work_items")
        .updateOne(
          { _id: id },
          {
            $setOnInsert: {
              ...work,
              mandatoryDelivery: {
                type: notice.type,
                sourceId: notice.sourceId,
                recipientUserId: notice.recipientUserId,
                state: "pending",
              },
            },
          },
          { session, upsert: true },
        );
      if (saved.upsertedCount)
        await audit({
          actorId: "system:delivery",
          actorKind: "system",
          action: "email.fallback.created",
          resourceType: "work_item",
          resourceId: id,
          outcome: "success",
          reason: "Mandatory delivery needs manual review.",
        });
    });
  }
}
