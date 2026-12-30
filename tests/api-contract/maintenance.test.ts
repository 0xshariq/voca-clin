import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/internal/maintenance/route";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/worker/handlers/maintenance", () => ({
  maintenanceJobs: ["deadlines", "retention"],
  runMaintenance: execute,
}));
vi.mock("@/server/infrastructure/persistence/mongodb", () => ({
  getDatabase: async () => ({}),
}));
const key = "synthetic".repeat(5);
function invoke(job: string, secret = key) {
  return POST(
    new Request("https://example.org/api/internal/maintenance?job=" + job, {
      method: "POST",
      headers: { authorization: "Bearer " + secret },
    }),
  );
}
afterEach(() => {
  vi.unstubAllEnvs();
  execute.mockReset();
});
it("denies disabled, invalid or unapproved calls and runs a single authorized job", async () => {
  vi.stubEnv("MAINTENANCE_SECRET", key);
  vi.stubEnv("MAINTENANCE_JOBS", "deadlines");
  vi.stubEnv("MAINTENANCE_ENABLED", "false");
  expect((await invoke("deadlines")).status).toBe(404);
  vi.stubEnv("MAINTENANCE_ENABLED", "true");
  expect((await invoke("deadlines", "x".repeat(key.length))).status).toBe(404);
  expect((await invoke("retention")).status).toBe(403);
  expect((await invoke("arbitrary")).status).toBe(403);
  expect(execute).not.toHaveBeenCalled();
  execute.mockResolvedValueOnce(true);
  expect(await (await invoke("deadlines")).json()).toEqual({ ran: true });
  expect(execute).toHaveBeenCalledOnce();
  execute.mockRejectedValueOnce(new Error("private detail"));
  const response = await invoke("deadlines");
  expect(response.status).toBe(503);
  expect(await response.text()).toBe("");
});
