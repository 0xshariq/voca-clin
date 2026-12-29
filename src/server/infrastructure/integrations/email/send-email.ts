import "server-only";
import { createHash } from "node:crypto";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import type { EmailOutcome, TransactionalEmail } from "./email-provider";
import { emailEnabled, zohoProvider } from "./zoho";

export type Delivery = {
  _id: string;
  recipientHash: string;
  createdAt: Date;
  attempts: number;
  status: EmailOutcome | "pending";
  nextAttempt?: Date;
  category?: TransactionalEmail["category"];
  updatedAt?: Date;
  source?: TransactionalEmail["source"];
};
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export async function sendEmail(
  message: TransactionalEmail,
): Promise<EmailOutcome> {
  if (!emailEnabled(process.env)) return "disabled";
  const db = await getDatabase();
  const records = db.collection<Delivery>("vc_transactional_email");
  const attemptsLog = db.collection<{ recipientHash: string; createdAt: Date }>(
    "vc_transactional_email_attempts",
  );
  const recipientHash = hash(message.recipient.trim().toLowerCase());
  const id = hash(message.deduplicationKey);
  const now = new Date();
  const outcome = await db.client.withSession((session) =>
    session.withTransaction(async () => {
      await db
        .collection<{ _id: string; revision: number }>("vc_email_limits")
        .updateOne(
          { _id: "transactional" },
          { $inc: { revision: 1 } },
          { upsert: true, session },
        );
      const existing = await records.findOne({ _id: id }, { session });
      if (existing && existing.recipientHash !== recipientHash) return "failed";
      if (
        existing &&
        (existing.status !== "retry" ||
          !existing.nextAttempt ||
          existing.nextAttempt > now)
      )
        return existing.status === "pending" ? "uncertain" : existing.status;
      const day = new Date(now.getTime() - 86400000);
      const hour = new Date(now.getTime() - 3600000);
      if (
        (await attemptsLog.countDocuments(
          { createdAt: { $gt: day } },
          { session },
        )) >= 200 ||
        (await attemptsLog.countDocuments(
          { recipientHash, createdAt: { $gt: hour } },
          { session },
        )) >= 10
      )
        return "suppressed";
      const attempts = (existing?.attempts ?? 0) + 1;
      await attemptsLog.insertOne(
        { recipientHash, createdAt: now },
        { session },
      );
      await records.replaceOne(
        { _id: id },
        {
          recipientHash,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          category: message.category,
          source: message.source,
          attempts,
          status: "pending",
        },
        { session, upsert: true },
      );
      return attempts;
    }),
  );
  if (typeof outcome !== "number") return outcome;
  const response = await zohoProvider(process.env).send(message);
  const status = response === "retry" && outcome >= 5 ? "failed" : response;
  await records.updateOne(
    { _id: id, status: "pending", attempts: outcome },
    {
      $set: {
        status,
        updatedAt: new Date(),
        ...(status === "retry"
          ? {
              nextAttempt: new Date(
                Date.now() + [30000, 120000, 600000, 1800000][outcome - 1],
              ),
            }
          : {}),
      },
    },
  );
  return status;
}
