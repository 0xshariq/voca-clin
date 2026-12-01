import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

for (const envFile of [".env.development.local", ".env.local", ".env"]) {
  const envFilePath = fileURLToPath(new URL(envFile, import.meta.url));
  if (existsSync(envFilePath)) {
    process.loadEnvFile(envFilePath);
  }
}

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./tests/helpers/server-only-stub.ts", import.meta.url),
      ),
    },
  },
  test: {
    include: ["tests/database-integration/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
