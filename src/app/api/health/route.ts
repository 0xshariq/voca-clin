import { connection } from "next/server";
import { retentionPolicy } from "@/server/application/composition/retention-policy";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  try {
    retentionPolicy();
    if (
      process.env.MAINTENANCE_ENABLED === "true" &&
      ((process.env.MAINTENANCE_SECRET?.length ?? 0) < 32 ||
        !process.env.MAINTENANCE_JOBS)
    )
      throw new Error("Configuration incomplete");
    await (await getDatabase()).command({ ping: 1 }, { timeoutMS: 3000 });
    return Response.json({ ready: true }, { headers });
  } catch {
    return Response.json({ ready: false }, { status: 503, headers });
  }
}
