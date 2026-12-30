import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";

const lookup = vi.hoisted(() => vi.fn(async () => ({ totalCount: 0 })));
vi.mock("node:fs", async (original) => ({
  ...(await original<typeof import("node:fs")>()),
  existsSync: (path: string) => path === ".env.local",
}));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { getUserList: lookup } }),
}));
vi.mock("@/server/infrastructure/persistence/mongodb", () => ({
  getDatabase: async () => ({ client: { close: async () => {} } }),
}));
vi.mock("@/server/application/composition/bootstrap-owner", () => ({
  bootstrapOwner: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
  lookup.mockClear();
  process.exitCode = undefined;
});

it.each([
  ["development", undefined, "owner@example.test"],
  ["test", "override@example.test", "override@example.test"],
] as const)("loads the %s allowlist before lookup", async (environment, provided, expected) => {
  const directory = mkdtempSync(join(tmpdir(), "vc-owner-"));
  const file = join(directory, ".env.local");
  const load = process.loadEnvFile.bind(process);
  vi.stubEnv("PHASE14A_BOOTSTRAP_ENVIRONMENT", environment);
  vi.stubEnv("PLATFORM_OWNER_BOOTSTRAP_EMAIL", provided);
  vi.spyOn(process, "loadEnvFile").mockImplementation((path) => {
    if (path === ".env.local") load(file);
  });
  const refused = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    writeFileSync(
      file,
      'PLATFORM_OWNER_BOOTSTRAP_EMAIL=" Owner@Example.Test "',
    );
    await import("../../scripts/bootstrap-platform-owner");
    await vi.waitFor(() => expect(refused).toHaveBeenCalled());
    expect(lookup).toHaveBeenCalledWith({ emailAddress: [expected] });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it("refuses production without explicit authorization before loading local files", async () => {
  vi.stubEnv("PHASE14A_BOOTSTRAP_ENVIRONMENT", "production");
  vi.stubEnv("PLATFORM_OWNER_BOOTSTRAP_AUTHORIZATION", undefined);
  const load = vi.spyOn(process, "loadEnvFile").mockImplementation(() => {});
  const refused = vi.spyOn(console, "error").mockImplementation(() => {});
  await import("../../scripts/bootstrap-platform-owner");
  await vi.waitFor(() => expect(refused).toHaveBeenCalled());
  expect(load).not.toHaveBeenCalled();
  expect(lookup).not.toHaveBeenCalled();
});
