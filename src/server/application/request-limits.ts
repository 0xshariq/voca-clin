import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { getDatabase } from "../infrastructure/persistence/mongodb";
import { retryAfter } from "../modules/examinations/infrastructure/persistence/mongodb/rate-limit";

const minute = 60000;
const hour = 60 * minute;
const limits = {
  search: [120, minute],
  publicSearch: [60, minute],
  enquiry: [10, hour],
  registration: [3, 24 * hour],
  invite: [20, hour],
  staffInvite: [10, hour],
  report: [5, hour],
  privacy: [5, 24 * hour],
  access: [10, hour],
  decision: [30, minute],
  operations: [60, minute],
} as const;

export async function limitRequest(kind: keyof typeof limits, subject: string) {
  const [limit, window] = limits[kind];
  const digest = createHash("sha256").update(subject).digest("hex");
  if (
    await retryAfter(
      await getDatabase(),
      `operation:${kind}:${digest}`,
      limit,
      window,
    )
  )
    throw new Error("Request limit reached. Try again later.");
}

export async function limitPublicRequest(kind: "publicSearch" | "enquiry") {
  // Only the managed edge may supply the client address. Local requests share a bucket.
  const ip =
    process.env.VERCEL === "1"
      ? (await headers()).get("x-vercel-forwarded-for")
      : null;
  await limitRequest(kind, ip && isIP(ip) ? ip : "unidentified");
}
