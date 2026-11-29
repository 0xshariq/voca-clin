import { afterEach, describe, expect, it, vi } from "vitest";
import type { LogContext } from "@/server/infrastructure/observability/logger";

vi.mock("server-only", () => ({}));
vi.mock("@/server/infrastructure/config/env", () => ({
  getServerEnvironment: () => ({ LOG_LEVEL: "debug" }),
}));
vi.mock("@/server/infrastructure/observability/request-context", () => ({
  getRequestContext: () => ({ requestId: "trusted-request-id" }),
}));

import { logger } from "@/server/infrastructure/observability/logger";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("logger", () => {
  it("logs only allowlisted context and protects logger-owned fields", () => {
    const consoleInfo = vi.spyOn(console, "info").mockImplementation(() => {});
    const context = Object.assign(
      {
        operation: "read-profile",
        routeTemplate: "/api/v1/profile",
        statusCode: 200,
        durationMs: 12,
        errorCode: "EXPECTED_CODE",
      },
      {
        event: "spoofed-event",
        level: "error",
        requestId: "spoofed-request-id",
        body: "private request data",
        learnerName: "private learner data",
      },
    ) as LogContext;

    logger.info("profile.read", context);

    const entry = JSON.parse(String(consoleInfo.mock.calls[0]?.[0]));
    expect(entry).toMatchObject({
      level: "info",
      event: "profile.read",
      requestId: "trusted-request-id",
      operation: "read-profile",
      routeTemplate: "/api/v1/profile",
      statusCode: 200,
      durationMs: 12,
      errorCode: "EXPECTED_CODE",
    });
    expect(entry).not.toHaveProperty("body");
    expect(entry).not.toHaveProperty("learnerName");
  });
});
