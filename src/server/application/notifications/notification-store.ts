import "server-only";
import type { Db } from "mongodb";
import type { Reminder } from "./reminders";

export type Notice = Omit<Reminder, "type" | "deadline"> & {
  type:
    | Reminder["type"]
    | "staff-invitation"
    | "institution-invitation"
    | "institution-decision"
    | "privacy-update"
    | "assignment-withdrawn"
    | "assignment-published"
    | "assignment-updated"
    | "approval-request"
    | "approval-decision"
    | "case-assigned"
    | "emergency-access"
    | "queue-handoff"
    | "appeal-outcome";
  deadline: Date | null;
  deliverySource?: import("@/server/infrastructure/integrations/email").TransactionalEmail["source"];
};
type Notification = Notice & { readAt: Date | null; superseded: boolean };

import { retentionPolicy } from "../composition/retention-policy";

export class NotificationStore {
  constructor(private readonly database: Db) {}

  private get records() {
    return this.database.collection<Notification>("notifications");
  }

  async invalidateAssignment(sourceId: string, keep: readonly string[] = []) {
    await this.records.updateMany(
      { type: "assignment-due", sourceId, recipientUserId: { $nin: keep } },
      { $set: { superseded: true } },
    );
  }

  async reconcile(
    recipientUserId: string,
    type: Reminder["type"],
    sourceId: string,
    current: Reminder | null,
  ) {
    const key = { recipientUserId, type, sourceId };
    if (
      current &&
      (current.recipientUserId !== recipientUserId ||
        current.type !== type ||
        current.sourceId !== sourceId)
    ) {
      throw new Error("Reminder source mismatch.");
    }
    await this.records.updateMany(
      { ...key, ...(current ? { deadline: { $ne: current.deadline } } : {}) },
      { $set: { superseded: true } },
    );
    if (current) await this.insert(current);
  }

  async insert(reminder: Notice) {
    const {
      recipientUserId,
      type,
      sourceId,
      deadline,
      deliverySource,
      ...content
    } = reminder;
    await this.records.updateOne(
      {
        recipientUserId,
        type,
        sourceId,
        ...(type === "assignment-published" ? {} : { deadline }),
      },
      {
        $setOnInsert: {
          ...content,
          recipientUserId,
          type,
          sourceId,
          deadline,
          readAt: null,
        },
        $set: { superseded: false },
      },
      { upsert: true },
    );
  }

  private visible(recipientUserId: string, at: Date, staff: boolean) {
    return {
      recipientUserId,
      ...(!staff
        ? {
            type: {
              $in: [
                "assignment-due",
                "staff-invitation",
                "institution-invitation",
                "institution-decision",
                "privacy-update",
                "assignment-withdrawn",
                "assignment-published",
                "assignment-updated",
                "appeal-outcome",
              ] as Notice["type"][],
            },
          }
        : {}),
      superseded: false,
      $or: [
        {
          type: {
            $nin: [
              "assignment-due",
              "access-expiring",
              "approval-request",
              "staff-invitation",
              "institution-invitation",
            ] as Notice["type"][],
          },
        },
        { deadline: { $gt: at } },
      ],
      createdAt: {
        $gt: new Date(
          at.getTime() - retentionPolicy().notifications * 86400000,
        ),
        $lte: at,
      },
    };
  }

  async list(recipientUserId: string, at: Date, staff = false) {
    const filter = this.visible(recipientUserId, at, staff);
    const [items, unread] = await Promise.all([
      this.records
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(50)
        .toArray(),
      this.records.countDocuments({ ...filter, readAt: null }),
    ]);
    return { items, unread };
  }

  async acknowledge(
    recipientUserId: string,
    at: Date,
    id?: import("mongodb").ObjectId,
    staff = false,
  ) {
    const filter = {
      ...this.visible(recipientUserId, at, staff),
      readAt: null,
    };
    if (id)
      return this.records.updateOne(
        { ...filter, _id: id },
        { $set: { readAt: at } },
      );
    return this.records.updateMany(filter, { $set: { readAt: at } });
  }
}
