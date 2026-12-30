"use server";
import { createHash, randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { limitPublicRequest } from "@/server/application/request-limits";
import { dispatchNotice } from "../application/notifications/events";
import { getDatabase } from "../infrastructure/persistence/mongodb";
import {
  createWorkItem,
  OperationsMongoRepository,
} from "../modules/platform-operations";

const schema = z.object({
  organisation: z.string().trim().min(1).max(160),
  country: z.string().trim().min(1).max(100),
  contact: z.string().trim().min(1).max(120),
  email: z.string().trim().max(254).email(),
  message: z.string().trim().min(1).max(1000),
});

export async function submitEnquiry(form: FormData) {
  const parsed = schema.safeParse({
    organisation: form.get("organisation"),
    country: form.get("country"),
    contact: form.get("contact-person"),
    email: form.get("work-email"),
    message: form.get("message"),
  });
  if (
    !parsed.success ||
    form.get("consent") !== "on" ||
    form.get("website") ||
    [...form.values()].some((value) => typeof value !== "string")
  ) {
    redirect("/institutions/enquiry?status=invalid");
  }
  const at = new Date();
  const id = randomUUID();
  try {
    const db = await getDatabase();
    await limitPublicRequest("enquiry");
    const key = createHash("sha256")
      .update(parsed.data.email.toLowerCase())
      .digest("hex");
    const bucket = await db
      .collection<{ _id: string; count: number; expiresAt: Date }>(
        "enquiry_limits",
      )
      .findOneAndUpdate(
        { _id: `${key}:${Math.floor(+at / 3600000)}` },
        {
          $inc: { count: 1 },
          $setOnInsert: { expiresAt: new Date(+at + 3600000) },
        },
        { upsert: true, returnDocument: "after" },
      );
    if (!bucket || bucket.count > 5) throw new Error("Submission limit");
    const item = createWorkItem({
      id,
      title: "Institutional enquiry",
      queue: "support",
      priority: "P2",
      createdByUserId: "system:enquiry",
      createdAt: at,
      sourceEventKey: `enquiry:${id}`,
    });
    await new OperationsMongoRepository(db).insertEnquiry(item, parsed.data);
  } catch {
    redirect("/institutions/enquiry?status=unavailable");
  }
  await dispatchNotice("enquiry", id);
  redirect("/institutions/enquiry?status=received");
}
