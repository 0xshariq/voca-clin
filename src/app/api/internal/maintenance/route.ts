import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { maintenanceJobs, runMaintenance } from "@/worker/handlers/maintenance";
export const maxDuration = 60;
export async function POST(request: Request) {
  const secret = process.env.MAINTENANCE_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (
    process.env.MAINTENANCE_ENABLED !== "true" ||
    !secret ||
    secret.length < 32 ||
    expected.length !== supplied.length ||
    !timingSafeEqual(supplied, expected)
  )
    return new Response(null, { status: 404 });
  const selected = new URL(request.url).searchParams.get("job");
  if (
    selected === "sample" &&
    process.env.MAINTENANCE_JOBS?.split(",").includes("sample")
  ) {
    if (Number(request.headers.get("content-length")) > 1024)
      return new Response(null, { status: 413 });
    const parsed = z
      .object({
        status: z.number().int().min(0).max(599),
        durationMs: z.number().min(0).max(600000),
        availability: z.boolean().optional(),
        dbFailed: z.boolean().optional(),
      })
      .strict()
      .safeParse(await request.json().catch(() => null));
    if (!parsed.success) return new Response(null, { status: 400 });
    await (await getDatabase())
      .collection("vc_service_samples")
      .insertOne({ ...parsed.data, at: new Date() });
    return new Response(null, { status: 204 });
  }
  const job = maintenanceJobs.find((j) => j === selected);
  if (!job || !process.env.MAINTENANCE_JOBS?.split(",").includes(job))
    return new Response(null, { status: 403 });
  try {
    const ran = await runMaintenance(await getDatabase(), job);
    return Response.json({ ran }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
