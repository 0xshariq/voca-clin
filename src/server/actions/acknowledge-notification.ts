"use server";
import { ObjectId } from "mongodb";
import { currentExperience } from "../application/experience";
import { NotificationStore } from "../application/notifications/notification-store";
import { getDatabase } from "../infrastructure/persistence/mongodb";

export async function acknowledgeNotification(id: string | null) {
  const context = await currentExperience();
  if (!context || (id !== null && !/^[a-f0-9]{24}$/.test(id)))
    throw new Error("Notification unavailable.");
  await new NotificationStore(await getDatabase()).acknowledge(
    context.userId,
    new Date(),
    id ? new ObjectId(id) : undefined,
    context.authorizedStaff,
  );
}
